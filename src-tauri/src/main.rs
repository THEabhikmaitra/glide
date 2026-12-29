#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod channels;
mod cli;
mod db;
mod engine_manager;
mod handoff;
mod hidden_desktop;
mod importer;
mod mcp_server;
mod memory;
mod sync;
mod telemetry;
mod totp;
mod vault;

use crate::db::{
    AppSettings, AuditLog, BookmarkEntry, ByokKeySummary, CredentialSummary, Database,
    GlideMetrics, HandoffRecord, HistoryEntry, MemoryEntry, Profile, Project, SaveByokKeyInput,
    SaveCredentialInput, TaskRecord, TriggerSettings, UpsertProfileInput, UpsertProjectInput,
    UpsertWorkflowInput, Workflow,
};
use crate::handoff::ExportHandoffInput;
use crate::importer::{BrowserImportResult, DetectedAgent, DetectedBrowser, RecoveryKeyBundle};
use crate::sync::SyncImportSummary;
use crate::telemetry::UpdateCheckResult;
use crate::engine_manager::EngineStatus;
use chrono::Utc;
use cron::Schedule;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::str::FromStr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex as StdMutex, Weak};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, State, WindowEvent};
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::process::{Child, ChildStdin, Command};
use tokio::sync::{oneshot, Mutex, Notify};
use uuid::Uuid;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RunTaskInput {
    pub profile_id: String,
    pub prompt: String,
    pub start_url: Option<String>,
    pub provider: String,
    pub model: String,
    pub workflow_name: Option<String>,
    pub save_as_routine: Option<bool>,
    pub headless_override: Option<bool>,
    pub safety_mode_override: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskStartedEvent {
    pub run_id: String,
    pub profile_id: String,
    pub profile_name: String,
    pub prompt: String,
    pub provider: String,
    pub model: String,
    pub kind: String,
    pub started_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskLogEvent {
    pub run_id: String,
    pub timestamp: String,
    pub level: String,
    pub source: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskFrameEvent {
    pub run_id: String,
    pub timestamp: String,
    pub image_base64: String,
    pub url: String,
    pub cursor_x: f64,
    pub cursor_y: f64,
    #[serde(default)]
    pub action: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HitlRequestEvent {
    pub approval_id: String,
    pub run_id: String,
    pub action_summary: String,
    pub matched_keywords: Vec<String>,
    pub target_url: String,
    pub requested_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskRunResult {
    pub run_id: String,
    pub success: bool,
    pub mode: String,
    pub tokens_used: i64,
    pub tokens_saved: i64,
    pub output: Value,
    pub cached_js_script: Option<String>,
    pub captured_api_json: Option<String>,
    #[serde(default)]
    pub learned_note: Option<String>,
    #[serde(default)]
    pub api_promoted: bool,
    #[serde(default)]
    pub duration_ms: Option<i64>,
    pub error: Option<String>,
    pub workflow_id: Option<String>,
}

#[allow(dead_code)]
enum SidecarHandle {
    Standard(Child),
    Hidden(hidden_desktop::HiddenProcessIo),
}

enum SidecarStdin {
    Standard(ChildStdin),
    Hidden(tokio::fs::File),
}

impl SidecarStdin {
    async fn write_all_and_flush(&mut self, bytes: &[u8]) -> Result<(), String> {
        match self {
            SidecarStdin::Standard(s) => {
                s.write_all(bytes)
                    .await
                    .map_err(|e| format!("Failed writing to sidecar stdin: {e}"))?;
                s.flush()
                    .await
                    .map_err(|e| format!("Failed flushing sidecar stdin: {e}"))?;
            }
            SidecarStdin::Hidden(f) => {
                f.write_all(bytes)
                    .await
                    .map_err(|e| format!("Failed writing to hidden sidecar stdin: {e}"))?;
                f.flush()
                    .await
                    .map_err(|e| format!("Failed flushing hidden sidecar stdin: {e}"))?;
            }
        }
        Ok(())
    }
}

struct SidecarProcess {
    _child: SidecarHandle,
    stdin: SidecarStdin,
}

pub struct SidecarBridge {
    proc: Mutex<Option<SidecarProcess>>,
    pending: Arc<Mutex<HashMap<String, oneshot::Sender<Result<Value, String>>>>>,
    host: StdMutex<Option<Weak<AppState>>>,
    use_hidden_desktop: bool,
}

impl SidecarBridge {
    pub fn new() -> Self {
        Self {
            proc: Mutex::new(None),
            pending: Arc::new(Mutex::new(HashMap::new())),
            host: StdMutex::new(None),
            use_hidden_desktop: false,
        }
    }

    pub fn new_hidden() -> Self {
        Self {
            proc: Mutex::new(None),
            pending: Arc::new(Mutex::new(HashMap::new())),
            host: StdMutex::new(None),
            use_hidden_desktop: true,
        }
    }

    pub fn attach_host(&self, state: &Arc<AppState>) {
        if let Ok(mut guard) = self.host.lock() {
            *guard = Some(Arc::downgrade(state));
        }
    }

    fn resolve_sidecar_deps_dir() -> Option<PathBuf> {
        let mut candidates: Vec<PathBuf> = Vec::new();
        if let Ok(exe_path) = std::env::current_exe() {
            if let Some(dir) = exe_path.parent() {
                candidates.push(dir.join("sidecar-deps").join("node_modules"));
                // macOS .app bundle: Contents/MacOS/<bin> -> Contents/Resources/sidecar-deps/node_modules
                if let Some(contents) = dir.parent() {
                    candidates.push(
                        contents
                            .join("Resources")
                            .join("sidecar-deps")
                            .join("node_modules"),
                    );
                }
            }
        }
        #[cfg(target_os = "linux")]
        {
            candidates.push(PathBuf::from("/usr/lib/Glide/sidecar-deps/node_modules"));
            candidates.push(PathBuf::from("/usr/lib/glide/sidecar-deps/node_modules"));
        }
        let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        candidates.push(manifest_dir.join("sidecar-deps").join("node_modules"));
        if let Some(root) = manifest_dir.parent() {
            candidates.push(root.join("sidecar").join("node_modules"));
        }
        candidates.into_iter().find(|p| p.join("patchright-core").join("package.json").is_file())
    }

    fn resolve_sidecar_command() -> Result<(PathBuf, Vec<String>), String> {
        let (plain_name, triple_name): (&str, &str) = if cfg!(target_os = "windows") {
            ("glide-sidecar.exe", "glide-sidecar-x86_64-pc-windows-msvc.exe")
        } else if cfg!(all(target_os = "macos", target_arch = "aarch64")) {
            ("glide-sidecar", "glide-sidecar-aarch64-apple-darwin")
        } else if cfg!(target_os = "macos") {
            ("glide-sidecar", "glide-sidecar-x86_64-apple-darwin")
        } else {
            ("glide-sidecar", "glide-sidecar-x86_64-unknown-linux-gnu")
        };

        if let Ok(exe_path) = std::env::current_exe() {
            if let Some(dir) = exe_path.parent() {
                let bundled = dir.join(plain_name);
                if bundled.is_file() {
                    return Ok((bundled, Vec::new()));
                }
                let target_bundled = dir.join(triple_name);
                if target_bundled.is_file() {
                    return Ok((target_bundled, Vec::new()));
                }
            }
        }

        let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let dev_bin = manifest_dir.join("binaries").join(triple_name);
        if dev_bin.is_file() {
            return Ok((dev_bin, Vec::new()));
        }

        let dev_script = manifest_dir
            .parent()
            .map(|p| p.join("sidecar").join("src").join("index.ts"))
            .unwrap_or_else(|| PathBuf::from("sidecar/src/index.ts"));
        if dev_script.is_file() {
            return Ok((
                PathBuf::from("bun"),
                vec!["run".to_string(), dev_script.to_string_lossy().to_string()],
            ));
        }

        Err("Glide sidecar binary not found. Compile sidecar/src/index.ts with Bun first.".to_string())
    }

    async fn ensure_started(&self) -> Result<(), String> {
        let mut guard = self.proc.lock().await;
        if guard.is_some() {
            return Ok(());
        }

        let state = self
            .host
            .lock()
            .map_err(|_| "Sidecar host mutex poisoned".to_string())?
            .as_ref()
            .and_then(Weak::upgrade)
            .ok_or_else(|| "Sidecar host AppState unavailable".to_string())?;

        let (program, args) = Self::resolve_sidecar_command()?;
        let deps_dir = Self::resolve_sidecar_deps_dir();
        if let Some(ref d) = deps_dir {
            // Ensure inherited env carries NODE_PATH even for Win32 hidden desktop spawn.
            std::env::set_var("NODE_PATH", d);
        }
        let (handle, stdin, stdout_reader, stderr_reader): (
            SidecarHandle,
            SidecarStdin,
            Box<dyn tokio::io::AsyncRead + Unpin + Send>,
            Box<dyn tokio::io::AsyncRead + Unpin + Send>,
        ) = if self.use_hidden_desktop {
            match hidden_desktop::spawn_on_hidden_desktop(&program, &args) {
                Ok(io) => {
                    let stdin_f = tokio::fs::File::from_std(io.stdin_write.try_clone().map_err(|e| e.to_string())?);
                    let stdout_f = tokio::fs::File::from_std(io.stdout_read.try_clone().map_err(|e| e.to_string())?);
                    let stderr_f = tokio::fs::File::from_std(io.stderr_read.try_clone().map_err(|e| e.to_string())?);
                    (
                        SidecarHandle::Hidden(io),
                        SidecarStdin::Hidden(stdin_f),
                        Box::new(stdout_f),
                        Box::new(stderr_f),
                    )
                }
                Err(err) => {
                    eprintln!("[Glide HiddenDesktop] Fallback to standard sidecar: {err}");
                    let mut cmd = Command::new(&program);
                    cmd.args(&args)
                        .stdin(Stdio::piped())
                        .stdout(Stdio::piped())
                        .stderr(Stdio::piped());
                    if let Some(ref d) = deps_dir {
                        cmd.env("NODE_PATH", d);
                        if let Some(parent) = d.parent() {
                            cmd.current_dir(parent);
                        }
                    }
                    #[cfg(target_os = "windows")]
                    {
                        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                        cmd.creation_flags(CREATE_NO_WINDOW);
                    }
                    let mut child = cmd
                        .spawn()
                        .map_err(|e| format!("Failed spawning sidecar ({}): {e}", program.display()))?;
                    let stdin = child.stdin.take().ok_or("Sidecar stdin unavailable")?;
                    let stdout = child.stdout.take().ok_or("Sidecar stdout unavailable")?;
                    let stderr = child.stderr.take().ok_or("Sidecar stderr unavailable")?;
                    (
                        SidecarHandle::Standard(child),
                        SidecarStdin::Standard(stdin),
                        Box::new(stdout),
                        Box::new(stderr),
                    )
                }
            }
        } else {
            let mut cmd = Command::new(&program);
            cmd.args(&args)
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());
            if let Some(ref d) = deps_dir {
                cmd.env("NODE_PATH", d);
                if let Some(parent) = d.parent() {
                    cmd.current_dir(parent);
                }
            }

            #[cfg(target_os = "windows")]
            {
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                cmd.creation_flags(CREATE_NO_WINDOW);
            }

            let mut child = cmd
                .spawn()
                .map_err(|e| format!("Failed spawning sidecar ({}): {e}", program.display()))?;

            let stdin = child
                .stdin
                .take()
                .ok_or_else(|| "Sidecar stdin unavailable".to_string())?;
            let stdout = child
                .stdout
                .take()
                .ok_or_else(|| "Sidecar stdout unavailable".to_string())?;
            let stderr = child
                .stderr
                .take()
                .ok_or_else(|| "Sidecar stderr unavailable".to_string())?;

            (
                SidecarHandle::Standard(child),
                SidecarStdin::Standard(stdin),
                Box::new(stdout),
                Box::new(stderr),
            )
        };

        *guard = Some(SidecarProcess {
            _child: handle,
            stdin,
        });
        drop(guard);

        // Read stderr diagnostics
        let app_err = state.app_handle.clone();
        tokio::spawn(async move {
            let mut lines = BufReader::new(stderr_reader).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                if !line.trim().is_empty() {
                    eprintln!("[Glide Sidecar stderr] {line}");
                    if let Some(app) = &app_err {
                        let _ = app.emit(
                            "glide://task-log",
                            TaskLogEvent {
                                run_id: "sidecar".to_string(),
                                timestamp: Utc::now().to_rfc3339(),
                                level: "info".to_string(),
                                source: "sidecar".to_string(),
                                message: line,
                            },
                        );
                    }
                }
            }
        });

        // Read stdout newline-delimited JSON-RPC 2.0
        let state_out = Arc::clone(&state);
        let pending_out = Arc::clone(&self.pending);
        let is_hidden = self.use_hidden_desktop;
        tokio::spawn(async move {
            let mut lines = BufReader::new(stdout_reader).lines();
            while let Ok(Some(line)) = lines.next_line().await {
                let trimmed = line.trim();
                if trimmed.is_empty() {
                    continue;
                }
                let Ok(msg) = serde_json::from_str::<Value>(trimmed) else {
                    eprintln!("[Glide Sidecar non-JSON stdout] {trimmed}");
                    continue;
                };

                // 1. Incoming request from sidecar (Blind Autofill or HITL Safety Gate)
                if let (Some(req_id), Some(method)) = (
                    msg.get("id").cloned(),
                    msg.get("method").and_then(|m| m.as_str()),
                ) {
                    let params = msg.get("params").cloned().unwrap_or_else(|| json!({}));
                    let st = Arc::clone(&state_out);
                    let m_name = method.to_string();

                    tokio::spawn(async move {
                        let reply = match m_name.as_str() {
                            "vault/getCredential" => {
                                let domain = params
                                    .get("domain")
                                    .and_then(|v| v.as_str())
                                    .unwrap_or("");
                                let actor = params
                                    .get("runId")
                                    .and_then(|v| v.as_str())
                                    .unwrap_or("sidecar");

                                let app_cfg = st.db.get_app_settings().ok();
                                let norm_dom = domain
                                    .trim()
                                    .trim_start_matches("https://")
                                    .trim_start_matches("http://")
                                    .split('/')
                                    .next()
                                    .unwrap_or("")
                                    .to_lowercase();
                                let autofill_allowed = app_cfg
                                    .as_ref()
                                    .map(|c| {
                                        c.autofill_enabled
                                            && !c.excluded_domains.iter().any(|ex| {
                                                let e = ex.trim().to_lowercase();
                                                !e.is_empty()
                                                    && (norm_dom == e
                                                        || norm_dom.ends_with(&format!(".{e}")))
                                            })
                                    })
                                    .unwrap_or(true);

                                if !autofill_allowed {
                                    let _ = st.db.append_audit(
                                        actor,
                                        "blind_autofill_excluded",
                                        domain,
                                        Some("Blocked by global Autofill or Excluded Domains setting"),
                                    );
                                    json!({
                                        "jsonrpc": "2.0",
                                        "id": req_id,
                                        "result": { "found": false }
                                    })
                                } else {
                                    let policy_allow = match st.db.peek_credential_policy(domain) {
                                        Ok(Some((matched_domain, policy)))
                                            if policy == "ask_first" =>
                                        {
                                            st.request_hitl_approval(json!({
                                                "runId": actor,
                                                "actionSummary": format!("Blind autofill vault credential for '{matched_domain}'"),
                                                "matchedKeywords": ["vault_autofill", matched_domain],
                                                "targetUrl": format!("https://{matched_domain}"),
                                            }))
                                            .await
                                        }
                                        Ok(Some((_, policy))) if policy == "blocked" => false,
                                        _ => true,
                                    };

                                    if !policy_allow {
                                        let _ = st.db.append_audit(
                                            actor,
                                            "blind_autofill_denied",
                                            domain,
                                            Some("Denied by credential access policy or HITL gate"),
                                        );
                                        json!({
                                            "jsonrpc": "2.0",
                                            "id": req_id,
                                            "result": { "found": false }
                                        })
                                    } else {
                                        match st.db.resolve_credential_for_domain(domain, actor) {
                                            Ok(Some((username, password, totp_secret))) => {
                                                let totp_code = totp_secret
                                                    .as_deref()
                                                    .and_then(|s| totp::generate_totp(s).ok());
                                                json!({
                                                    "jsonrpc": "2.0",
                                                    "id": req_id,
                                                    "result": {
                                                        "found": true,
                                                        "username": username,
                                                        "password": password.as_str(),
                                                        "totpCode": totp_code
                                                    }
                                                })
                                            }
                                            Ok(None) => json!({
                                                "jsonrpc": "2.0",
                                                "id": req_id,
                                                "result": { "found": false }
                                            }),
                                            Err(e) => json!({
                                                "jsonrpc": "2.0",
                                                "id": req_id,
                                                "error": { "code": -32000, "message": e }
                                            }),
                                        }
                                    }
                                }
                            }
                            "vault/getEmailOtp" => {
                                let domain = params.get("domain").and_then(|v| v.as_str());
                                match fetch_imap_otp_from_db(&st.db, domain).await {
                                    Ok(Some(code)) => json!({
                                        "jsonrpc": "2.0",
                                        "id": req_id,
                                        "result": { "found": true, "code": code }
                                    }),
                                    Ok(None) => json!({
                                        "jsonrpc": "2.0",
                                        "id": req_id,
                                        "result": { "found": false }
                                    }),
                                    Err(e) => json!({
                                        "jsonrpc": "2.0",
                                        "id": req_id,
                                        "error": { "code": -32000, "message": e }
                                    }),
                                }
                            }
                            "hitl/requestApproval" => {
                                let approved = st.request_hitl_approval(params).await;
                                json!({
                                    "jsonrpc": "2.0",
                                    "id": req_id,
                                    "result": { "approved": approved }
                                })
                            }
                            "handoff/export" => {
                                match serde_json::from_value::<ExportHandoffInput>(params) {
                                    Ok(input) => match handoff::create_handoff(&st.db, input) {
                                        Ok(rec) => {
                                            st.emit_event("glide://handoff-requested", &rec);
                                            json!({
                                                "jsonrpc": "2.0",
                                                "id": req_id,
                                                "result": { "handoff": rec }
                                            })
                                        }
                                        Err(e) => json!({
                                            "jsonrpc": "2.0",
                                            "id": req_id,
                                            "error": { "code": -32000, "message": e }
                                        }),
                                    },
                                    Err(e) => json!({
                                        "jsonrpc": "2.0",
                                        "id": req_id,
                                        "error": { "code": -32602, "message": e.to_string() }
                                    }),
                                }
                            }
                            _ => json!({
                                "jsonrpc": "2.0",
                                "id": req_id,
                                "error": { "code": -32601, "message": format!("Unknown host method {m_name}") }
                            }),
                        };
                        if is_hidden {
                            let _ = st.hidden_sidecar.send_raw(&reply).await;
                        } else {
                            let _ = st.sidecar.send_raw(&reply).await;
                        }
                    });
                    continue;
                }

                // 2. Notification from sidecar (e.g. task/log, task/frame)
                if msg.get("id").is_none() {
                    let notif_method = msg.get("method").and_then(|m| m.as_str());
                    if let Some(params) = msg.get("params") {
                        match notif_method {
                            Some("task/log") => {
                                if let Ok(evt) =
                                    serde_json::from_value::<TaskLogEvent>(params.clone())
                                {
                                    if let Some(app) = &state_out.app_handle {
                                        let _ = app.emit("glide://task-log", evt);
                                    }
                                }
                            }
                            Some("task/frame") => {
                                if let Ok(evt) =
                                    serde_json::from_value::<TaskFrameEvent>(params.clone())
                                {
                                    if let Some(app) = &state_out.app_handle {
                                        let _ = app.emit("glide://task-frame", evt);
                                    }
                                }
                            }
                            _ => {}
                        }
                    }
                    continue;
                }

                // 3. Response to Rust -> Sidecar request
                if let Some(id_str) = msg.get("id").and_then(|v| v.as_str()) {
                    let tx = pending_out.lock().await.remove(id_str);
                    if let Some(sender) = tx {
                        if let Some(err) = msg.get("error") {
                            let err_msg = err
                                .get("message")
                                .and_then(|m| m.as_str())
                                .unwrap_or("Sidecar RPC error")
                                .to_string();
                            let _ = sender.send(Err(err_msg));
                        } else {
                            let res = msg.get("result").cloned().unwrap_or(Value::Null);
                            let _ = sender.send(Ok(res));
                        }
                    }
                }
            }

            if is_hidden {
                *state_out.hidden_sidecar.proc.lock().await = None;
            } else {
                *state_out.sidecar.proc.lock().await = None;
            }
            let mut left = pending_out.lock().await;
            for (_, tx) in left.drain() {
                let _ = tx.send(Err("Sidecar process exited unexpectedly".to_string()));
            }
        });

        Ok(())
    }

    async fn send_raw(&self, payload: &Value) -> Result<(), String> {
        let mut line = serde_json::to_string(payload)
            .map_err(|e| format!("Failed serializing JSON-RPC message: {e}"))?;
        line.push('\n');

        let mut guard = self.proc.lock().await;
        let proc = guard
            .as_mut()
            .ok_or_else(|| "Sidecar is not running".to_string())?;
        proc.stdin.write_all_and_flush(line.as_bytes()).await?;
        Ok(())
    }

    pub async fn call(&self, method: &str, params: Value) -> Result<Value, String> {
        self.ensure_started().await?;
        let id = Uuid::new_v4().to_string();
        let (tx, rx) = oneshot::channel();
        self.pending.lock().await.insert(id.clone(), tx);

        let req = json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": method,
            "params": params
        });

        if let Err(e) = self.send_raw(&req).await {
            self.pending.lock().await.remove(&id);
            return Err(e);
        }

        rx.await
            .map_err(|_| "Sidecar response channel dropped".to_string())?
    }

    pub async fn call_if_running(&self, method: &str, params: Value) -> Result<Option<Value>, String> {
        {
            let guard = self.proc.lock().await;
            if guard.is_none() {
                return Ok(None);
            }
        }
        let id = Uuid::new_v4().to_string();
        let (tx, rx) = oneshot::channel();
        self.pending.lock().await.insert(id.clone(), tx);

        let req = json!({
            "jsonrpc": "2.0",
            "id": id,
            "method": method,
            "params": params
        });

        if let Err(e) = self.send_raw(&req).await {
            self.pending.lock().await.remove(&id);
            return Err(e);
        }

        let val = rx
            .await
            .map_err(|_| "Sidecar response channel dropped".to_string())??;
        Ok(Some(val))
    }
}

pub struct AppState {
    pub db: Arc<Database>,
    pub app_handle: Option<AppHandle>,
    pub http: reqwest::Client,
    pub sidecar: Arc<SidecarBridge>,
    pub hidden_sidecar: Arc<SidecarBridge>,
    pub quitting: AtomicBool,
    pub heartbeat_notify: Arc<Notify>,
    pub pending_approvals: StdMutex<HashMap<String, oneshot::Sender<bool>>>,
    pub webview_lock: tokio::sync::Mutex<()>,
}

impl AppState {
    fn emit_event<S: Serialize + Clone>(&self, event: &str, payload: S) {
        if let Some(app) = &self.app_handle {
            let _ = app.emit(event, payload);
        }
    }

    fn emit_rust_log(&self, run_id: &str, level: &str, message: &str) {
        self.emit_event(
            "glide://task-log",
            TaskLogEvent {
                run_id: run_id.to_string(),
                timestamp: Utc::now().to_rfc3339(),
                level: level.to_string(),
                source: "rust".to_string(),
                message: message.to_string(),
            },
        );
    }

    async fn resolve_executable_path(&self) -> Result<String, String> {
        let status = engine_manager::ensure_engine(self.app_handle.as_ref(), &self.http).await?;
        status.executable_path.ok_or_else(|| {
            "No Chromium, CloakBrowser, Edge, or Chrome executable found.".to_string()
        })
    }

    pub fn resolve_hitl_sync(&self, approval_id: &str, approved: bool) -> Result<(), String> {
        let sender = self
            .pending_approvals
            .lock()
            .map_err(|_| "HITL mutex poisoned")?
            .remove(approval_id)
            .ok_or_else(|| format!("HITL approval '{approval_id}' not found or already resolved"))?;

        let _ = self.db.append_audit(
            "hitl_gate",
            if approved { "hitl_approved" } else { "hitl_denied" },
            approval_id,
            None,
        );
        let _ = sender.send(approved);
        Ok(())
    }

    async fn request_hitl_approval(&self, params: Value) -> bool {
        let approval_id = format!("hitl_{}", &Uuid::new_v4().simple().to_string()[..8]);
        let run_id = params
            .get("runId")
            .and_then(|v| v.as_str())
            .unwrap_or("unknown")
            .to_string();
        let action_summary = params
            .get("actionSummary")
            .and_then(|v| v.as_str())
            .unwrap_or("Sensitive browser action")
            .to_string();
        let target_url = params
            .get("targetUrl")
            .and_then(|v| v.as_str())
            .unwrap_or("")
            .to_string();
        let matched_keywords: Vec<String> = params
            .get("matchedKeywords")
            .and_then(|v| v.as_array())
            .map(|arr| {
                arr.iter()
                    .filter_map(|x| x.as_str().map(String::from))
                    .collect()
            })
            .unwrap_or_default();

        let (tx, rx) = oneshot::channel();
        if let Ok(mut map) = self.pending_approvals.lock() {
            map.insert(approval_id.clone(), tx);
        } else {
            return false;
        }

        let _ = self.db.append_audit(
            &run_id,
            "hitl_requested",
            &approval_id,
            Some(&format!("{} ({})", action_summary, matched_keywords.join(", "))),
        );

        self.emit_rust_log(
            &run_id,
            "warn",
            &format!("HITL Guard paused action [{approval_id}]: {action_summary}"),
        );

        self.emit_event(
            "glide://hitl-request",
            HitlRequestEvent {
                approval_id: approval_id.clone(),
                run_id: run_id.clone(),
                action_summary: action_summary.clone(),
                matched_keywords: matched_keywords.clone(),
                target_url: target_url.clone(),
                requested_at: Utc::now().to_rfc3339(),
            },
        );

        let tg_msg = format!(
            "Glide HITL Guard [{approval_id}]\nRun: {run_id}\nURL: {target_url}\nMatched: {}\nAction: {action_summary}\nReply `/approve {approval_id}` or `/deny {approval_id}`.",
            matched_keywords.join(", ")
        );
        mcp_server::send_telegram_alert(&self.db, &self.http, &tg_msg).await;

        match tokio::time::timeout(std::time::Duration::from_secs(300), rx).await {
            Ok(Ok(decision)) => decision,
            _ => {
                if let Ok(mut map) = self.pending_approvals.lock() {
                    map.remove(&approval_id);
                }
                let _ = self.db.append_audit(
                    &run_id,
                    "hitl_timeout_denied",
                    &approval_id,
                    None,
                );
                false
            }
        }
    }

    pub async fn execute_task(&self, input: RunTaskInput) -> Result<TaskRunResult, String> {
        let run_id = format!("run_{}", Uuid::new_v4().simple());
        let profile = self
            .db
            .get_profile(&input.profile_id)?
            .ok_or_else(|| format!("Profile '{}' not found", input.profile_id))?;

        let executable_path = self.resolve_executable_path().await?;
        let (endpoint, api_key) = self
            .db
            .resolve_llm_credentials(&input.provider, &run_id)?;

        let start_url = input
            .start_url
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(|s| {
                if s.starts_with("http://") || s.starts_with("https://") {
                    s.to_string()
                } else {
                    format!("https://{s}")
                }
            })
            .unwrap_or_else(|| "https://example.com".to_string());
        let safety_mode = input
            .safety_mode_override
            .clone()
            .unwrap_or_else(|| profile.safety_mode.clone());
        let memory_context =
            memory::resolve_context_for_prompt(&self.db, &start_url, &input.prompt);

        self.emit_event(
            "glide://task-started",
            TaskStartedEvent {
                run_id: run_id.clone(),
                profile_id: profile.id.clone(),
                profile_name: profile.name.clone(),
                prompt: input.prompt.clone(),
                provider: input.provider.clone(),
                model: input.model.clone(),
                kind: "task".to_string(),
                started_at: Utc::now().to_rfc3339(),
            },
        );

        self.emit_rust_log(
            &run_id,
            "info",
            &format!(
                "Launching task on profile '{}' using {} (safety: {})",
                profile.name, input.provider, safety_mode
            ),
        );

        let profile_dir = self.db.profile_dir(&profile.id);
        let use_hidden_desktop = profile.hidden_desktop && cfg!(target_os = "windows");
        let headless = if use_hidden_desktop {
            false
        } else {
            input.headless_override.unwrap_or(profile.headless)
        };
        let app_cfg = self.db.get_app_settings().ok();
        let skills_val: Value = app_cfg
            .as_ref()
            .and_then(|c| serde_json::from_str(&c.skills_json).ok())
            .unwrap_or_else(|| json!({ "visual_browse": true, "adblock": true }));

        let _ = self.db.record_history(&input.prompt, &start_url);

        let rpc_params = json!({
            "runId": run_id,
            "executablePath": executable_path,
            "safetyMode": safety_mode,
            "memoryContext": memory_context,
            "options": {
                "adBlock": app_cfg.as_ref().map(|c| c.adblock_enabled).unwrap_or(true),
                "autoSubmitAfterAutofill": app_cfg.as_ref().map(|c| c.auto_submit_after_autofill).unwrap_or(false),
                "visualBrowse": skills_val.get("visual_browse").and_then(|v| v.as_bool()).unwrap_or(true),
                "xhrSniffer": skills_val.get("xhr_sniffer").and_then(|v| v.as_bool()).unwrap_or(true),
                "captchaHandoff": skills_val.get("captcha_handoff").and_then(|v| v.as_bool()).unwrap_or(true),
            },
            "profile": {
                "id": profile.id,
                "userDataDir": profile_dir.to_string_lossy().to_string(),
                "proxyUrl": profile.proxy_url,
                "headless": headless,
                "hiddenDesktop": use_hidden_desktop,
                "userAgent": profile.user_agent,
                "graphicsMode": profile.graphics_mode,
                "adBlock": app_cfg.as_ref().map(|c| c.adblock_enabled).unwrap_or(true),
            },
            "task": {
                "prompt": input.prompt,
                "startUrl": start_url,
            },
            "llm": {
                "provider": input.provider,
                "model": input.model,
                "endpoint": endpoint,
                "apiKey": api_key.as_str(),
            }
        });
        drop(api_key);

        let bridge = if use_hidden_desktop {
            &self.hidden_sidecar
        } else {
            &self.sidecar
        };
        let raw = bridge.call("task/execute", rpc_params).await?;

        let _ = self.db.touch_profile_used(&profile.id);

        let mut result: TaskRunResult = serde_json::from_value(raw)
            .map_err(|e| format!("Failed parsing sidecar TaskRunResult: {e}"))?;

        if skills_val
            .get("auto_memory")
            .and_then(|v| v.as_bool())
            .unwrap_or(true)
        {
            if let Some(note) = result.learned_note.as_deref() {
                let _ = memory::append_learned_note(&self.db, &start_url, note);
            }
        }

        if result.success && input.save_as_routine.unwrap_or(true) {
            let wf_name = input
                .workflow_name
                .clone()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| {
                    let short: String = input.prompt.chars().take(42).collect();
                    if input.prompt.chars().count() > 42 {
                        format!("{short}...")
                    } else {
                        short
                    }
                });

            let saved = self.db.upsert_workflow(UpsertWorkflowInput {
                id: None,
                name: wf_name,
                prompt: input.prompt.clone(),
                profile_id: profile.id.clone(),
                start_url: start_url.clone(),
                cached_js_script: result.cached_js_script.clone(),
                captured_api_json: result.captured_api_json.clone(),
                cron_schedule: None,
                enabled: true,
                safety_mode,
            })?;
            result.workflow_id = Some(saved.id.clone());
            let _ = self.db.record_workflow_execution(
                &saved.id,
                result.cached_js_script.as_deref(),
                result.captured_api_json.as_deref(),
                result.tokens_saved,
                result.tokens_used == 0,
                result.api_promoted || result.captured_api_json.is_some(),
                result.duration_ms,
                "compiled",
            );
            self.emit_event("glide://workflow-updated", saved);
            self.heartbeat_notify.notify_one();
        }

        self.emit_event("glide://task-completed", &result);
        Ok(result)
    }

    pub async fn execute_replay(
        &self,
        workflow_id: &str,
        mode: &str,
    ) -> Result<TaskRunResult, String> {
        let wf = self
            .db
            .get_workflow(workflow_id)?
            .ok_or_else(|| format!("Workflow '{workflow_id}' not found"))?;
        let profile = self
            .db
            .get_profile(&wf.profile_id)?
            .ok_or_else(|| format!("Profile '{}' not found", wf.profile_id))?;

        let run_id = format!("replay_{}", Uuid::new_v4().simple());
        let executable_path = self.resolve_executable_path().await?;
        let profile_dir = self.db.profile_dir(&profile.id);
        let safety_mode = if wf.safety_mode == "guard" || profile.safety_mode == "guard" {
            "guard".to_string()
        } else {
            "autonomous".to_string()
        };
        let memory_context =
            memory::resolve_context_for_prompt(&self.db, &wf.start_url, &wf.prompt);

        let keys = self.db.list_byok_keys().unwrap_or_default();
        let (provider, model) = if let Some(first) = keys.first() {
            (first.provider.clone(), first.default_model.clone())
        } else {
            ("ollama".to_string(), "qwen2.5:7b".to_string())
        };
        let (endpoint, api_key) = self
            .db
            .resolve_llm_credentials(&provider, &run_id)
            .unwrap_or_else(|_| {
                (
                    "http://localhost:11434/v1".to_string(),
                    zeroize::Zeroizing::new("ollama".to_string()),
                )
            });

        self.emit_event(
            "glide://task-started",
            TaskStartedEvent {
                run_id: run_id.clone(),
                profile_id: profile.id.clone(),
                profile_name: profile.name.clone(),
                prompt: wf.name.clone(),
                provider: provider.clone(),
                model: model.clone(),
                kind: format!("replay-{mode}"),
                started_at: Utc::now().to_rfc3339(),
            },
        );

        self.emit_rust_log(
            &run_id,
            "info",
            &format!(
                "Replaying 0-token routine '{}' (mode: {mode}, safety: {safety_mode})",
                wf.name
            ),
        );

        let app_cfg = self.db.get_app_settings().ok();
        let skills_val: Value = app_cfg
            .as_ref()
            .and_then(|c| serde_json::from_str(&c.skills_json).ok())
            .unwrap_or_else(|| json!({ "visual_browse": true, "adblock": true }));

        let use_hidden_desktop = profile.hidden_desktop && cfg!(target_os = "windows");
        let replay_headless = if use_hidden_desktop {
            false
        } else {
            profile.headless
        };
        let effective_mode = if mode == "auto" && wf.api_promoted && wf.captured_api_json.is_some() {
            "api"
        } else {
            mode
        };

        let rpc_params = json!({
            "runId": run_id,
            "executablePath": executable_path,
            "mode": effective_mode,
            "safetyMode": safety_mode,
            "memoryContext": memory_context,
            "options": {
                "adBlock": app_cfg.as_ref().map(|c| c.adblock_enabled).unwrap_or(true),
                "autoSubmitAfterAutofill": app_cfg.as_ref().map(|c| c.auto_submit_after_autofill).unwrap_or(false),
                "visualBrowse": skills_val.get("visual_browse").and_then(|v| v.as_bool()).unwrap_or(true),
                "xhrSniffer": skills_val.get("xhr_sniffer").and_then(|v| v.as_bool()).unwrap_or(true),
                "captchaHandoff": skills_val.get("captcha_handoff").and_then(|v| v.as_bool()).unwrap_or(true),
            },
            "profile": {
                "id": profile.id,
                "userDataDir": profile_dir.to_string_lossy().to_string(),
                "proxyUrl": profile.proxy_url,
                "headless": replay_headless,
                "hiddenDesktop": use_hidden_desktop,
                "userAgent": profile.user_agent,
                "graphicsMode": profile.graphics_mode,
                "adBlock": app_cfg.as_ref().map(|c| c.adblock_enabled).unwrap_or(true),
            },
            "workflow": {
                "id": wf.id,
                "name": wf.name,
                "prompt": wf.prompt,
                "startUrl": wf.start_url,
                "cachedJsScript": wf.cached_js_script,
                "capturedApiJson": wf.captured_api_json,
                "apiPromoted": wf.api_promoted,
            },
            "llm": {
                "provider": provider,
                "model": model,
                "endpoint": endpoint,
                "apiKey": api_key.as_str(),
            }
        });
        drop(api_key);

        let bridge = if use_hidden_desktop {
            &self.hidden_sidecar
        } else {
            &self.sidecar
        };
        let raw = bridge.call("workflow/replay", rpc_params).await?;

        let _ = self.db.touch_profile_used(&profile.id);

        let mut result: TaskRunResult = serde_json::from_value(raw)
            .map_err(|e| format!("Failed parsing replay result: {e}"))?;
        result.workflow_id = Some(wf.id.clone());

        if skills_val
            .get("auto_memory")
            .and_then(|v| v.as_bool())
            .unwrap_or(true)
        {
            if let Some(note) = result.learned_note.as_deref() {
                let _ = memory::append_learned_note(&self.db, &wf.start_url, note);
            }
        }

        let status_label = if result.success {
            if result.tokens_used == 0 {
                "0-token-ok"
            } else {
                "healed-ok"
            }
        } else {
            "failed"
        };

        let _ = self.db.record_workflow_execution(
            &wf.id,
            result.cached_js_script.as_deref(),
            result.captured_api_json.as_deref(),
            result.tokens_saved,
            result.success && result.tokens_used == 0,
            result.api_promoted,
            result.duration_ms,
            status_label,
        );

        if let Ok(Some(updated)) = self.db.get_workflow(&wf.id) {
            self.emit_event("glide://workflow-updated", updated);
        }
        self.emit_event("glide://task-completed", &result);
        Ok(result)
    }
}

// ---------------- Tauri Commands ----------------

#[tauri::command]
async fn get_engine_status() -> Result<EngineStatus, String> {
    Ok(engine_manager::get_engine_status())
}

#[tauri::command]
async fn ensure_engine(state: State<'_, Arc<AppState>>) -> Result<EngineStatus, String> {
    engine_manager::ensure_engine(state.app_handle.as_ref(), &state.http).await
}

#[tauri::command]
fn list_profiles(state: State<'_, Arc<AppState>>) -> Result<Vec<Profile>, String> {
    state.db.list_profiles()
}

#[tauri::command]
fn upsert_profile(
    state: State<'_, Arc<AppState>>,
    input: UpsertProfileInput,
) -> Result<Profile, String> {
    state.db.upsert_profile(input)
}

#[tauri::command]
fn delete_profile(state: State<'_, Arc<AppState>>, id: String) -> Result<(), String> {
    state.db.delete_profile(&id)
}

#[tauri::command]
async fn launch_manual_login(
    state: State<'_, Arc<AppState>>,
    profile_id: String,
    start_url: Option<String>,
) -> Result<(), String> {
    let profile = state
        .db
        .get_profile(&profile_id)?
        .ok_or_else(|| format!("Profile '{profile_id}' not found"))?;
    let executable_path = state.resolve_executable_path().await?;
    let profile_dir = state.db.profile_dir(&profile.id);

    state
        .sidecar
        .call(
            "profile/manualLogin",
            json!({
                "executablePath": executable_path,
                "profile": {
                    "id": profile.id,
                    "userDataDir": profile_dir.to_string_lossy().to_string(),
                    "proxyUrl": profile.proxy_url,
                    "userAgent": profile.user_agent,
                },
                "startUrl": start_url.unwrap_or_else(|| "https://accounts.google.com".to_string()),
            }),
        )
        .await?;

    let _ = state.db.touch_profile_used(&profile.id);
    Ok(())
}

#[tauri::command]
fn list_workflows(state: State<'_, Arc<AppState>>) -> Result<Vec<Workflow>, String> {
    state.db.list_workflows()
}

#[tauri::command]
fn upsert_workflow(
    state: State<'_, Arc<AppState>>,
    input: UpsertWorkflowInput,
) -> Result<Workflow, String> {
    let saved = state.db.upsert_workflow(input)?;
    state.heartbeat_notify.notify_one();
    Ok(saved)
}

#[tauri::command]
fn delete_workflow(state: State<'_, Arc<AppState>>, id: String) -> Result<(), String> {
    let res = state.db.delete_workflow(&id);
    state.heartbeat_notify.notify_one();
    res
}

#[tauri::command]
async fn replay_workflow(
    state: State<'_, Arc<AppState>>,
    workflow_id: String,
    mode: Option<String>,
) -> Result<TaskRunResult, String> {
    state
        .execute_replay(&workflow_id, mode.as_deref().unwrap_or("auto"))
        .await
}

#[tauri::command]
async fn run_task(
    state: State<'_, Arc<AppState>>,
    input: RunTaskInput,
) -> Result<TaskRunResult, String> {
    state.execute_task(input).await
}

#[tauri::command]
fn resolve_hitl_approval(
    state: State<'_, Arc<AppState>>,
    approval_id: String,
    approved: bool,
) -> Result<(), String> {
    state.resolve_hitl_sync(&approval_id, approved)
}

#[tauri::command]
fn list_memories(state: State<'_, Arc<AppState>>) -> Result<Vec<MemoryEntry>, String> {
    let _ = memory::ensure_global_memory(&state.db);
    state.db.list_memories()
}

#[tauri::command]
fn read_memory(scope: String) -> Result<String, String> {
    memory::read_memory(&scope)
}

#[tauri::command]
fn write_memory(
    state: State<'_, Arc<AppState>>,
    scope: String,
    content: String,
) -> Result<String, String> {
    memory::write_memory(&state.db, &scope, &content)
}

#[tauri::command]
fn delete_memory(state: State<'_, Arc<AppState>>, scope: String) -> Result<(), String> {
    memory::delete_memory(&state.db, &scope)
}

#[tauri::command]
fn search_memories(
    state: State<'_, Arc<AppState>>,
    query: String,
    limit: Option<i64>,
) -> Result<Vec<MemoryEntry>, String> {
    let _ = memory::ensure_global_memory(&state.db);
    state.db.search_memories(&query, limit.unwrap_or(20))
}

#[tauri::command]
async fn list_ollama_models(
    state: State<'_, Arc<AppState>>,
    endpoint: Option<String>,
) -> Result<Vec<String>, String> {
    let base = endpoint
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| "http://localhost:11434".to_string());
    let base = base
        .trim_end_matches('/')
        .trim_end_matches("/v1")
        .to_string();
    let url = format!("{base}/api/tags");

    let resp = state
        .http
        .get(&url)
        .timeout(std::time::Duration::from_secs(3))
        .send()
        .await
        .map_err(|e| format!("Ollama unreachable at {url}: {e}"))?;

    let data: Value = resp
        .json()
        .await
        .map_err(|e| format!("Invalid Ollama response: {e}"))?;

    let models = data
        .get("models")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|m| m.get("name").and_then(|n| n.as_str()).map(String::from))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();

    Ok(models)
}

#[tauri::command]
async fn list_openai_compatible_models(
    state: State<'_, Arc<AppState>>,
    endpoint: String,
    api_key: Option<String>,
) -> Result<Vec<String>, String> {
    let base = endpoint.trim_end_matches('/').trim_end_matches("/v1").to_string();
    let url = format!("{base}/models");

    let mut req = state.http.get(&url).timeout(std::time::Duration::from_secs(8));
    if let Some(key) = api_key.filter(|k| !k.trim().is_empty()) {
        req = req.bearer_auth(key.trim());
    }

    let resp = req
        .send()
        .await
        .map_err(|e| format!("Model discovery unreachable at {url}: {e}"))?;

    let data: Value = resp
        .json()
        .await
        .map_err(|e| format!("Invalid model discovery response: {e}"))?;

    let models = data
        .get("data")
        .and_then(|v| v.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|m| m.get("id").and_then(|n| n.as_str()).map(String::from))
                .collect::<Vec<_>>()
        })
        .unwrap_or_default();

    Ok(models)
}

#[tauri::command]
fn get_metrics(state: State<'_, Arc<AppState>>) -> Result<GlideMetrics, String> {
    state.db.get_metrics()
}

#[tauri::command]
fn list_credentials(state: State<'_, Arc<AppState>>) -> Result<Vec<CredentialSummary>, String> {
    state.db.list_credentials()
}

#[tauri::command]
fn save_credential(
    state: State<'_, Arc<AppState>>,
    input: SaveCredentialInput,
) -> Result<CredentialSummary, String> {
    state.db.save_credential(input)
}

#[tauri::command]
fn import_credentials_csv(
    state: State<'_, Arc<AppState>>,
    csv_content: String,
) -> Result<usize, String> {
    state.db.import_credentials_csv(&csv_content)
}

async fn fetch_imap_otp_from_db(db: &Database, domain: Option<&str>) -> Result<Option<String>, String> {
    let cfg = db.get_trigger_settings()?;
    if !cfg.imap_enabled {
        return Ok(None);
    }
    let pass = db.resolve_encrypted_setting("imap_password_dpapi").ok().flatten();
    if let (Some(user), Some(pwd)) = (cfg.imap_username, pass) {
        totp::fetch_recent_email_otp(&cfg.imap_host, cfg.imap_port, &user, pwd.as_str(), domain).await
    } else {
        Ok(None)
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct RotateCredentialOutput {
    summary: CredentialSummary,
    generated_password: String,
    email_otp_code: Option<String>,
}

#[tauri::command]
async fn rotate_credential(
    state: State<'_, Arc<AppState>>,
    id: String,
    fetch_email_otp: Option<bool>,
) -> Result<RotateCredentialOutput, String> {
    let (summary, new_plain) = state.db.rotate_credential(&id)?;
    let email_otp_code = if fetch_email_otp.unwrap_or(false) {
        fetch_imap_otp_from_db(&state.db, Some(&summary.domain))
            .await
            .ok()
            .flatten()
    } else {
        None
    };

    Ok(RotateCredentialOutput {
        summary,
        generated_password: new_plain.to_string(),
        email_otp_code,
    })
}

#[tauri::command]
fn delete_credential(state: State<'_, Arc<AppState>>, id: String) -> Result<(), String> {
    state.db.delete_credential(&id)
}

#[tauri::command]
fn list_byok_keys(state: State<'_, Arc<AppState>>) -> Result<Vec<ByokKeySummary>, String> {
    state.db.list_byok_keys()
}

#[tauri::command]
fn save_byok_key(
    state: State<'_, Arc<AppState>>,
    input: SaveByokKeyInput,
) -> Result<ByokKeySummary, String> {
    state.db.save_byok_key(input)
}

#[tauri::command]
fn delete_byok_key(state: State<'_, Arc<AppState>>, provider: String) -> Result<(), String> {
    state.db.delete_byok_key(&provider)
}

#[tauri::command]
fn list_audit_logs(
    state: State<'_, Arc<AppState>>,
    limit: Option<i64>,
) -> Result<Vec<AuditLog>, String> {
    state.db.list_audit_logs(limit.unwrap_or(100))
}

#[tauri::command]
fn get_trigger_settings(state: State<'_, Arc<AppState>>) -> Result<TriggerSettings, String> {
    state.db.get_trigger_settings()
}

#[tauri::command]
fn save_trigger_settings(
    state: State<'_, Arc<AppState>>,
    input: TriggerSettings,
) -> Result<TriggerSettings, String> {
    state.db.save_trigger_settings(input)
}

#[tauri::command]
fn export_sync_bundle(
    state: State<'_, Arc<AppState>>,
    passphrase: String,
    target_path: Option<String>,
) -> Result<String, String> {
    sync::export_e2ee_bundle(&state.db, &passphrase, target_path.as_deref())
}

#[tauri::command]
async fn check_for_updates(state: State<'_, Arc<AppState>>) -> Result<UpdateCheckResult, String> {
    let settings = state.db.get_app_settings()?;
    telemetry::check_for_updates(&state.http, &settings.update_feed_url).await
}

#[tauri::command]
async fn send_telemetry_ping(
    state: State<'_, Arc<AppState>>,
    timezone: String,
    os_locale: String,
) -> Result<bool, String> {
    telemetry::send_anonymous_ping(&state.http, &state.db, &timezone, &os_locale).await
}

#[tauri::command]
async fn submit_feedback(
    state: State<'_, Arc<AppState>>,
    category: String,
    message: String,
    timezone: String,
    os_locale: String,
) -> Result<String, String> {
    telemetry::submit_feedback(
        &state.http,
        &state.db,
        &category,
        &message,
        &timezone,
        &os_locale,
    )
    .await
}

#[tauri::command]
fn get_app_settings(state: State<'_, Arc<AppState>>) -> Result<AppSettings, String> {
    state.db.get_app_settings()
}

#[tauri::command]
fn save_app_settings(
    state: State<'_, Arc<AppState>>,
    input: AppSettings,
) -> Result<AppSettings, String> {
    state.db.save_app_settings(input)
}

#[tauri::command]
fn detect_local_browsers() -> Result<Vec<DetectedBrowser>, String> {
    Ok(importer::detect_local_browsers())
}

#[tauri::command]
fn import_browser_bookmarks(
    state: State<'_, Arc<AppState>>,
    browser_id: String,
) -> Result<BrowserImportResult, String> {
    importer::import_browser_bookmarks(&state.db, &browser_id)
}

#[tauri::command]
fn detect_local_agents() -> Result<Vec<DetectedAgent>, String> {
    Ok(importer::detect_local_agents())
}

#[tauri::command]
fn install_agent_integration(
    state: State<'_, Arc<AppState>>,
    agent_id: String,
) -> Result<DetectedAgent, String> {
    importer::install_agent_integration(&state.db, &agent_id)
}

#[tauri::command]
fn generate_vault_recovery_key(
    state: State<'_, Arc<AppState>>,
) -> Result<RecoveryKeyBundle, String> {
    importer::generate_vault_recovery_key(&state.db)
}

#[tauri::command]
fn export_credentials_json(state: State<'_, Arc<AppState>>) -> Result<String, String> {
    let creds = state.db.export_credentials_for_sync()?;
    let json = serde_json::to_string_pretty(&creds)
        .map_err(|e| format!("Failed serializing exported credentials: {e}"))?;
    let _ = state.db.append_audit(
        "ui",
        "vault_export_json",
        "credentials",
        Some("User exported credentials JSON"),
    );
    Ok(json)
}

#[tauri::command]
fn clear_vault_data(state: State<'_, Arc<AppState>>) -> Result<(), String> {
    state.db.clear_vault_data()
}

#[tauri::command]
fn list_projects(state: State<'_, Arc<AppState>>) -> Result<Vec<Project>, String> {
    state.db.list_projects()
}

#[tauri::command]
fn upsert_project(
    state: State<'_, Arc<AppState>>,
    input: UpsertProjectInput,
) -> Result<Project, String> {
    state.db.upsert_project(input)
}

#[tauri::command]
fn delete_project(state: State<'_, Arc<AppState>>, id: String) -> Result<(), String> {
    state.db.delete_project(&id)
}

#[tauri::command]
fn list_bookmarks(state: State<'_, Arc<AppState>>) -> Result<Vec<BookmarkEntry>, String> {
    state.db.list_bookmarks()
}

#[tauri::command]
fn save_bookmark(
    state: State<'_, Arc<AppState>>,
    title: String,
    url: String,
) -> Result<BookmarkEntry, String> {
    state.db.save_bookmark(&title, &url, "manual")
}

#[tauri::command]
fn list_history(
    state: State<'_, Arc<AppState>>,
    query: Option<String>,
    limit: Option<i64>,
) -> Result<Vec<HistoryEntry>, String> {
    state.db.list_history(query.as_deref(), limit.unwrap_or(50))
}

#[tauri::command]
fn clear_browsing_history(state: State<'_, Arc<AppState>>) -> Result<(), String> {
    state.db.clear_browsing_history()
}

#[tauri::command]
fn list_tasks(state: State<'_, Arc<AppState>>) -> Result<Vec<TaskRecord>, String> {
    state.db.list_tasks()
}

#[tauri::command]
fn upsert_task(state: State<'_, Arc<AppState>>, input: TaskRecord) -> Result<TaskRecord, String> {
    state.db.upsert_task(input)
}

#[tauri::command]
fn delete_task(state: State<'_, Arc<AppState>>, id: String) -> Result<(), String> {
    state.db.delete_task(&id)
}

#[tauri::command]
async fn cancel_task(
    state: State<'_, Arc<AppState>>,
    run_id: Option<String>,
) -> Result<Value, String> {
    let params = json!({ "runId": run_id });
    let std_res = state
        .sidecar
        .call_if_running("task/cancel", params.clone())
        .await
        .ok()
        .flatten();
    let hidden_res = state
        .hidden_sidecar
        .call_if_running("task/cancel", params)
        .await
        .ok()
        .flatten();
    Ok(json!({
        "standard": std_res,
        "hidden": hidden_res,
    }))
}

#[tauri::command]
async fn upsert_child_webview(
    state: State<'_, Arc<AppState>>,
    app_handle: AppHandle,
    label: String,
    url: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<String, String> {
    let _guard = state.webview_lock.lock().await;
    let w = width.max(1.0);
    let h = height.max(1.0);
    let pos = tauri::LogicalPosition::new(x, y);
    let size = tauri::LogicalSize::new(w, h);
    let parsed = url
        .parse()
        .map_err(|e| format!("Invalid URL '{url}': {e}"))?;

    if let Some(existing) = app_handle.get_webview(&label) {
        let _ = existing.set_bounds(tauri::Rect {
            position: tauri::Position::Logical(pos),
            size: tauri::Size::Logical(size),
        });
        let current = existing.url().ok().map(|u| u.to_string()).unwrap_or_default();
        if current != url {
            let _ = existing.navigate(parsed);
        }
        let _ = existing.show();
        return Ok(label);
    }

    let webview_window = app_handle
        .get_webview_window("main")
        .ok_or_else(|| "Main window not available".to_string())?;
    let window = webview_window.as_ref().window();
    let builder = tauri::webview::WebviewBuilder::new(&label, tauri::WebviewUrl::External(parsed));
    match window.add_child(builder, pos, size) {
        Ok(_) => Ok(label),
        Err(e) => {
            let msg = e.to_string();
            if msg.to_lowercase().contains("already exists") {
                if let Some(existing) = app_handle.get_webview(&label) {
                    let _ = existing.set_bounds(tauri::Rect {
                        position: tauri::Position::Logical(pos),
                        size: tauri::Size::Logical(size),
                    });
                    if let Ok(u) = url.parse() {
                        let current = existing.url().ok().map(|c| c.to_string()).unwrap_or_default();
                        if current != url {
                            let _ = existing.navigate(u);
                        }
                    }
                    let _ = existing.show();
                    return Ok(label);
                }
            }
            Err(format!("Failed creating embedded child webview '{label}': {msg}"))
        }
    }
}

#[tauri::command]
async fn hide_child_webview(
    state: State<'_, Arc<AppState>>,
    app_handle: AppHandle,
    label: String,
) -> Result<(), String> {
    let _guard = state.webview_lock.lock().await;
    if let Some(wv) = app_handle.get_webview(&label) {
        let _ = wv.hide();
    }
    Ok(())
}

#[tauri::command]
async fn close_child_webview(
    state: State<'_, Arc<AppState>>,
    app_handle: AppHandle,
    label: String,
) -> Result<(), String> {
    let _guard = state.webview_lock.lock().await;
    if let Some(wv) = app_handle.get_webview(&label) {
        wv.close()
            .map_err(|e| format!("Failed closing child webview '{label}': {e}"))?;
    }
    Ok(())
}

#[tauri::command]
async fn create_webview_window(
    app_handle: AppHandle,
    label: String,
    url: String,
    title: Option<String>,
) -> Result<String, String> {
    let webview = tauri::WebviewWindowBuilder::new(&app_handle, &label, tauri::WebviewUrl::External(url.parse().map_err(|e| format!("Invalid URL: {e}"))?))
        .title(title.unwrap_or_else(|| label.clone()))
        .inner_size(1280.0, 720.0)
        .resizable(true)
        .build()
        .map_err(|e| format!("Failed creating webview window: {e}"))?;

    let _ = webview.set_focus();
    Ok(label)
}

#[tauri::command]
async fn focus_webview_window(app_handle: AppHandle, label: String) -> Result<(), String> {
    let webview = app_handle
        .get_webview_window(&label)
        .ok_or_else(|| format!("Webview window '{label}' not found"))?;
    let _ = webview.set_focus();
    Ok(())
}

#[tauri::command]
async fn close_webview_window(app_handle: AppHandle, label: String) -> Result<(), String> {
    let webview = app_handle
        .get_webview_window(&label)
        .ok_or_else(|| format!("Webview window '{label}' not found"))?;
    webview.close().map_err(|e| format!("Failed closing webview window: {e}"))
}

#[tauri::command]
async fn open_url_in_browser(
    state: State<'_, Arc<AppState>>,
    profile_id: String,
    url: String,
    incognito: Option<bool>,
) -> Result<(), String> {
    let profile = state
        .db
        .get_profile(&profile_id)?
        .ok_or_else(|| format!("Profile '{profile_id}' not found"))?;
    let executable_path = state.resolve_executable_path().await?;
    let profile_dir = state.db.profile_dir(&profile.id);
    let app_cfg = state.db.get_app_settings().ok();
    let is_incognito = incognito.unwrap_or(false);

    if !is_incognito {
        let _ = state.db.record_history(&url, &url);
    }

    state
        .sidecar
        .call(
            "browser/openUrl",
            json!({
                "executablePath": executable_path,
                "url": url,
                "incognito": is_incognito,
                "adBlock": app_cfg.as_ref().map(|c| c.adblock_enabled).unwrap_or(true),
                "profile": {
                    "id": profile.id,
                    "userDataDir": profile_dir.to_string_lossy().to_string(),
                    "proxyUrl": profile.proxy_url,
                    "userAgent": profile.user_agent,
                },
            }),
        )
        .await?;

    if !is_incognito {
        let _ = state.db.touch_profile_used(&profile.id);
    }
    Ok(())
}

#[tauri::command]
fn import_sync_bundle(
    state: State<'_, Arc<AppState>>,
    bundle_json: String,
    passphrase: String,
) -> Result<SyncImportSummary, String> {
    sync::import_e2ee_bundle(&state.db, &bundle_json, &passphrase)
}

#[tauri::command]
fn list_handoffs(state: State<'_, Arc<AppState>>) -> Result<Vec<HandoffRecord>, String> {
    state.db.list_handoffs()
}

#[tauri::command]
async fn resume_handoff(
    state: State<'_, Arc<AppState>>,
    handoff_id: String,
) -> Result<HandoffRecord, String> {
    let ctx = handoff::prepare_local_resume(&state.db, &handoff_id)?;
    let profile = state
        .db
        .get_profile(&ctx.handoff.profile_id)?
        .ok_or_else(|| format!("Profile '{}' not found", ctx.handoff.profile_id))?;
    let executable_path = state.resolve_executable_path().await?;
    let profile_dir = state.db.profile_dir(&profile.id);

    state
        .sidecar
        .call(
            "profile/manualLogin",
            json!({
                "executablePath": executable_path,
                "profile": {
                    "id": profile.id,
                    "userDataDir": profile_dir.to_string_lossy().to_string(),
                    "proxyUrl": profile.proxy_url,
                    "userAgent": profile.user_agent,
                },
                "startUrl": ctx.handoff.current_url,
                "storageStatePath": ctx.storage_state_path,
            }),
        )
        .await?;

    Ok(ctx.handoff)
}

#[tauri::command]
fn dismiss_handoff(state: State<'_, Arc<AppState>>, handoff_id: String) -> Result<(), String> {
    state.db.update_handoff_status(&handoff_id, "dismissed")
}

// ---------------- Event-Driven Heartbeat Scheduler ----------------

fn normalize_cron_expr(expr: &str) -> String {
    let parts: Vec<&str> = expr.split_whitespace().collect();
    if parts.len() == 5 {
        format!("0 {}", parts.join(" "))
    } else {
        expr.trim().to_string()
    }
}

fn spawn_event_heartbeat(state: Arc<AppState>) {
    tokio::spawn(async move {
        let mut last_fired: HashMap<String, i64> = HashMap::new();

        loop {
            let now = Utc::now();
            let current_minute = now.timestamp() / 60;
            let mut next_wake = now + chrono::Duration::hours(24);

            if let Ok(workflows) = state.db.list_workflows() {
                for wf in workflows {
                    if !wf.enabled {
                        continue;
                    }
                    let Some(expr) = wf.cron_schedule.as_deref().filter(|s| !s.trim().is_empty())
                    else {
                        continue;
                    };
                    let Ok(schedule) = Schedule::from_str(&normalize_cron_expr(expr)) else {
                        continue;
                    };

                    let check_from = now - chrono::Duration::seconds(60);
                    let due = schedule
                        .after(&check_from)
                        .next()
                        .map(|dt| dt <= now)
                        .unwrap_or(false);

                    if due && last_fired.get(&wf.id).copied() != Some(current_minute) {
                        last_fired.insert(wf.id.clone(), current_minute);
                        let st = Arc::clone(&state);
                        let wf_id = wf.id.clone();
                        tokio::spawn(async move {
                            let _ = st.db.append_audit(
                                "heartbeat_scheduler",
                                "cron_trigger",
                                &wf_id,
                                None,
                            );
                            if let Err(e) = st.execute_replay(&wf_id, "auto").await {
                                st.emit_rust_log(
                                    &wf_id,
                                    "error",
                                    &format!("Heartbeat replay error: {e}"),
                                );
                            }
                        });
                    }

                    if let Some(upcoming) = schedule.upcoming(Utc).next() {
                        if upcoming < next_wake {
                            next_wake = upcoming;
                        }
                    }
                }
            }

            let wait_ms = (next_wake - Utc::now())
                .num_milliseconds()
                .clamp(500, 3_600_000) as u64;

            tokio::select! {
                _ = tokio::time::sleep(std::time::Duration::from_millis(wait_ms)) => {}
                _ = state.heartbeat_notify.notified() => {}
            }
        }
    });
}

fn main() {
    if std::env::args().any(|a| a == "--software-gl")
        || std::env::var("GLIDE_SOFTWARE_GL").as_deref() == Ok("1")
    {
        std::env::set_var("WEBKIT_DISABLE_DMABUF_RENDERER", "1");
        std::env::set_var("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--disable-gpu");
    }

    let database = Arc::new(Database::open().expect("Failed initializing Glide SQLite database"));
    let _ = memory::ensure_global_memory(&database);

    let http = reqwest::Client::builder()
        .user_agent("Glide-Browser/0.2.0")
        .build()
        .expect("Failed building reqwest client");

    if let Some(cli_cmd) = cli::parse_cli_args() {
        let code = cli::run_cli(cli_cmd, database, http);
        std::process::exit(code);
    }

    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .setup(move |app| {
            let app_handle = app.handle().clone();
            let state = Arc::new(AppState {
                db: Arc::clone(&database),
                app_handle: Some(app_handle.clone()),
                http: http.clone(),
                sidecar: Arc::new(SidecarBridge::new()),
                hidden_sidecar: Arc::new(SidecarBridge::new_hidden()),
                quitting: AtomicBool::new(false),
                heartbeat_notify: Arc::new(Notify::new()),
                pending_approvals: StdMutex::new(HashMap::new()),
                webview_lock: tokio::sync::Mutex::new(()),
            });
            state.sidecar.attach_host(&state);
            state.hidden_sidecar.attach_host(&state);

            app.manage(Arc::clone(&state));

            let st_engine = Arc::clone(&state);
            tauri::async_runtime::spawn(async move {
                let _ = engine_manager::ensure_engine(
                    st_engine.app_handle.as_ref(),
                    &st_engine.http,
                )
                .await;
            });

            let st_updates = Arc::clone(&state);
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(std::time::Duration::from_secs(3)).await;
                if let Ok(settings) = st_updates.db.get_app_settings() {
                    if let Ok(res) = telemetry::check_for_updates(&st_updates.http, &settings.update_feed_url).await {
                        if res.update_available {
                            st_updates.emit_event("glide://update-available", res);
                        }
                    }
                    if settings.telemetry_enabled {
                        let _ = telemetry::send_anonymous_ping(&st_updates.http, &st_updates.db, "UTC", "en-US").await;
                    }
                }
            });

            tauri::async_runtime::spawn({
                let st_mcp = Arc::clone(&state);
                let st_tg = Arc::clone(&state);
                let st_hb = Arc::clone(&state);
                let http_tg = http.clone();
                async move {
                    mcp_server::spawn_mcp_server(st_mcp);
                    mcp_server::spawn_telegram_poller(st_tg, http_tg.clone());
                    channels::spawn_slack_socket_bot(Arc::clone(&st_hb), http_tg.clone());
                    channels::spawn_discord_gateway_bot(Arc::clone(&st_hb), http_tg);
                    spawn_event_heartbeat(st_hb);
                }
            });

            let show_item =
                MenuItem::with_id(app, "show", "Open Glide Console", true, None::<&str>)?;
            let hide_item =
                MenuItem::with_id(app, "hide", "Minimize to Tray", true, None::<&str>)?;
            let quit_item = MenuItem::with_id(app, "quit", "Quit Glide", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_item, &hide_item, &quit_item])?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("Glide — Running in Background")
                .on_menu_event(|app_h, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(win) = app_h.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                    "hide" => {
                        if let Some(win) = app_h.get_webview_window("main") {
                            let _ = win.hide();
                        }
                    }
                    "quit" => {
                        if let Some(st) = app_h.try_state::<Arc<AppState>>() {
                            st.quitting.store(true, Ordering::SeqCst);
                        }
                        app_h.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app_h = tray.app_handle();
                        if let Some(win) = app_h.get_webview_window("main") {
                            let _ = win.show();
                            let _ = win.set_focus();
                        }
                    }
                });

            if let Some(icon) = app.default_window_icon().cloned() {
                tray_builder = tray_builder.icon(icon);
            }
            let _tray = tray_builder.build(app)?;

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let is_quitting = window
                    .app_handle()
                    .try_state::<Arc<AppState>>()
                    .map(|s| s.quitting.load(Ordering::SeqCst))
                    .unwrap_or(false);

                if !is_quitting {
                    api.prevent_close();
                    let _ = window.hide();
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_engine_status,
            ensure_engine,
            list_profiles,
            upsert_profile,
            delete_profile,
            launch_manual_login,
            list_workflows,
            upsert_workflow,
            delete_workflow,
            replay_workflow,
            run_task,
            resolve_hitl_approval,
            list_memories,
            search_memories,
            read_memory,
            write_memory,
            delete_memory,
            list_ollama_models,
            list_openai_compatible_models,
            get_metrics,
            list_credentials,
            save_credential,
            rotate_credential,
            import_credentials_csv,
            delete_credential,
            list_byok_keys,
            save_byok_key,
            delete_byok_key,
            list_audit_logs,
            get_trigger_settings,
            save_trigger_settings,
            export_sync_bundle,
            import_sync_bundle,
            list_handoffs,
            resume_handoff,
            dismiss_handoff,
            get_app_settings,
            save_app_settings,
            check_for_updates,
            send_telemetry_ping,
            submit_feedback,
            detect_local_browsers,
            import_browser_bookmarks,
            detect_local_agents,
            install_agent_integration,
            generate_vault_recovery_key,
            export_credentials_json,
            clear_vault_data,
            list_projects,
            upsert_project,
            delete_project,
            list_bookmarks,
            save_bookmark,
            list_history,
            clear_browsing_history,
            list_tasks,
            upsert_task,
            delete_task,
            cancel_task,
            upsert_child_webview,
            hide_child_webview,
            close_child_webview,
            create_webview_window,
            focus_webview_window,
            close_webview_window,
            open_url_in_browser,
        ])
        .run(tauri::generate_context!())
        .expect("error while running Glide Tauri application");
}
