use crate::mcp_server::GlideRuntime;
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::sync::Arc;
use std::time::Duration;
use tokio_tungstenite::connect_async;
use tokio_tungstenite::tungstenite::Message;

pub fn spawn_slack_socket_bot<R: GlideRuntime>(runtime: Arc<R>, http: reqwest::Client) {
    tokio::spawn(async move {
        loop {
            let settings = match runtime.db().get_trigger_settings() {
                Ok(s) => s,
                Err(_) => {
                    tokio::time::sleep(Duration::from_secs(10)).await;
                    continue;
                }
            };
            if !settings.slack_enabled {
                tokio::time::sleep(Duration::from_secs(10)).await;
                continue;
            }

            let app_token = match runtime.db().resolve_encrypted_setting("slack_app_token_dpapi") {
                Ok(Some(t)) => t,
                _ => {
                    tokio::time::sleep(Duration::from_secs(10)).await;
                    continue;
                }
            };
            let bot_token = match runtime.db().resolve_encrypted_setting("slack_bot_token_dpapi") {
                Ok(Some(t)) => t,
                _ => {
                    tokio::time::sleep(Duration::from_secs(10)).await;
                    continue;
                }
            };

            let open_res = http
                .post("https://slack.com/api/apps.connections.open")
                .bearer_auth(app_token.as_str())
                .send()
                .await;

            let Ok(resp) = open_res else {
                tokio::time::sleep(Duration::from_secs(8)).await;
                continue;
            };
            let Ok(open_json) = resp.json::<Value>().await else {
                tokio::time::sleep(Duration::from_secs(8)).await;
                continue;
            };
            let Some(wss_url) = open_json.get("url").and_then(|v| v.as_str()) else {
                tokio::time::sleep(Duration::from_secs(15)).await;
                continue;
            };

            let Ok((mut ws_stream, _)) = connect_async(wss_url).await else {
                tokio::time::sleep(Duration::from_secs(8)).await;
                continue;
            };

            eprintln!("[Glide Slack] Socket Mode connected.");

            while let Some(msg_res) = ws_stream.next().await {
                let Ok(msg) = msg_res else { break };
                let Message::Text(txt) = msg else { continue };
                let Ok(envelope) = serde_json::from_str::<Value>(&txt) else {
                    continue;
                };

                if let Some(eid) = envelope.get("envelope_id").and_then(|v| v.as_str()) {
                    let ack = json!({ "envelope_id": eid }).to_string();
                    let _ = ws_stream.send(Message::Text(ack.into())).await;
                }

                let env_type = envelope.get("type").and_then(|v| v.as_str()).unwrap_or("");
                let payload = envelope.get("payload").cloned().unwrap_or(Value::Null);

                if env_type == "interactive" {
                    if let Some(actions) = payload.get("actions").and_then(|v| v.as_array()) {
                        for act in actions {
                            if let Some(val) = act.get("value").and_then(|v| v.as_str()) {
                                if let Some(aid) = val.strip_prefix("approve:") {
                                    let _ = runtime.resolve_hitl_approval(aid, true);
                                } else if let Some(aid) = val.strip_prefix("deny:") {
                                    let _ = runtime.resolve_hitl_approval(aid, false);
                                }
                            }
                        }
                    }
                    continue;
                }

                let (channel_id, raw_text) = if env_type == "slash_commands" {
                    (
                        payload
                            .get("channel_id")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string(),
                        payload
                            .get("text")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string(),
                    )
                } else if env_type == "events_api" {
                    let ev = payload.get("event").cloned().unwrap_or(Value::Null);
                    if ev.get("bot_id").is_some() {
                        continue;
                    }
                    (
                        ev.get("channel")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string(),
                        ev.get("text")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string(),
                    )
                } else {
                    continue;
                };

                let clean = raw_text.trim().to_string();
                if channel_id.is_empty() || clean.is_empty() {
                    continue;
                }

                let rt_clone = Arc::clone(&runtime);
                let http_clone = http.clone();
                let b_tok = bot_token.to_string();
                tokio::spawn(async move {
                    let reply = execute_channel_command(&rt_clone, "slack_bot", &clean).await;
                    let _ = http_clone
                        .post("https://slack.com/api/chat.postMessage")
                        .bearer_auth(&b_tok)
                        .json(&json!({
                            "channel": channel_id,
                            "text": reply,
                        }))
                        .send()
                        .await;
                });
            }
        }
    });
}

pub fn spawn_discord_gateway_bot<R: GlideRuntime>(runtime: Arc<R>, http: reqwest::Client) {
    tokio::spawn(async move {
        loop {
            let settings = match runtime.db().get_trigger_settings() {
                Ok(s) => s,
                Err(_) => {
                    tokio::time::sleep(Duration::from_secs(10)).await;
                    continue;
                }
            };
            if !settings.discord_enabled {
                tokio::time::sleep(Duration::from_secs(10)).await;
                continue;
            }

            let bot_token = match runtime
                .db()
                .resolve_encrypted_setting("discord_bot_token_dpapi")
            {
                Ok(Some(t)) => t,
                _ => {
                    tokio::time::sleep(Duration::from_secs(10)).await;
                    continue;
                }
            };

            let Ok((ws_stream, _)) =
                connect_async("wss://gateway.discord.gg/?v=10&encoding=json").await
            else {
                tokio::time::sleep(Duration::from_secs(8)).await;
                continue;
            };

            eprintln!("[Glide Discord] Gateway connected.");
            let (mut write, mut read) = ws_stream.split();
            let mut identified = false;
            let mut heartbeat_ms: u64 = 41250;
            let mut last_seq: Option<i64> = None;

            let mut hb_interval = tokio::time::interval(Duration::from_millis(heartbeat_ms));
            hb_interval.tick().await;

            loop {
                tokio::select! {
                    _ = hb_interval.tick() => {
                        let hb = json!({ "op": 1, "d": last_seq }).to_string();
                        if write.send(Message::Text(hb.into())).await.is_err() {
                            break;
                        }
                    }
                    maybe_msg = read.next() => {
                        let Some(Ok(msg)) = maybe_msg else { break };
                        let Message::Text(txt) = msg else { continue };
                        let Ok(frame) = serde_json::from_str::<Value>(&txt) else { continue };

                        if let Some(s) = frame.get("s").and_then(|v| v.as_i64()) {
                            last_seq = Some(s);
                        }
                        let op = frame.get("op").and_then(|v| v.as_i64()).unwrap_or(-1);

                        if op == 10 && !identified {
                            if let Some(iv) = frame.pointer("/d/heartbeat_interval").and_then(|v| v.as_u64()) {
                                heartbeat_ms = iv.max(5000);
                                hb_interval = tokio::time::interval(Duration::from_millis(heartbeat_ms));
                                hb_interval.tick().await;
                            }
                            let identify = json!({
                                "op": 2,
                                "d": {
                                    "token": bot_token.as_str(),
                                    "intents": 37376, // GUILDS + GUILD_MESSAGES + DIRECT_MESSAGES + MESSAGE_CONTENT
                                    "properties": { "os": std::env::consts::OS, "browser": "glide", "device": "glide" }
                                }
                            }).to_string();
                            if write.send(Message::Text(identify.into())).await.is_err() {
                                break;
                            }
                            identified = true;
                        } else if op == 0 {
                            let event_name = frame.get("t").and_then(|v| v.as_str()).unwrap_or("");
                            if event_name == "MESSAGE_CREATE" {
                                let d = frame.get("d").cloned().unwrap_or(Value::Null);
                                if d.pointer("/author/bot").and_then(|v| v.as_bool()) == Some(true) {
                                    continue;
                                }
                                let ch_id = d.get("channel_id").and_then(|v| v.as_str()).unwrap_or("").to_string();
                                if let Some(allowed) = settings.discord_allowed_channel_id.as_deref() {
                                    if !allowed.trim().is_empty() && allowed.trim() != ch_id {
                                        continue;
                                    }
                                }
                                let content = d.get("content").and_then(|v| v.as_str()).unwrap_or("").trim();
                                let cmd_text = content
                                    .strip_prefix("!glide")
                                    .or_else(|| content.strip_prefix("/glide"))
                                    .map(str::trim)
                                    .unwrap_or("");
                                if cmd_text.is_empty() {
                                    continue;
                                }

                                let rt_clone = Arc::clone(&runtime);
                                let http_clone = http.clone();
                                let tok = bot_token.to_string();
                                let cmd_owned = cmd_text.to_string();
                                tokio::spawn(async move {
                                    let reply = execute_channel_command(&rt_clone, "discord_bot", &cmd_owned).await;
                                    let url = format!("https://discord.com/api/v10/channels/{ch_id}/messages");
                                    let _ = http_clone
                                        .post(&url)
                                        .header("Authorization", format!("Bot {tok}"))
                                        .json(&json!({ "content": reply.chars().take(1900).collect::<String>() }))
                                        .send()
                                        .await;
                                });
                            }
                        }
                    }
                }
            }
        }
    });
}

async fn execute_channel_command<R: GlideRuntime>(
    runtime: &Arc<R>,
    actor: &str,
    text: &str,
) -> String {
    if let Some(aid) = text.strip_prefix("approve").map(str::trim) {
        return match runtime.resolve_hitl_approval(aid, true) {
            Ok(()) => format!("Approved HITL gate `{aid}`."),
            Err(e) => format!("Failed approving `{aid}`: {e}"),
        };
    }
    if let Some(aid) = text.strip_prefix("deny").map(str::trim) {
        return match runtime.resolve_hitl_approval(aid, false) {
            Ok(()) => format!("Denied HITL gate `{aid}`."),
            Err(e) => format!("Failed denying `{aid}`: {e}"),
        };
    }
    if let Some(wf_id) = text.strip_prefix("replay").map(str::trim) {
        let _ = runtime.db().append_audit(actor, "channel_replay", wf_id, None);
        return match runtime
            .execute_replay_json(wf_id.to_string(), "auto".to_string())
            .await
        {
            Ok(res) => format!("Replay result:\n```json\n{}\n```", serde_json::to_string_pretty(&res).unwrap_or_default()),
            Err(e) => format!("Replay failed: {e}"),
        };
    }

    let _ = runtime
        .db()
        .append_audit(actor, "channel_run_task", "default", Some(text));
    let keys = runtime.db().list_byok_keys().unwrap_or_default();
    let (provider, model) = if let Some(first) = keys.first() {
        (first.provider.clone(), first.default_model.clone())
    } else {
        ("ollama".to_string(), "qwen2.5:7b".to_string())
    };

    match runtime
        .execute_task_json(
            "default".to_string(),
            text.to_string(),
            None,
            provider,
            model,
        )
        .await
    {
        Ok(res) => format!(
            "Task finished:\n```json\n{}\n```",
            serde_json::to_string_pretty(&res).unwrap_or_default()
        ),
        Err(e) => format!("Task error: {e}"),
    }
}
