use crate::db::Database;
use crate::handoff::{self, ExportHandoffInput};
use crate::memory;
use axum::extract::State;
use axum::http::StatusCode;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::future::Future;
use std::net::SocketAddr;
use std::pin::Pin;
use std::sync::Arc;
use std::time::Duration;

pub trait GlideRuntime: Send + Sync + 'static {
    fn db(&self) -> Arc<Database>;
    fn execute_task_json(
        &self,
        profile_id: String,
        prompt: String,
        start_url: Option<String>,
        provider: String,
        model: String,
    ) -> Pin<Box<dyn Future<Output = Result<Value, String>> + Send + '_>>;

    fn execute_replay_json(
        &self,
        workflow_id: String,
        mode: String,
    ) -> Pin<Box<dyn Future<Output = Result<Value, String>> + Send + '_>>;

    fn resolve_hitl_approval(&self, approval_id: &str, approved: bool) -> Result<(), String>;
}

#[derive(Debug, Deserialize)]
pub struct JsonRpcRequest {
    #[allow(dead_code)]
    pub jsonrpc: Option<String>,
    pub id: Option<Value>,
    pub method: String,
    #[serde(default)]
    pub params: Value,
}

#[derive(Debug, Serialize)]
pub struct JsonRpcResponse {
    pub jsonrpc: &'static str,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub id: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub result: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<Value>,
}

fn ok_resp(id: Option<Value>, result: Value) -> JsonRpcResponse {
    JsonRpcResponse {
        jsonrpc: "2.0",
        id,
        result: Some(result),
        error: None,
    }
}

fn err_resp(id: Option<Value>, code: i64, message: impl Into<String>) -> JsonRpcResponse {
    JsonRpcResponse {
        jsonrpc: "2.0",
        id,
        result: None,
        error: Some(json!({
            "code": code,
            "message": message.into(),
        })),
    }
}

pub fn spawn_mcp_server<R: GlideRuntime>(runtime: Arc<R>) {
    tokio::spawn(async move {
        let settings = match runtime.db().get_trigger_settings() {
            Ok(s) => s,
            Err(e) => {
                eprintln!("[Glide MCP] Failed reading trigger settings: {e}");
                return;
            }
        };

        if !settings.mcp_enabled {
            eprintln!("[Glide MCP] Disabled in settings.");
            return;
        }

        let addr_str = format!("{}:{}", settings.mcp_host, settings.mcp_port);
        let addr: SocketAddr = match addr_str.parse() {
            Ok(a) => a,
            Err(e) => {
                eprintln!("[Glide MCP] Invalid bind address '{addr_str}': {e}");
                return;
            }
        };

        let app = Router::new()
            .route(
                "/health",
                get(|| async { Json(json!({ "status": "ok", "server": "glide-mcp" })) }),
            )
            .route("/", post(handle_http_rpc::<R>))
            .route("/mcp", post(handle_http_rpc::<R>))
            .route("/webhook/trigger", post(handle_webhook_trigger::<R>))
            .route("/handoff/export", post(handle_handoff_export::<R>))
            .route("/handoff/list", get(handle_handoff_list::<R>))
            .with_state(runtime);

        match tokio::net::TcpListener::bind(addr).await {
            Ok(listener) => {
                eprintln!("[Glide MCP] Listening on http://{addr}");
                if let Err(e) = axum::serve(listener, app).await {
                    eprintln!("[Glide MCP] Server exited: {e}");
                }
            }
            Err(e) => {
                eprintln!("[Glide MCP] Failed binding {addr}: {e}");
            }
        }
    });
}

async fn handle_http_rpc<R: GlideRuntime>(
    State(runtime): State<Arc<R>>,
    Json(req): Json<JsonRpcRequest>,
) -> (StatusCode, Json<JsonRpcResponse>) {
    let resp = handle_mcp_request(&runtime, req).await;
    (StatusCode::OK, Json(resp))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct WebhookTriggerPayload {
    action: Option<String>,
    workflow_id: Option<String>,
    mode: Option<String>,
    profile_id: Option<String>,
    prompt: Option<String>,
    start_url: Option<String>,
    provider: Option<String>,
    model: Option<String>,
}

async fn handle_webhook_trigger<R: GlideRuntime>(
    State(runtime): State<Arc<R>>,
    Json(body): Json<WebhookTriggerPayload>,
) -> (StatusCode, Json<Value>) {
    let action = body.action.as_deref().unwrap_or("run_task");
    let res = match action {
        "replay_workflow" => {
            dispatch_tool(
                &runtime,
                "replay_workflow",
                json!({
                    "workflow_id": body.workflow_id.unwrap_or_default(),
                    "mode": body.mode.unwrap_or_else(|| "auto".to_string()),
                }),
            )
            .await
        }
        _ => {
            dispatch_tool(
                &runtime,
                "run_task",
                json!({
                    "profile_id": body.profile_id.unwrap_or_else(|| "default".to_string()),
                    "prompt": body.prompt.unwrap_or_default(),
                    "start_url": body.start_url,
                    "provider": body.provider.unwrap_or_else(|| "ollama".to_string()),
                    "model": body.model.unwrap_or_else(|| "qwen2.5:7b".to_string()),
                }),
            )
            .await
        }
    };

    match res {
        Ok(payload) => (StatusCode::OK, Json(json!({ "ok": true, "result": payload }))),
        Err(err) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "error": err })),
        ),
    }
}

async fn handle_handoff_export<R: GlideRuntime>(
    State(runtime): State<Arc<R>>,
    Json(input): Json<ExportHandoffInput>,
) -> (StatusCode, Json<Value>) {
    match handoff::create_handoff(&runtime.db(), input) {
        Ok(rec) => (StatusCode::OK, Json(json!({ "ok": true, "handoff": rec }))),
        Err(err) => (
            StatusCode::BAD_REQUEST,
            Json(json!({ "ok": false, "error": err })),
        ),
    }
}

async fn handle_handoff_list<R: GlideRuntime>(
    State(runtime): State<Arc<R>>,
) -> (StatusCode, Json<Value>) {
    match runtime.db().list_handoffs() {
        Ok(list) => (StatusCode::OK, Json(json!({ "ok": true, "handoffs": list }))),
        Err(err) => (
            StatusCode::INTERNAL_SERVER_ERROR,
            Json(json!({ "ok": false, "error": err })),
        ),
    }
}

pub async fn handle_mcp_request<R: GlideRuntime>(
    runtime: &Arc<R>,
    req: JsonRpcRequest,
) -> JsonRpcResponse {
    let id = req.id.clone();

    match req.method.as_str() {
        "initialize" => ok_resp(
            id,
            json!({
                "protocolVersion": "2024-11-05",
                "capabilities": {
                    "tools": {}
                },
                "serverInfo": {
                    "name": "glide-mcp",
                    "version": env!("CARGO_PKG_VERSION")
                }
            }),
        ),
        "notifications/initialized" => ok_resp(id, json!({})),
        "tools/list" => ok_resp(
            id,
            json!({
                "tools": [
                    {
                        "name": "list_profiles",
                        "description": "List all isolated Glide browser profiles and their proxy/headless/safety settings.",
                        "inputSchema": {
                            "type": "object",
                            "properties": {},
                            "additionalProperties": false
                        }
                    },
                    {
                        "name": "run_task",
                        "description": "Execute an autonomous 0-human AI browser task using a Glide profile.",
                        "inputSchema": {
                            "type": "object",
                            "properties": {
                                "profile_id": { "type": "string", "description": "Profile ID (defaults to 'default')" },
                                "prompt": { "type": "string", "description": "Natural language instruction for the browser agent" },
                                "start_url": { "type": "string", "description": "Optional starting URL" },
                                "provider": { "type": "string", "enum": ["openai", "gemini", "anthropic", "ollama"] },
                                "model": { "type": "string", "description": "Model identifier (e.g. gpt-4o-mini or qwen2.5:7b)" }
                            },
                            "required": ["prompt"]
                        }
                    },
                    {
                        "name": "replay_workflow",
                        "description": "Replay a saved 0-token DOM or captured API workflow by workflow ID.",
                        "inputSchema": {
                            "type": "object",
                            "properties": {
                                "workflow_id": { "type": "string" },
                                "mode": { "type": "string", "enum": ["auto", "dom", "api"] }
                            },
                            "required": ["workflow_id"]
                        }
                    },
                    {
                        "name": "read_memory",
                        "description": "Read Glide's human-editable Markdown memory (global.md or <domain>.md).",
                        "inputSchema": {
                            "type": "object",
                            "properties": {
                                "scope": { "type": "string", "description": "'global' or domain name (e.g. 'example.com')" }
                            },
                            "required": ["scope"]
                        }
                    },
                    {
                        "name": "write_memory",
                        "description": "Write or update Glide's Markdown memory file for global rules or a specific domain.",
                        "inputSchema": {
                            "type": "object",
                            "properties": {
                                "scope": { "type": "string" },
                                "content": { "type": "string" }
                            },
                            "required": ["scope", "content"]
                        }
                    },
                    {
                        "name": "search_memory",
                        "description": "Full-text BM25 search across Glide's Markdown memory files via SQLite FTS5.",
                        "inputSchema": {
                            "type": "object",
                            "properties": {
                                "query": { "type": "string" },
                                "limit": { "type": "integer", "minimum": 1, "maximum": 50 }
                            },
                            "required": ["query"]
                        }
                    }
                ]
            }),
        ),
        "tools/call" => {
            let name = req
                .params
                .get("name")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let args = req
                .params
                .get("arguments")
                .cloned()
                .unwrap_or_else(|| json!({}));

            match dispatch_tool(runtime, name, args).await {
                Ok(payload) => ok_resp(
                    id,
                    json!({
                        "content": [
                            {
                                "type": "text",
                                "text": serde_json::to_string_pretty(&payload).unwrap_or_else(|_| payload.to_string())
                            }
                        ]
                    }),
                ),
                Err(msg) => ok_resp(
                    id,
                    json!({
                        "isError": true,
                        "content": [{ "type": "text", "text": msg }]
                    }),
                ),
            }
        }
        other => err_resp(id, -32601, format!("Method not found: {other}")),
    }
}

async fn dispatch_tool<R: GlideRuntime>(
    runtime: &Arc<R>,
    name: &str,
    args: Value,
) -> Result<Value, String> {
    match name {
        "list_profiles" => {
            let profiles = runtime.db().list_profiles()?;
            Ok(json!({ "profiles": profiles }))
        }
        "run_task" => {
            let prompt = args
                .get("prompt")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| "Missing required argument 'prompt'".to_string())?
                .to_string();
            let profile_id = args
                .get("profile_id")
                .and_then(|v| v.as_str())
                .unwrap_or("default")
                .to_string();
            let start_url = args
                .get("start_url")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string());
            let provider = args
                .get("provider")
                .and_then(|v| v.as_str())
                .unwrap_or("ollama")
                .to_string();
            let model = args
                .get("model")
                .and_then(|v| v.as_str())
                .unwrap_or("qwen2.5:7b")
                .to_string();

            let _ = runtime
                .db()
                .append_audit("mcp_client", "mcp_run_task", &profile_id, Some(&prompt));
            runtime
                .execute_task_json(profile_id, prompt, start_url, provider, model)
                .await
        }
        "replay_workflow" => {
            let workflow_id = args
                .get("workflow_id")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .ok_or_else(|| "Missing required argument 'workflow_id'".to_string())?
                .to_string();
            let mode = args
                .get("mode")
                .and_then(|v| v.as_str())
                .unwrap_or("auto")
                .to_string();

            let _ = runtime.db().append_audit(
                "mcp_client",
                "mcp_replay_workflow",
                &workflow_id,
                Some(&mode),
            );
            runtime.execute_replay_json(workflow_id, mode).await
        }
        "read_memory" => {
            let scope = args
                .get("scope")
                .and_then(|v| v.as_str())
                .unwrap_or("global");
            let content = memory::read_memory(scope)?;
            Ok(json!({ "scope": memory::sanitize_scope(scope), "content": content }))
        }
        "write_memory" => {
            let scope = args
                .get("scope")
                .and_then(|v| v.as_str())
                .ok_or_else(|| "Missing 'scope'".to_string())?;
            let content = args
                .get("content")
                .and_then(|v| v.as_str())
                .ok_or_else(|| "Missing 'content'".to_string())?;
            let file_path = memory::write_memory(&runtime.db(), scope, content)?;
            Ok(json!({ "scope": memory::sanitize_scope(scope), "filePath": file_path }))
        }
        "search_memory" => {
            let query = args
                .get("query")
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let limit = args
                .get("limit")
                .and_then(|v| v.as_i64())
                .unwrap_or(10);
            let hits = runtime.db().search_memories(query, limit)?;
            Ok(json!({ "hits": hits }))
        }
        _ => Err(format!("Unknown MCP tool '{name}'")),
    }
}

pub async fn send_telegram_alert(db: &Database, http: &reqwest::Client, message: &str) {
    let Ok(settings) = db.get_trigger_settings() else {
        return;
    };
    if !settings.telegram_enabled {
        return;
    }
    let Some(chat_id) = settings
        .telegram_allowed_chat_id
        .as_deref()
        .filter(|s| !s.trim().is_empty())
    else {
        return;
    };
    let Ok(Some(token)) = db.resolve_telegram_token() else {
        return;
    };

    let url = format!("https://api.telegram.org/bot{}/sendMessage", token.as_str());
    let _ = http
        .post(&url)
        .json(&json!({
            "chat_id": chat_id,
            "text": message,
        }))
        .send()
        .await;
}

pub fn spawn_telegram_poller<R: GlideRuntime>(runtime: Arc<R>, http: reqwest::Client) {
    tokio::spawn(async move {
        let mut offset: i64 = 0;

        loop {
            let settings = match runtime.db().get_trigger_settings() {
                Ok(s) => s,
                Err(_) => {
                    tokio::time::sleep(Duration::from_secs(10)).await;
                    continue;
                }
            };

            if !settings.telegram_enabled {
                tokio::time::sleep(Duration::from_secs(8)).await;
                continue;
            }

            let token = match runtime.db().resolve_telegram_token() {
                Ok(Some(t)) => t,
                _ => {
                    tokio::time::sleep(Duration::from_secs(10)).await;
                    continue;
                }
            };

            let url = format!(
                "https://api.telegram.org/bot{}/getUpdates?offset={}&timeout=20",
                token.as_str(),
                offset
            );

            let resp = match http.get(&url).timeout(Duration::from_secs(30)).send().await {
                Ok(r) => r,
                Err(_) => {
                    tokio::time::sleep(Duration::from_secs(5)).await;
                    continue;
                }
            };

            let Ok(payload) = resp.json::<Value>().await else {
                tokio::time::sleep(Duration::from_secs(5)).await;
                continue;
            };

            let Some(updates) = payload.get("result").and_then(|v| v.as_array()) else {
                tokio::time::sleep(Duration::from_secs(3)).await;
                continue;
            };

            for upd in updates {
                if let Some(uid) = upd.get("update_id").and_then(|v| v.as_i64()) {
                    offset = offset.max(uid + 1);
                }
                let Some(msg) = upd.get("message") else {
                    continue;
                };
                let Some(chat_id) = msg.pointer("/chat/id").and_then(|v| v.as_i64()) else {
                    continue;
                };
                let chat_id_str = chat_id.to_string();

                if let Some(allowed) = settings.telegram_allowed_chat_id.as_deref() {
                    if !allowed.trim().is_empty() && allowed.trim() != chat_id_str {
                        continue;
                    }
                }

                let text = msg
                    .get("text")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                if text.is_empty() {
                    continue;
                }

                let reply = handle_telegram_command(&runtime, text).await;
                let send_url =
                    format!("https://api.telegram.org/bot{}/sendMessage", token.as_str());
                let _ = http
                    .post(&send_url)
                    .json(&json!({
                        "chat_id": chat_id,
                        "text": reply,
                    }))
                    .send()
                    .await;
            }
        }
    });
}

async fn handle_telegram_command<R: GlideRuntime>(runtime: &Arc<R>, text: &str) -> String {
    if text == "/start" || text == "/help" {
        return "Glide Remote Trigger Ready.\nCommands:\n/profiles\n/routines\n/replay <workflow_id>\n/approve <approval_id>\n/deny <approval_id>\nOr send any natural-language task to run autonomously.".to_string();
    }

    if let Some(approval_id) = text.strip_prefix("/approve").map(str::trim) {
        if approval_id.is_empty() {
            return "Usage: /approve <approval_id>".to_string();
        }
        return match runtime.resolve_hitl_approval(approval_id, true) {
            Ok(()) => format!("Approved HITL gate '{approval_id}'."),
            Err(e) => format!("Failed approving '{approval_id}': {e}"),
        };
    }

    if let Some(approval_id) = text.strip_prefix("/deny").map(str::trim) {
        if approval_id.is_empty() {
            return "Usage: /deny <approval_id>".to_string();
        }
        return match runtime.resolve_hitl_approval(approval_id, false) {
            Ok(()) => format!("Denied HITL gate '{approval_id}'."),
            Err(e) => format!("Failed denying '{approval_id}': {e}"),
        };
    }

    if text == "/profiles" {
        return match runtime.db().list_profiles() {
            Ok(list) => list
                .into_iter()
                .map(|p| format!("• {} ({}) [{}]", p.name, p.id, p.safety_mode))
                .collect::<Vec<_>>()
                .join("\n"),
            Err(e) => format!("Error listing profiles: {e}"),
        };
    }

    if text == "/routines" {
        return match runtime.db().list_workflows() {
            Ok(list) => {
                if list.is_empty() {
                    "No saved 0-token routines yet.".to_string()
                } else {
                    list.into_iter()
                        .map(|w| format!("• {} [{}] (saved {} tok)", w.name, w.id, w.tokens_saved))
                        .collect::<Vec<_>>()
                        .join("\n")
                }
            }
            Err(e) => format!("Error listing routines: {e}"),
        };
    }

    if let Some(wf_id) = text.strip_prefix("/replay").map(str::trim) {
        if wf_id.is_empty() {
            return "Usage: /replay <workflow_id>".to_string();
        }
        let _ = runtime
            .db()
            .append_audit("telegram_bot", "telegram_replay", wf_id, None);
        return match runtime
            .execute_replay_json(wf_id.to_string(), "auto".to_string())
            .await
        {
            Ok(res) => format!(
                "Replay finished: {}",
                serde_json::to_string_pretty(&res).unwrap_or_default()
            ),
            Err(e) => format!("Replay failed: {e}"),
        };
    }

    let _ = runtime
        .db()
        .append_audit("telegram_bot", "telegram_run_task", "default", Some(text));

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
            "Task completed:\n{}",
            serde_json::to_string_pretty(&res).unwrap_or_default()
        ),
        Err(e) => format!("Task failed: {e}"),
    }
}
