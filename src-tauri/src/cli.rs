use crate::channels;
use crate::db::Database;
use crate::mcp_server::{self, handle_mcp_request, GlideRuntime, JsonRpcRequest};
use crate::{spawn_event_heartbeat, AppState, RunTaskInput, SidecarBridge};
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex as StdMutex};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::sync::Notify;

pub enum CliCommand {
    Exec {
        goal: String,
        profile_id: String,
        start_url: Option<String>,
        provider: String,
        model: String,
        guard: bool,
    },
    Repl {
        profile_id: String,
        provider: String,
        model: String,
        guard: bool,
    },
    McpStdio,
    Daemon,
}

pub fn parse_cli_args() -> Option<CliCommand> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let sub = args.first()?.as_str();

    match sub {
        "mcp" => Some(CliCommand::McpStdio),
        "daemon" => Some(CliCommand::Daemon),
        "exec" => {
            let mut goal: Option<String> = None;
            let mut profile_id = "default".to_string();
            let mut start_url: Option<String> = None;
            let mut provider = "ollama".to_string();
            let mut model = "qwen2.5:7b".to_string();
            let mut guard = false;

            let mut i = 1;
            while i < args.len() {
                match args[i].as_str() {
                    "--profile" if i + 1 < args.len() => {
                        profile_id = args[i + 1].clone();
                        i += 2;
                    }
                    "--url" if i + 1 < args.len() => {
                        start_url = Some(args[i + 1].clone());
                        i += 2;
                    }
                    "--provider" if i + 1 < args.len() => {
                        provider = args[i + 1].clone();
                        i += 2;
                    }
                    "--model" if i + 1 < args.len() => {
                        model = args[i + 1].clone();
                        i += 2;
                    }
                    "--guard" => {
                        guard = true;
                        i += 1;
                    }
                    other if !other.starts_with('-') && goal.is_none() => {
                        goal = Some(other.to_string());
                        i += 1;
                    }
                    _ => {
                        i += 1;
                    }
                }
            }

            let prompt = goal.unwrap_or_default();
            if prompt.trim().is_empty() {
                eprintln!("Usage: glide exec \"<goal>\" [--profile <id>] [--url <url>] [--provider <p>] [--model <m>] [--guard]");
                std::process::exit(2);
            }
            Some(CliCommand::Exec {
                goal: prompt,
                profile_id,
                start_url,
                provider,
                model,
                guard,
            })
        }
        "repl" => {
            let mut profile_id = "default".to_string();
            let mut provider = "ollama".to_string();
            let mut model = "qwen2.5:7b".to_string();
            let mut guard = false;

            let mut i = 1;
            while i < args.len() {
                match args[i].as_str() {
                    "--profile" if i + 1 < args.len() => {
                        profile_id = args[i + 1].clone();
                        i += 2;
                    }
                    "--provider" if i + 1 < args.len() => {
                        provider = args[i + 1].clone();
                        i += 2;
                    }
                    "--model" if i + 1 < args.len() => {
                        model = args[i + 1].clone();
                        i += 2;
                    }
                    "--guard" => {
                        guard = true;
                        i += 1;
                    }
                    _ => {
                        i += 1;
                    }
                }
            }
            Some(CliCommand::Repl {
                profile_id,
                provider,
                model,
                guard,
            })
        }
        _ => None,
    }
}

pub fn run_cli(cmd: CliCommand, database: Arc<Database>, http: reqwest::Client) -> i32 {
    let rt = tokio::runtime::Runtime::new().expect("Failed creating Tokio runtime for CLI");
    rt.block_on(async move {
        let state = Arc::new(AppState {
            db: database,
            app_handle: None,
            http: http.clone(),
            sidecar: Arc::new(SidecarBridge::new()),
            hidden_sidecar: Arc::new(SidecarBridge::new_hidden()),
            quitting: AtomicBool::new(false),
            heartbeat_notify: Arc::new(Notify::new()),
            pending_approvals: StdMutex::new(std::collections::HashMap::new()),
            webview_lock: tokio::sync::Mutex::new(()),
        });
        state.sidecar.attach_host(&state);
        state.hidden_sidecar.attach_host(&state);

        match cmd {
            CliCommand::Exec {
                goal,
                profile_id,
                start_url,
                provider,
                model,
                guard,
            } => {
                let res = state
                    .execute_task(RunTaskInput {
                        profile_id,
                        prompt: goal,
                        start_url,
                        provider,
                        model,
                        workflow_name: None,
                        save_as_routine: Some(true),
                        headless_override: Some(true),
                        safety_mode_override: if guard {
                            Some("guard".to_string())
                        } else {
                            None
                        },
                    })
                    .await;

                match res {
                    Ok(out) => {
                        println!(
                            "{}",
                            serde_json::to_string_pretty(&out).unwrap_or_default()
                        );
                        if out.success {
                            0
                        } else {
                            1
                        }
                    }
                    Err(e) => {
                        eprintln!("Glide exec error: {e}");
                        1
                    }
                }
            }
            CliCommand::Repl {
                profile_id,
                provider,
                model,
                guard,
            } => {
                eprintln!("Glide REPL ready (profile={profile_id}, provider={provider}, model={model}). Type a goal or 'exit'.");
                let mut lines = BufReader::new(tokio::io::stdin()).lines();
                while let Ok(Some(line)) = lines.next_line().await {
                    let goal = line.trim();
                    if goal.is_empty() {
                        continue;
                    }
                    if goal == "exit" || goal == "quit" {
                        break;
                    }
                    match state
                        .execute_task(RunTaskInput {
                            profile_id: profile_id.clone(),
                            prompt: goal.to_string(),
                            start_url: None,
                            provider: provider.clone(),
                            model: model.clone(),
                            workflow_name: None,
                            save_as_routine: Some(true),
                            headless_override: Some(true),
                            safety_mode_override: if guard {
                                Some("guard".to_string())
                            } else {
                                None
                            },
                        })
                        .await
                    {
                        Ok(out) => {
                            println!(
                                "{}",
                                serde_json::to_string_pretty(&out).unwrap_or_default()
                            );
                        }
                        Err(e) => {
                            eprintln!("Error: {e}");
                        }
                    }
                }
                0
            }
            CliCommand::McpStdio => {
                let mut lines = BufReader::new(tokio::io::stdin()).lines();
                let mut stdout = tokio::io::stdout();
                while let Ok(Some(line)) = lines.next_line().await {
                    let trimmed = line.trim();
                    if trimmed.is_empty() {
                        continue;
                    }
                    let req: JsonRpcRequest = match serde_json::from_str(trimmed) {
                        Ok(r) => r,
                        Err(e) => {
                            eprintln!("[Glide stdio MCP] Invalid JSON: {e}");
                            continue;
                        }
                    };
                    let is_notification = req.id.is_none();
                    let resp = handle_mcp_request(&state, req).await;
                    if !is_notification {
                        if let Ok(mut out_line) = serde_json::to_string(&resp) {
                            out_line.push('\n');
                            if stdout.write_all(out_line.as_bytes()).await.is_err() {
                                break;
                            }
                            let _ = stdout.flush().await;
                        }
                    }
                }
                0
            }
            CliCommand::Daemon => {
                eprintln!("[Glide Daemon] Starting 24/7 headless server (MCP + Heartbeat + TG/Slack/Discord)...");
                mcp_server::spawn_mcp_server(Arc::clone(&state));
                mcp_server::spawn_telegram_poller(Arc::clone(&state), http.clone());
                channels::spawn_slack_socket_bot(Arc::clone(&state), http.clone());
                channels::spawn_discord_gateway_bot(Arc::clone(&state), http.clone());
                spawn_event_heartbeat(Arc::clone(&state));
                let _ = tokio::signal::ctrl_c().await;
                eprintln!("[Glide Daemon] Shutdown signal received.");
                0
            }
        }
    })
}

impl GlideRuntime for AppState {
    fn db(&self) -> Arc<Database> {
        Arc::clone(&self.db)
    }

    fn execute_task_json(
        &self,
        profile_id: String,
        prompt: String,
        start_url: Option<String>,
        provider: String,
        model: String,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<serde_json::Value, String>> + Send + '_>>
    {
        Box::pin(async move {
            let res = self
                .execute_task(RunTaskInput {
                    profile_id,
                    prompt,
                    start_url,
                    provider,
                    model,
                    workflow_name: None,
                    save_as_routine: Some(true),
                    headless_override: None,
                    safety_mode_override: None,
                })
                .await?;
            serde_json::to_value(res).map_err(|e| e.to_string())
        })
    }

    fn execute_replay_json(
        &self,
        workflow_id: String,
        mode: String,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<serde_json::Value, String>> + Send + '_>>
    {
        Box::pin(async move {
            let res = self.execute_replay(&workflow_id, &mode).await?;
            serde_json::to_value(res).map_err(|e| e.to_string())
        })
    }

    fn resolve_hitl_approval(&self, approval_id: &str, approved: bool) -> Result<(), String> {
        self.resolve_hitl_sync(approval_id, approved)
    }
}
