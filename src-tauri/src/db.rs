use crate::vault;
use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::Mutex;
use uuid::Uuid;
use zeroize::Zeroizing;

fn default_safety_mode() -> String {
    "autonomous".to_string()
}

fn normalize_safety_mode(raw: &str) -> &'static str {
    if raw.trim().eq_ignore_ascii_case("guard") {
        "guard"
    } else {
        "autonomous"
    }
}

fn default_graphics_mode() -> String {
    "auto".to_string()
}

fn normalize_graphics_mode(raw: &str) -> &'static str {
    match raw.trim().to_lowercase().as_str() {
        "hardware" => "hardware",
        "swiftshader" => "swiftshader",
        "software" => "software",
        _ => "auto",
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Profile {
    pub id: String,
    pub name: String,
    pub proxy_url: Option<String>,
    pub headless: bool,
    pub user_agent: Option<String>,
    pub safety_mode: String,
    #[serde(default = "default_graphics_mode")]
    pub graphics_mode: String,
    #[serde(default)]
    pub hidden_desktop: bool,
    pub last_used_at: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertProfileInput {
    pub id: Option<String>,
    pub name: String,
    pub proxy_url: Option<String>,
    pub headless: bool,
    pub user_agent: Option<String>,
    #[serde(default = "default_safety_mode")]
    pub safety_mode: String,
    #[serde(default = "default_graphics_mode")]
    pub graphics_mode: String,
    #[serde(default)]
    pub hidden_desktop: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Workflow {
    pub id: String,
    pub name: String,
    pub prompt: String,
    pub profile_id: String,
    pub start_url: String,
    pub cached_js_script: Option<String>,
    pub captured_api_json: Option<String>,
    pub cron_schedule: Option<String>,
    pub enabled: bool,
    pub safety_mode: String,
    #[serde(default)]
    pub api_promoted: bool,
    #[serde(default)]
    pub last_duration_ms: Option<i64>,
    pub tokens_saved: i64,
    pub last_run_at: Option<String>,
    pub last_status: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertWorkflowInput {
    pub id: Option<String>,
    pub name: String,
    pub prompt: String,
    pub profile_id: String,
    pub start_url: String,
    pub cached_js_script: Option<String>,
    pub captured_api_json: Option<String>,
    pub cron_schedule: Option<String>,
    pub enabled: bool,
    #[serde(default = "default_safety_mode")]
    pub safety_mode: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct MemoryEntry {
    pub scope: String,
    pub title: String,
    pub file_path: String,
    pub content_preview: String,
    pub updated_at: String,
}

fn default_access_policy() -> String {
    "allow".to_string()
}

fn normalize_access_policy(raw: &str) -> &'static str {
    match raw.trim().to_lowercase().as_str() {
        "ask_first" => "ask_first",
        "blocked" => "blocked",
        _ => "allow",
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CredentialSummary {
    pub id: String,
    pub domain: String,
    pub username: String,
    pub label: Option<String>,
    pub access_policy: String,
    pub has_totp: bool,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveCredentialInput {
    pub id: Option<String>,
    pub domain: String,
    pub username: String,
    pub password: String,
    pub label: Option<String>,
    #[serde(default = "default_access_policy")]
    pub access_policy: String,
    #[serde(default)]
    pub totp_secret: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ByokKeySummary {
    pub provider: String,
    pub endpoint: String,
    pub default_model: String,
    pub masked_hint: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveByokKeyInput {
    pub provider: String,
    pub api_key: String,
    pub endpoint: Option<String>,
    pub default_model: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AuditLog {
    pub id: i64,
    pub actor: String,
    pub action: String,
    pub target: String,
    pub details: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TriggerSettings {
    pub mcp_host: String,
    pub mcp_port: u16,
    pub mcp_enabled: bool,
    pub telegram_enabled: bool,
    pub telegram_allowed_chat_id: Option<String>,
    pub has_telegram_token: bool,
    #[serde(default)]
    pub telegram_bot_token: Option<String>,
    #[serde(default)]
    pub slack_enabled: bool,
    #[serde(default)]
    pub has_slack_tokens: bool,
    #[serde(default)]
    pub slack_app_token: Option<String>,
    #[serde(default)]
    pub slack_bot_token: Option<String>,
    #[serde(default)]
    pub discord_enabled: bool,
    #[serde(default)]
    pub has_discord_token: bool,
    #[serde(default)]
    pub discord_allowed_channel_id: Option<String>,
    #[serde(default)]
    pub discord_bot_token: Option<String>,
    #[serde(default)]
    pub imap_enabled: bool,
    #[serde(default)]
    pub imap_host: String,
    #[serde(default)]
    pub imap_port: u16,
    #[serde(default)]
    pub imap_username: Option<String>,
    #[serde(default)]
    pub has_imap_password: bool,
    #[serde(default)]
    pub imap_password: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HandoffRecord {
    pub id: String,
    pub run_id: String,
    pub profile_id: String,
    pub start_url: String,
    pub current_url: String,
    pub prompt: String,
    pub reason: String,
    pub state_json: String,
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    pub onboarding_completed: bool,
    pub user_display_name: Option<String>,
    pub default_search_engine: String,
    pub new_tab_default_mode: String,
    pub adblock_enabled: bool,
    pub completion_sound: bool,
    pub auto_cleanup_tabs_min: i64,
    pub autofill_enabled: bool,
    pub auto_submit_after_autofill: bool,
    pub turn_off_autofill_incognito: bool,
    pub excluded_domains: Vec<String>,
    pub skills_json: String,
    pub mcp_connectors_json: String,
    pub sandbox_allowed_dirs: Vec<String>,
    pub default_model_tier: String,
    pub light_provider: Option<String>,
    pub light_model: Option<String>,
    pub lasso_presets_json: String,
    pub has_recovery_key: bool,
    #[serde(default)]
    pub install_id: String,
    #[serde(default)]
    pub telemetry_enabled: bool,
    #[serde(default)]
    pub telemetry_endpoint: String,
    #[serde(default)]
    pub update_feed_url: String,
    #[serde(default)]
    pub user_region: Option<String>,
    #[serde(default)]
    pub user_role_segment: Option<String>,
    #[serde(default)]
    pub team_size_bucket: Option<String>,
    #[serde(default)]
    pub primary_use_case: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub folder_path: Option<String>,
    pub start_url: Option<String>,
    pub notes: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpsertProjectInput {
    pub id: Option<String>,
    pub name: String,
    pub folder_path: Option<String>,
    pub start_url: Option<String>,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BookmarkEntry {
    pub id: String,
    pub title: String,
    pub url: String,
    pub source: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HistoryEntry {
    pub id: i64,
    pub title: String,
    pub url: String,
    pub visited_at: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GlideMetrics {
    pub total_tokens_saved: i64,
    pub total_zero_token_runs: i64,
    pub total_workflows: i64,
    pub total_profiles: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskRecord {
    pub id: String,
    pub title: String,
    pub prompt: String,
    pub status: String,
    #[serde(default)]
    pub pinned: bool,
    #[serde(default)]
    pub unread: bool,
    #[serde(default)]
    pub archived: bool,
    #[serde(default)]
    pub project_id: Option<String>,
    #[serde(default)]
    pub folder_path: Option<String>,
    #[serde(default)]
    pub permission_mode: Option<String>,
    #[serde(default)]
    pub effort_mode: Option<String>,
    #[serde(default)]
    pub incognito: bool,
    pub updated_at: String,
    #[serde(default)]
    pub messages: Vec<serde_json::Value>,
}

pub struct Database {
    conn: Mutex<Connection>,
    data_dir: PathBuf,
}

pub fn glide_data_dir() -> PathBuf {
    let base = std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .or_else(dirs_next::data_local_dir)
        .unwrap_or_else(|| PathBuf::from("."));
    base.join("Glide")
}

fn now_iso() -> String {
    Utc::now().to_rfc3339()
}

fn default_provider_endpoint(provider: &str) -> (&'static str, &'static str) {
    match provider {
        "openai" => ("https://api.openai.com/v1", "gpt-4o-mini"),
        "gemini" => (
            "https://generativelanguage.googleapis.com/v1beta/openai",
            "gemini-2.5-flash",
        ),
        "anthropic" => ("https://api.anthropic.com/v1", "claude-3-5-sonnet-latest"),
        "openrouter" => ("https://openrouter.ai/api/v1", "anthropic/claude-3.5-sonnet"),
        "deepseek" => ("https://api.deepseek.com/v1", "deepseek-chat"),
        "lmstudio" => ("http://localhost:1234/v1", "local-model"),
        "ollama" => ("http://localhost:11434/v1", "qwen2.5:7b"),
        "groq" => ("https://api.groq.com/openai/v1", "llama-3.1-8b-instant"),
        "cohere" => ("https://api.cohere.ai/v1", "command-r-plus"),
        "mistral" => ("https://api.mistral.ai/v1", "mistral-small-latest"),
        "perplexity" => ("https://api.perplexity.ai", "llama-3.1-sonar-small-128k-online"),
        "xai" => ("https://api.x.ai/v1", "grok-beta"),
        "together" => ("https://api.together.xyz/v1", "meta-llama/Llama-3-8b-chat-hf"),
        _ => ("https://api.openai.com/v1", "gpt-4o-mini"),
    }
}

impl Database {
    pub fn open() -> Result<Self, String> {
        let data_dir = glide_data_dir();
        std::fs::create_dir_all(data_dir.join("profiles"))
            .map_err(|e| format!("Failed creating Glide profiles dir: {e}"))?;
        std::fs::create_dir_all(data_dir.join("engine"))
            .map_err(|e| format!("Failed creating Glide engine dir: {e}"))?;

        let db_path = data_dir.join("glide.db");
        let conn = Connection::open(&db_path)
            .map_err(|e| format!("Failed opening SQLite db at {}: {e}", db_path.display()))?;

        conn.execute_batch(
            "
            PRAGMA journal_mode = WAL;
            PRAGMA foreign_keys = ON;
            PRAGMA busy_timeout = 5000;

            CREATE TABLE IF NOT EXISTS profiles (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                proxy_url TEXT,
                headless INTEGER NOT NULL DEFAULT 1,
                user_agent TEXT,
                safety_mode TEXT NOT NULL DEFAULT 'autonomous',
                graphics_mode TEXT NOT NULL DEFAULT 'auto',
                last_used_at TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS credentials (
                id TEXT PRIMARY KEY,
                domain TEXT NOT NULL,
                username TEXT NOT NULL,
                password_dpapi TEXT NOT NULL,
                label TEXT,
                access_policy TEXT NOT NULL DEFAULT 'allow',
                totp_secret_dpapi TEXT,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS byok_keys (
                provider TEXT PRIMARY KEY,
                api_key_dpapi TEXT NOT NULL,
                endpoint TEXT NOT NULL,
                default_model TEXT NOT NULL,
                masked_hint TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS workflows (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                prompt TEXT NOT NULL,
                profile_id TEXT NOT NULL,
                start_url TEXT NOT NULL,
                cached_js_script TEXT,
                captured_api_json TEXT,
                cron_schedule TEXT,
                enabled INTEGER NOT NULL DEFAULT 1,
                safety_mode TEXT NOT NULL DEFAULT 'autonomous',
                api_promoted INTEGER NOT NULL DEFAULT 0,
                last_duration_ms INTEGER,
                tokens_saved INTEGER NOT NULL DEFAULT 0,
                last_run_at TEXT,
                last_status TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS audit_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                actor TEXT NOT NULL,
                action TEXT NOT NULL,
                target TEXT NOT NULL,
                details TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS memories (
                scope TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                file_path TEXT NOT NULL,
                content_preview TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE VIRTUAL TABLE IF NOT EXISTS memories_fts USING fts5(
                scope UNINDEXED,
                title,
                content,
                tokenize='porter unicode61'
            );

            CREATE TABLE IF NOT EXISTS handoffs (
                id TEXT PRIMARY KEY,
                run_id TEXT NOT NULL,
                profile_id TEXT NOT NULL,
                start_url TEXT NOT NULL,
                current_url TEXT NOT NULL,
                prompt TEXT NOT NULL,
                reason TEXT NOT NULL,
                state_json TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                folder_path TEXT,
                start_url TEXT,
                notes TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS bookmarks (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT 'manual',
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS history_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                visited_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS tasks (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                prompt TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                pinned INTEGER NOT NULL DEFAULT 0,
                unread INTEGER NOT NULL DEFAULT 0,
                archived INTEGER NOT NULL DEFAULT 0,
                project_id TEXT,
                folder_path TEXT,
                permission_mode TEXT,
                effort_mode TEXT,
                incognito INTEGER NOT NULL DEFAULT 0,
                messages_json TEXT NOT NULL DEFAULT '[]',
                updated_at TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
            ",
        )
        .map_err(|e| format!("Failed initializing SQLite schema: {e}"))?;

        let _ = conn.execute(
            "ALTER TABLE profiles ADD COLUMN safety_mode TEXT NOT NULL DEFAULT 'autonomous'",
            [],
        );
        let _ = conn.execute(
            "ALTER TABLE workflows ADD COLUMN safety_mode TEXT NOT NULL DEFAULT 'autonomous'",
            [],
        );
        let _ = conn.execute(
            "ALTER TABLE credentials ADD COLUMN access_policy TEXT NOT NULL DEFAULT 'allow'",
            [],
        );
        let _ = conn.execute(
            "ALTER TABLE profiles ADD COLUMN graphics_mode TEXT NOT NULL DEFAULT 'auto'",
            [],
        );
        let _ = conn.execute(
            "ALTER TABLE profiles ADD COLUMN hidden_desktop INTEGER NOT NULL DEFAULT 0",
            [],
        );
        let _ = conn.execute(
            "ALTER TABLE workflows ADD COLUMN api_promoted INTEGER NOT NULL DEFAULT 0",
            [],
        );
        let _ = conn.execute(
            "ALTER TABLE workflows ADD COLUMN last_duration_ms INTEGER",
            [],
        );
        let _ = conn.execute(
            "ALTER TABLE credentials ADD COLUMN totp_secret_dpapi TEXT",
            [],
        );

        let db = Self {
            conn: Mutex::new(conn),
            data_dir,
        };
        db.seed_defaults()?;
        Ok(db)
    }

    pub fn data_dir(&self) -> &PathBuf {
        &self.data_dir
    }

    pub fn profile_dir(&self, profile_id: &str) -> PathBuf {
        self.data_dir.join("profiles").join(profile_id)
    }

    fn seed_defaults(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let count: i64 = conn
            .query_row("SELECT COUNT(*) FROM profiles", [], |r| r.get(0))
            .map_err(|e| format!("Failed checking profiles count: {e}"))?;

        if count == 0 {
            let now = now_iso();
            conn.execute(
                "INSERT INTO profiles (id, name, proxy_url, headless, user_agent, last_used_at, created_at)
                 VALUES (?1, ?2, NULL, 1, NULL, NULL, ?3)",
                params!["default", "Default Autonomous", now],
            )
            .map_err(|e| format!("Failed seeding default profile: {e}"))?;
        }

        let defaults = [
            ("mcp_host", "127.0.0.1"),
            ("mcp_port", "41920"),
            ("mcp_enabled", "true"),
            ("telegram_enabled", "false"),
            ("total_zero_token_runs", "0"),
        ];
        let now = now_iso();
        for (k, v) in defaults {
            conn.execute(
                "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3)",
                params![k, v, now],
            )
            .map_err(|e| format!("Failed seeding setting {k}: {e}"))?;
        }

        Ok(())
    }

    pub fn append_audit(
        &self,
        actor: &str,
        action: &str,
        target: &str,
        details: Option<&str>,
    ) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        Self::append_audit_conn(&conn, actor, action, target, details)
    }

    fn append_audit_conn(
        conn: &Connection,
        actor: &str,
        action: &str,
        target: &str,
        details: Option<&str>,
    ) -> Result<(), String> {
        conn.execute(
            "INSERT INTO audit_logs (actor, action, target, details, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![actor, action, target, details, now_iso()],
        )
        .map_err(|e| format!("Failed inserting audit log: {e}"))?;
        Ok(())
    }

    // ---------------- Profiles ----------------

    pub fn list_profiles(&self) -> Result<Vec<Profile>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, name, proxy_url, headless, user_agent, safety_mode, graphics_mode, hidden_desktop, last_used_at, created_at
                 FROM profiles ORDER BY created_at ASC",
            )
            .map_err(|e| format!("Failed preparing profile query: {e}"))?;

        let rows = stmt
            .query_map([], |row| {
                Ok(Profile {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    proxy_url: row.get(2)?,
                    headless: row.get::<_, i64>(3)? != 0,
                    user_agent: row.get(4)?,
                    safety_mode: row.get(5)?,
                    graphics_mode: row.get(6)?,
                    hidden_desktop: row.get::<_, i64>(7)? != 0,
                    last_used_at: row.get(8)?,
                    created_at: row.get(9)?,
                })
            })
            .map_err(|e| format!("Failed mapping profiles: {e}"))?;

        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Row decode error: {e}"))?);
        }
        Ok(out)
    }

    pub fn get_profile(&self, id: &str) -> Result<Option<Profile>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.query_row(
            "SELECT id, name, proxy_url, headless, user_agent, safety_mode, graphics_mode, hidden_desktop, last_used_at, created_at
             FROM profiles WHERE id = ?1",
            params![id],
            |row| {
                Ok(Profile {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    proxy_url: row.get(2)?,
                    headless: row.get::<_, i64>(3)? != 0,
                    user_agent: row.get(4)?,
                    safety_mode: row.get(5)?,
                    graphics_mode: row.get(6)?,
                    hidden_desktop: row.get::<_, i64>(7)? != 0,
                    last_used_at: row.get(8)?,
                    created_at: row.get(9)?,
                })
            },
        )
        .optional()
        .map_err(|e| format!("Failed fetching profile: {e}"))
    }

    pub fn upsert_profile(&self, input: UpsertProfileInput) -> Result<Profile, String> {
        let id = input
            .id
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| format!("prof_{}", Uuid::new_v4().simple()));
        let now = now_iso();
        let proxy = input.proxy_url.filter(|s| !s.trim().is_empty());
        let ua = input.user_agent.filter(|s| !s.trim().is_empty());
        let safety = normalize_safety_mode(&input.safety_mode);
        let graphics = normalize_graphics_mode(&input.graphics_mode);

        std::fs::create_dir_all(self.profile_dir(&id))
            .map_err(|e| format!("Failed creating profile directory: {e}"))?;

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO profiles (id, name, proxy_url, headless, user_agent, safety_mode, graphics_mode, hidden_desktop, last_used_at, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, NULL, ?9)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               proxy_url = excluded.proxy_url,
               headless = excluded.headless,
               user_agent = excluded.user_agent,
               safety_mode = excluded.safety_mode,
               graphics_mode = excluded.graphics_mode,
               hidden_desktop = excluded.hidden_desktop",
            params![id, input.name.trim(), proxy, i64::from(input.headless), ua, safety, graphics, i64::from(input.hidden_desktop), now],
        )
        .map_err(|e| format!("Failed upserting profile: {e}"))?;

        drop(conn);
        self.get_profile(&id)?
            .ok_or_else(|| "Profile vanished after upsert".to_string())
    }

    pub fn touch_profile_used(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "UPDATE profiles SET last_used_at = ?1 WHERE id = ?2",
            params![now_iso(), id],
        )
        .map_err(|e| format!("Failed updating profile last_used_at: {e}"))?;
        Ok(())
    }

    pub fn delete_profile(&self, id: &str) -> Result<(), String> {
        if id == "default" {
            return Err("Cannot delete the built-in default profile".to_string());
        }
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute("DELETE FROM profiles WHERE id = ?1", params![id])
            .map_err(|e| format!("Failed deleting profile: {e}"))?;
        Ok(())
    }

    // ---------------- Workflows / 0-Token Routines ----------------

    pub fn list_workflows(&self) -> Result<Vec<Workflow>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, name, prompt, profile_id, start_url, cached_js_script,
                        captured_api_json, cron_schedule, enabled, safety_mode,
                        api_promoted, last_duration_ms, tokens_saved,
                        last_run_at, last_status, created_at
                 FROM workflows ORDER BY created_at DESC",
            )
            .map_err(|e| format!("Failed preparing workflow query: {e}"))?;

        let rows = stmt
            .query_map([], |row| {
                Ok(Workflow {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    prompt: row.get(2)?,
                    profile_id: row.get(3)?,
                    start_url: row.get(4)?,
                    cached_js_script: row.get(5)?,
                    captured_api_json: row.get(6)?,
                    cron_schedule: row.get(7)?,
                    enabled: row.get::<_, i64>(8)? != 0,
                    safety_mode: row.get(9)?,
                    api_promoted: row.get::<_, i64>(10)? != 0,
                    last_duration_ms: row.get(11)?,
                    tokens_saved: row.get(12)?,
                    last_run_at: row.get(13)?,
                    last_status: row.get(14)?,
                    created_at: row.get(15)?,
                })
            })
            .map_err(|e| format!("Failed mapping workflows: {e}"))?;

        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Workflow row decode error: {e}"))?);
        }
        Ok(out)
    }

    pub fn get_workflow(&self, id: &str) -> Result<Option<Workflow>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.query_row(
            "SELECT id, name, prompt, profile_id, start_url, cached_js_script,
                    captured_api_json, cron_schedule, enabled, safety_mode,
                    api_promoted, last_duration_ms, tokens_saved,
                    last_run_at, last_status, created_at
             FROM workflows WHERE id = ?1",
            params![id],
            |row| {
                Ok(Workflow {
                    id: row.get(0)?,
                    name: row.get(1)?,
                    prompt: row.get(2)?,
                    profile_id: row.get(3)?,
                    start_url: row.get(4)?,
                    cached_js_script: row.get(5)?,
                    captured_api_json: row.get(6)?,
                    cron_schedule: row.get(7)?,
                    enabled: row.get::<_, i64>(8)? != 0,
                    safety_mode: row.get(9)?,
                    api_promoted: row.get::<_, i64>(10)? != 0,
                    last_duration_ms: row.get(11)?,
                    tokens_saved: row.get(12)?,
                    last_run_at: row.get(13)?,
                    last_status: row.get(14)?,
                    created_at: row.get(15)?,
                })
            },
        )
        .optional()
        .map_err(|e| format!("Failed fetching workflow: {e}"))
    }

    pub fn upsert_workflow(&self, input: UpsertWorkflowInput) -> Result<Workflow, String> {
        let id = input
            .id
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| format!("wf_{}", Uuid::new_v4().simple()));
        let now = now_iso();
        let cached_js = input.cached_js_script.filter(|s| !s.trim().is_empty());
        let captured_api = input.captured_api_json.filter(|s| !s.trim().is_empty());
        let cron_sched = input.cron_schedule.filter(|s| !s.trim().is_empty());
        let safety = normalize_safety_mode(&input.safety_mode);

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO workflows (
                id, name, prompt, profile_id, start_url, cached_js_script,
                captured_api_json, cron_schedule, enabled, safety_mode, tokens_saved,
                last_run_at, last_status, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, 0, NULL, NULL, ?11)
             ON CONFLICT(id) DO UPDATE SET
                name = excluded.name,
                prompt = excluded.prompt,
                profile_id = excluded.profile_id,
                start_url = excluded.start_url,
                cached_js_script = excluded.cached_js_script,
                captured_api_json = excluded.captured_api_json,
                cron_schedule = excluded.cron_schedule,
                enabled = excluded.enabled,
                safety_mode = excluded.safety_mode",
            params![
                id,
                input.name.trim(),
                input.prompt.trim(),
                input.profile_id,
                input.start_url.trim(),
                cached_js,
                captured_api,
                cron_sched,
                i64::from(input.enabled),
                safety,
                now
            ],
        )
        .map_err(|e| format!("Failed upserting workflow: {e}"))?;

        drop(conn);
        self.get_workflow(&id)?
            .ok_or_else(|| "Workflow vanished after upsert".to_string())
    }

    pub fn record_workflow_execution(
        &self,
        workflow_id: &str,
        cached_js_script: Option<&str>,
        captured_api_json: Option<&str>,
        tokens_saved_delta: i64,
        zero_token_run: bool,
        api_promoted: bool,
        duration_ms: Option<i64>,
        status: &str,
    ) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "UPDATE workflows SET
                cached_js_script = COALESCE(?1, cached_js_script),
                captured_api_json = COALESCE(?2, captured_api_json),
                tokens_saved = tokens_saved + ?3,
                api_promoted = CASE WHEN ?4 = 1 THEN 1 ELSE api_promoted END,
                last_duration_ms = COALESCE(?5, last_duration_ms),
                last_run_at = ?6,
                last_status = ?7
             WHERE id = ?8",
            params![
                cached_js_script.filter(|s| !s.trim().is_empty()),
                captured_api_json.filter(|s| !s.trim().is_empty()),
                tokens_saved_delta,
                i64::from(api_promoted),
                duration_ms,
                now_iso(),
                status,
                workflow_id
            ],
        )
        .map_err(|e| format!("Failed updating workflow run metrics: {e}"))?;

        if zero_token_run {
            let current: i64 = conn
                .query_row(
                    "SELECT value FROM settings WHERE key = 'total_zero_token_runs'",
                    [],
                    |r| r.get::<_, String>(0),
                )
                .ok()
                .and_then(|s| s.parse::<i64>().ok())
                .unwrap_or(0);
            conn.execute(
                "INSERT INTO settings (key, value, updated_at) VALUES ('total_zero_token_runs', ?1, ?2)
                 ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
                params![(current + 1).to_string(), now_iso()],
            )
            .map_err(|e| format!("Failed updating zero-token run counter: {e}"))?;
        }
        Ok(())
    }

    pub fn delete_workflow(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute("DELETE FROM workflows WHERE id = ?1", params![id])
            .map_err(|e| format!("Failed deleting workflow: {e}"))?;
        Ok(())
    }

    // ---------------- Credentials (DPAPI) ----------------

    pub fn list_credentials(&self) -> Result<Vec<CredentialSummary>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, domain, username, label, access_policy, totp_secret_dpapi, updated_at
                 FROM credentials ORDER BY domain ASC, username ASC",
            )
            .map_err(|e| format!("Failed preparing credentials query: {e}"))?;

        let rows = stmt
            .query_map([], |row| {
                let totp: Option<String> = row.get(5)?;
                Ok(CredentialSummary {
                    id: row.get(0)?,
                    domain: row.get(1)?,
                    username: row.get(2)?,
                    label: row.get(3)?,
                    access_policy: row.get(4)?,
                    has_totp: totp.map(|s| !s.trim().is_empty()).unwrap_or(false),
                    updated_at: row.get(6)?,
                })
            })
            .map_err(|e| format!("Failed mapping credentials: {e}"))?;

        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Credential row error: {e}"))?);
        }
        Ok(out)
    }

    pub fn save_credential(&self, input: SaveCredentialInput) -> Result<CredentialSummary, String> {
        let domain = input
            .domain
            .trim()
            .trim_start_matches("https://")
            .trim_start_matches("http://")
            .split('/')
            .next()
            .unwrap_or("")
            .to_lowercase();
        if domain.is_empty() {
            return Err("Domain is required".to_string());
        }

        let encrypted = vault::protect_secret(&input.password)?;
        let totp_encrypted = match input.totp_secret.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
            Some(seed) => Some(vault::protect_secret(seed)?),
            None => None,
        };
        let has_totp = totp_encrypted.is_some();
        let id = input
            .id
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| format!("cred_{}", Uuid::new_v4().simple()));
        let now = now_iso();
        let label = input.label.filter(|s| !s.trim().is_empty());
        let policy = normalize_access_policy(&input.access_policy).to_string();

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO credentials (id, domain, username, password_dpapi, label, access_policy, totp_secret_dpapi, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)
             ON CONFLICT(id) DO UPDATE SET
               domain = excluded.domain,
               username = excluded.username,
               password_dpapi = excluded.password_dpapi,
               label = excluded.label,
               access_policy = excluded.access_policy,
               totp_secret_dpapi = COALESCE(excluded.totp_secret_dpapi, credentials.totp_secret_dpapi),
               updated_at = excluded.updated_at",
            params![id, domain, input.username.trim(), encrypted, label, policy, totp_encrypted, now],
        )
        .map_err(|e| format!("Failed saving DPAPI credential: {e}"))?;

        Self::append_audit_conn(
            &conn,
            "ui",
            "credential_write",
            &domain,
            Some(&format!("Encrypted with Windows DPAPI (policy: {policy}, totp: {has_totp})")),
        )?;

        Ok(CredentialSummary {
            id,
            domain,
            username: input.username.trim().to_string(),
            label,
            access_policy: policy,
            has_totp,
            updated_at: now,
        })
    }

    pub fn import_credentials_csv(&self, csv_text: &str) -> Result<usize, String> {
        let mut lines = csv_text.lines().filter(|l| !l.trim().is_empty());
        let Some(header_line) = lines.next() else {
            return Err("CSV input is empty".to_string());
        };
        let headers: Vec<String> = parse_csv_row(header_line)
            .into_iter()
            .map(|h| h.trim().to_lowercase())
            .collect();

        let find_col = |candidates: &[&str]| -> Option<usize> {
            headers
                .iter()
                .position(|h| candidates.iter().any(|c| h == c))
        };

        let url_idx = find_col(&["url", "login_uri", "website", "domain", "origin"]);
        let user_idx = find_col(&["username", "login_username", "email", "user"]);
        let pass_idx = find_col(&["password", "login_password", "pass"]);
        let name_idx = find_col(&["name", "title", "label"]);

        let (Some(u_idx), Some(usr_idx), Some(p_idx)) = (url_idx, user_idx, pass_idx) else {
            return Err(
                "CSV must contain url/domain, username, and password columns (Chrome/1Password/Bitwarden export)."
                    .to_string(),
            );
        };

        let mut imported = 0usize;
        for line in lines {
            let cols = parse_csv_row(line);
            let raw_url = cols.get(u_idx).map(|s| s.trim()).unwrap_or("");
            let username = cols.get(usr_idx).map(|s| s.trim()).unwrap_or("");
            let password = cols.get(p_idx).map(|s| s.as_str()).unwrap_or("");
            let label = name_idx
                .and_then(|idx| cols.get(idx))
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty());

            if raw_url.is_empty() || username.is_empty() || password.is_empty() {
                continue;
            }

            if self
                .save_credential(SaveCredentialInput {
                    id: None,
                    domain: raw_url.to_string(),
                    username: username.to_string(),
                    password: password.to_string(),
                    label,
                    access_policy: "allow".to_string(),
                    totp_secret: None,
                })
                .is_ok()
            {
                imported += 1;
            }
        }
        Ok(imported)
    }

    pub fn delete_credential(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let domain: Option<String> = conn
            .query_row(
                "SELECT domain FROM credentials WHERE id = ?1",
                params![id],
                |r| r.get(0),
            )
            .optional()
            .map_err(|e| format!("Failed querying credential: {e}"))?;

        conn.execute("DELETE FROM credentials WHERE id = ?1", params![id])
            .map_err(|e| format!("Failed deleting credential: {e}"))?;

        if let Some(d) = domain {
            Self::append_audit_conn(&conn, "ui", "credential_delete", &d, None)?;
        }
        Ok(())
    }

    pub fn rotate_credential(&self, id: &str) -> Result<(CredentialSummary, Zeroizing<String>), String> {
        use rand::RngCore;
        const CHARSET: &[u8] =
            b"ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*-_";
        let mut bytes = [0u8; 20];
        rand::rngs::OsRng.fill_bytes(&mut bytes);
        let generated: String = bytes
            .iter()
            .map(|b| CHARSET[(*b as usize) % CHARSET.len()] as char)
            .collect();
        let new_plain = Zeroizing::new(generated);
        let encrypted = vault::protect_secret(&new_plain)?;
        let now = now_iso();

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let row: (String, String, Option<String>, String, Option<String>) = conn
            .query_row(
                "SELECT domain, username, label, access_policy, totp_secret_dpapi
                 FROM credentials WHERE id = ?1",
                params![id],
                |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)),
            )
            .map_err(|e| format!("Credential not found for rotation: {e}"))?;

        conn.execute(
            "UPDATE credentials SET password_dpapi = ?1, updated_at = ?2 WHERE id = ?3",
            params![encrypted, now, id],
        )
        .map_err(|e| format!("Failed rotating DPAPI credential: {e}"))?;

        Self::append_audit_conn(
            &conn,
            "ui",
            "credential_rotate",
            &row.0,
            Some(&format!("Rotated DPAPI password for {}", row.1)),
        )?;

        Ok((
            CredentialSummary {
                id: id.to_string(),
                domain: row.0,
                username: row.1,
                label: row.2,
                access_policy: row.3,
                has_totp: row.4.as_deref().is_some_and(|s| !s.trim().is_empty()),
                updated_at: now,
            },
            new_plain,
        ))
    }

    pub fn peek_credential_policy(&self, domain: &str) -> Result<Option<(String, String)>, String> {
        let normalized = domain
            .trim()
            .trim_start_matches("https://")
            .trim_start_matches("http://")
            .split('/')
            .next()
            .unwrap_or("")
            .to_lowercase();

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare("SELECT domain, access_policy FROM credentials")
            .map_err(|e| format!("Failed querying credential policies: {e}"))?;

        let candidates: Vec<(String, String)> = stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?)))
            .map_err(|e| format!("Failed reading credential policies: {e}"))?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| format!("Credential policy row error: {e}"))?;

        Ok(candidates.into_iter().find(|(stored_domain, _)| {
            normalized == *stored_domain || normalized.ends_with(&format!(".{stored_domain}"))
        }))
    }

    pub fn resolve_credential_for_domain(
        &self,
        domain: &str,
        actor: &str,
    ) -> Result<Option<(String, Zeroizing<String>, Option<Zeroizing<String>>)>, String> {
        let normalized = domain
            .trim()
            .trim_start_matches("https://")
            .trim_start_matches("http://")
            .split('/')
            .next()
            .unwrap_or("")
            .to_lowercase();

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare("SELECT domain, username, password_dpapi, access_policy, totp_secret_dpapi FROM credentials")
            .map_err(|e| format!("Failed querying credentials: {e}"))?;

        let candidates: Vec<(String, String, String, String, Option<String>)> = stmt
            .query_map([], |r| Ok((r.get(0)?, r.get(1)?, r.get(2)?, r.get(3)?, r.get(4)?)))
            .map_err(|e| format!("Failed reading credentials: {e}"))?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| format!("Credential row error: {e}"))?;

        let matched = candidates.into_iter().find(|(stored_domain, _, _, _, _)| {
            normalized == *stored_domain || normalized.ends_with(&format!(".{stored_domain}"))
        });

        if let Some((stored_domain, username, cipher, access_policy, totp_cipher)) = matched {
            if access_policy == "blocked" {
                Self::append_audit_conn(
                    &conn,
                    actor,
                    "blind_autofill_blocked",
                    &stored_domain,
                    Some("Credential policy is blocked"),
                )?;
                return Ok(None);
            }
            let password = vault::unprotect_secret(&cipher)?;
            let totp_secret = match totp_cipher.as_deref().filter(|s| !s.trim().is_empty()) {
                Some(tc) => Some(vault::unprotect_secret(tc)?),
                None => None,
            };
            Self::append_audit_conn(
                &conn,
                actor,
                "blind_autofill_decrypt",
                &stored_domain,
                Some(&format!("Single-turn DPAPI decrypt for {username}")),
            )?;
            Ok(Some((username, password, totp_secret)))
        } else {
            Self::append_audit_conn(
                &conn,
                actor,
                "blind_autofill_miss",
                &normalized,
                Some("No matching vault entry"),
            )?;
            Ok(None)
        }
    }

    // ---------------- BYOK Keys (DPAPI) ----------------

    pub fn list_byok_keys(&self) -> Result<Vec<ByokKeySummary>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT provider, endpoint, default_model, masked_hint, updated_at
                 FROM byok_keys ORDER BY provider ASC",
            )
            .map_err(|e| format!("Failed preparing BYOK query: {e}"))?;

        let rows = stmt
            .query_map([], |row| {
                Ok(ByokKeySummary {
                    provider: row.get(0)?,
                    endpoint: row.get(1)?,
                    default_model: row.get(2)?,
                    masked_hint: row.get(3)?,
                    updated_at: row.get(4)?,
                })
            })
            .map_err(|e| format!("Failed mapping BYOK keys: {e}"))?;

        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("BYOK row error: {e}"))?);
        }
        Ok(out)
    }

    pub fn save_byok_key(&self, input: SaveByokKeyInput) -> Result<ByokKeySummary, String> {
        let provider = input.provider.trim().to_lowercase();
        let (def_ep, def_model) = default_provider_endpoint(&provider);
        let endpoint = input
            .endpoint
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| def_ep.to_string());
        let default_model = input
            .default_model
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| def_model.to_string());

        let trimmed_key = input.api_key.trim();
        if provider != "ollama" && provider != "lmstudio" && trimmed_key.is_empty() {
            return Err(format!("API key cannot be empty for provider '{provider}'."));
        }

        let encrypted = vault::protect_secret(trimmed_key)?;
        let masked_hint = vault::mask_secret(trimmed_key);
        let now = now_iso();

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO byok_keys (provider, api_key_dpapi, endpoint, default_model, masked_hint, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(provider) DO UPDATE SET
               api_key_dpapi = excluded.api_key_dpapi,
               endpoint = excluded.endpoint,
               default_model = excluded.default_model,
               masked_hint = excluded.masked_hint,
               updated_at = excluded.updated_at",
            params![provider, encrypted, endpoint, default_model, masked_hint, now],
        )
        .map_err(|e| format!("Failed saving BYOK key: {e}"))?;

        Self::append_audit_conn(
            &conn,
            "ui",
            "byok_key_write",
            &provider,
            Some("Encrypted with Windows DPAPI"),
        )?;

        Ok(ByokKeySummary {
            provider,
            endpoint,
            default_model,
            masked_hint,
            updated_at: now,
        })
    }

    pub fn delete_byok_key(&self, provider: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "DELETE FROM byok_keys WHERE provider = ?1",
            params![provider.trim().to_lowercase()],
        )
        .map_err(|e| format!("Failed deleting BYOK key: {e}"))?;
        Self::append_audit_conn(&conn, "ui", "byok_key_delete", provider, None)?;
        Ok(())
    }

    pub fn resolve_llm_credentials(
        &self,
        provider: &str,
        actor: &str,
    ) -> Result<(String, Zeroizing<String>), String> {
        let p = provider.trim().to_lowercase();
        let (def_ep, _) = default_provider_endpoint(&p);
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;

        let row: Option<(String, String)> = conn
            .query_row(
                "SELECT endpoint, api_key_dpapi FROM byok_keys WHERE provider = ?1",
                params![p],
                |r| Ok((r.get(0)?, r.get(1)?)),
            )
            .optional()
            .map_err(|e| format!("Failed loading BYOK key: {e}"))?;

        match row {
            Some((endpoint, cipher)) => {
                let key = vault::unprotect_secret(&cipher)?;
                Self::append_audit_conn(
                    &conn,
                    actor,
                    "byok_key_decrypt",
                    &p,
                    Some("Loaded for LLM task"),
                )?;
                Ok((endpoint, key))
            }
            None if p == "ollama" => Ok((def_ep.to_string(), Zeroizing::new("ollama".to_string()))),
            None => Err(format!(
                "No BYOK API key configured for provider '{p}'. Add it in Vault & Triggers."
            )),
        }
    }

    // ---------------- Audit & Settings ----------------

    pub fn list_audit_logs(&self, limit: i64) -> Result<Vec<AuditLog>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, actor, action, target, details, created_at
                 FROM audit_logs ORDER BY id DESC LIMIT ?1",
            )
            .map_err(|e| format!("Failed preparing audit log query: {e}"))?;

        let rows = stmt
            .query_map(params![limit.clamp(1, 500)], |row| {
                Ok(AuditLog {
                    id: row.get(0)?,
                    actor: row.get(1)?,
                    action: row.get(2)?,
                    target: row.get(3)?,
                    details: row.get(4)?,
                    created_at: row.get(5)?,
                })
            })
            .map_err(|e| format!("Failed mapping audit logs: {e}"))?;

        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Audit row error: {e}"))?);
        }
        Ok(out)
    }

    fn get_setting_conn(conn: &Connection, key: &str) -> Option<String> {
        conn.query_row(
            "SELECT value FROM settings WHERE key = ?1",
            params![key],
            |r| r.get(0),
        )
        .ok()
    }

    fn set_setting_conn(conn: &Connection, key: &str, value: &str) -> Result<(), String> {
        conn.execute(
            "INSERT INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
            params![key, value, now_iso()],
        )
        .map_err(|e| format!("Failed updating setting {key}: {e}"))?;
        Ok(())
    }

    pub fn get_trigger_settings(&self) -> Result<TriggerSettings, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mcp_host = Self::get_setting_conn(&conn, "mcp_host")
            .unwrap_or_else(|| "127.0.0.1".to_string());
        let mcp_port = Self::get_setting_conn(&conn, "mcp_port")
            .and_then(|v| v.parse::<u16>().ok())
            .unwrap_or(41920);
        let mcp_enabled = Self::get_setting_conn(&conn, "mcp_enabled")
            .map(|v| v == "true")
            .unwrap_or(true);
        let telegram_enabled = Self::get_setting_conn(&conn, "telegram_enabled")
            .map(|v| v == "true")
            .unwrap_or(false);
        let telegram_allowed_chat_id =
            Self::get_setting_conn(&conn, "telegram_allowed_chat_id")
                .filter(|s| !s.trim().is_empty());
        let has_telegram_token = Self::get_setting_conn(&conn, "telegram_bot_token_dpapi")
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);
        let slack_enabled = Self::get_setting_conn(&conn, "slack_enabled")
            .map(|v| v == "true")
            .unwrap_or(false);
        let has_slack_tokens = Self::get_setting_conn(&conn, "slack_app_token_dpapi")
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false)
            && Self::get_setting_conn(&conn, "slack_bot_token_dpapi")
                .map(|s| !s.trim().is_empty())
                .unwrap_or(false);
        let discord_enabled = Self::get_setting_conn(&conn, "discord_enabled")
            .map(|v| v == "true")
            .unwrap_or(false);
        let discord_allowed_channel_id =
            Self::get_setting_conn(&conn, "discord_allowed_channel_id")
                .filter(|s| !s.trim().is_empty());
        let has_discord_token = Self::get_setting_conn(&conn, "discord_bot_token_dpapi")
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);
        let imap_enabled = Self::get_setting_conn(&conn, "imap_enabled")
            .map(|v| v == "true")
            .unwrap_or(false);
        let imap_host = Self::get_setting_conn(&conn, "imap_host")
            .unwrap_or_else(|| "imap.gmail.com".to_string());
        let imap_port = Self::get_setting_conn(&conn, "imap_port")
            .and_then(|v| v.parse::<u16>().ok())
            .unwrap_or(993);
        let imap_username = Self::get_setting_conn(&conn, "imap_username")
            .filter(|s| !s.trim().is_empty());
        let has_imap_password = Self::get_setting_conn(&conn, "imap_password_dpapi")
            .map(|s| !s.trim().is_empty())
            .unwrap_or(false);

        Ok(TriggerSettings {
            mcp_host,
            mcp_port,
            mcp_enabled,
            telegram_enabled,
            telegram_allowed_chat_id,
            has_telegram_token,
            telegram_bot_token: None,
            slack_enabled,
            has_slack_tokens,
            slack_app_token: None,
            slack_bot_token: None,
            discord_enabled,
            has_discord_token,
            discord_allowed_channel_id,
            discord_bot_token: None,
            imap_enabled,
            imap_host,
            imap_port,
            imap_username,
            has_imap_password,
            imap_password: None,
        })
    }

    pub fn save_trigger_settings(&self, input: TriggerSettings) -> Result<TriggerSettings, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        Self::set_setting_conn(&conn, "mcp_host", input.mcp_host.trim())?;
        Self::set_setting_conn(&conn, "mcp_port", &input.mcp_port.to_string())?;
        Self::set_setting_conn(&conn, "mcp_enabled", &input.mcp_enabled.to_string())?;
        Self::set_setting_conn(
            &conn,
            "telegram_enabled",
            &input.telegram_enabled.to_string(),
        )?;
        Self::set_setting_conn(
            &conn,
            "telegram_allowed_chat_id",
            input
                .telegram_allowed_chat_id
                .as_deref()
                .unwrap_or("")
                .trim(),
        )?;
        Self::set_setting_conn(&conn, "slack_enabled", &input.slack_enabled.to_string())?;
        Self::set_setting_conn(&conn, "discord_enabled", &input.discord_enabled.to_string())?;
        Self::set_setting_conn(
            &conn,
            "discord_allowed_channel_id",
            input
                .discord_allowed_channel_id
                .as_deref()
                .unwrap_or("")
                .trim(),
        )?;
        Self::set_setting_conn(&conn, "imap_enabled", &input.imap_enabled.to_string())?;
        Self::set_setting_conn(&conn, "imap_host", input.imap_host.trim())?;
        Self::set_setting_conn(&conn, "imap_port", &input.imap_port.to_string())?;
        Self::set_setting_conn(
            &conn,
            "imap_username",
            input.imap_username.as_deref().unwrap_or("").trim(),
        )?;

        for (maybe_tok, setting_key, audit_target) in [
            (
                input.telegram_bot_token.as_deref(),
                "telegram_bot_token_dpapi",
                "telegram_bot_token",
            ),
            (
                input.slack_app_token.as_deref(),
                "slack_app_token_dpapi",
                "slack_app_token",
            ),
            (
                input.slack_bot_token.as_deref(),
                "slack_bot_token_dpapi",
                "slack_bot_token",
            ),
            (
                input.discord_bot_token.as_deref(),
                "discord_bot_token_dpapi",
                "discord_bot_token",
            ),
            (
                input.imap_password.as_deref(),
                "imap_password_dpapi",
                "imap_password",
            ),
        ] {
            if let Some(tok) = maybe_tok {
                let trimmed = tok.trim();
                if !trimmed.is_empty() {
                    let cipher = vault::protect_secret(trimmed)?;
                    Self::set_setting_conn(&conn, setting_key, &cipher)?;
                    Self::append_audit_conn(
                        &conn,
                        "ui",
                        "channel_token_write",
                        audit_target,
                        Some("Encrypted with OS Vault"),
                    )?;
                }
            }
        }
        drop(conn);
        self.get_trigger_settings()
    }

    pub fn resolve_encrypted_setting(&self, key: &str) -> Result<Option<Zeroizing<String>>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let Some(cipher) = Self::get_setting_conn(&conn, key) else {
            return Ok(None);
        };
        if cipher.trim().is_empty() {
            return Ok(None);
        }
        let val = vault::unprotect_secret(&cipher)?;
        Ok(Some(val))
    }

    pub fn resolve_telegram_token(&self) -> Result<Option<Zeroizing<String>>, String> {
        self.resolve_encrypted_setting("telegram_bot_token_dpapi")
    }

    pub fn get_metrics(&self) -> Result<GlideMetrics, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let total_tokens_saved: i64 = conn
            .query_row(
                "SELECT COALESCE(SUM(tokens_saved), 0) FROM workflows",
                [],
                |r| r.get(0),
            )
            .unwrap_or(0);
        let total_workflows: i64 = conn
            .query_row("SELECT COUNT(*) FROM workflows", [], |r| r.get(0))
            .unwrap_or(0);
        let total_profiles: i64 = conn
            .query_row("SELECT COUNT(*) FROM profiles", [], |r| r.get(0))
            .unwrap_or(0);
        let total_zero_token_runs = Self::get_setting_conn(&conn, "total_zero_token_runs")
            .and_then(|s| s.parse::<i64>().ok())
            .unwrap_or(0);

        Ok(GlideMetrics {
            total_tokens_saved,
            total_zero_token_runs,
            total_workflows,
            total_profiles,
        })
    }

    // ---------------- Markdown Memory Index ----------------

    pub fn index_memory_file(
        &self,
        scope: &str,
        title: &str,
        file_path: &std::path::Path,
        content: &str,
    ) -> Result<(), String> {
        let preview: String = content.trim().chars().take(160).collect();
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO memories (scope, title, file_path, content_preview, updated_at)
             VALUES (?1, ?2, ?3, ?4, ?5)
             ON CONFLICT(scope) DO UPDATE SET
               title = excluded.title,
               file_path = excluded.file_path,
               content_preview = excluded.content_preview,
               updated_at = excluded.updated_at",
            params![
                scope,
                title,
                file_path.to_string_lossy().to_string(),
                preview,
                now_iso()
            ],
        )
        .map_err(|e| format!("Failed indexing memory file: {e}"))?;

        conn.execute("DELETE FROM memories_fts WHERE scope = ?1", params![scope])
            .map_err(|e| format!("Failed clearing FTS5 entry: {e}"))?;
        conn.execute(
            "INSERT INTO memories_fts (scope, title, content) VALUES (?1, ?2, ?3)",
            params![scope, title, content],
        )
        .map_err(|e| format!("Failed updating FTS5 index: {e}"))?;
        Ok(())
    }

    pub fn search_memories(&self, query: &str, limit: i64) -> Result<Vec<MemoryEntry>, String> {
        let trimmed = query.trim();
        if trimmed.is_empty() {
            return self.list_memories();
        }
        let tokens: Vec<String> = trimmed
            .split(|c: char| !c.is_ascii_alphanumeric())
            .filter(|t| t.len() >= 2)
            .map(|t| format!("\"{t}\"*"))
            .collect();
        let cap = limit.clamp(1, 50);

        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;

        if !tokens.is_empty() {
            let fts_query = tokens.join(" OR ");
            if let Ok(mut stmt) = conn.prepare(
                "SELECT m.scope, m.title, m.file_path, m.content_preview, m.updated_at
                 FROM memories_fts f
                 JOIN memories m ON m.scope = f.scope
                 WHERE memories_fts MATCH ?1
                 ORDER BY bm25(memories_fts) ASC
                 LIMIT ?2",
            ) {
                if let Ok(rows) = stmt.query_map(params![fts_query, cap], |row| {
                    Ok(MemoryEntry {
                        scope: row.get(0)?,
                        title: row.get(1)?,
                        file_path: row.get(2)?,
                        content_preview: row.get(3)?,
                        updated_at: row.get(4)?,
                    })
                }) {
                    let mut out = Vec::new();
                    for item in rows {
                        if let Ok(entry) = item {
                            out.push(entry);
                        }
                    }
                    if !out.is_empty() {
                        return Ok(out);
                    }
                }
            }
        }

        let like_pattern = format!("%{trimmed}%");
        let mut stmt = conn
            .prepare(
                "SELECT scope, title, file_path, content_preview, updated_at
                 FROM memories
                 WHERE scope LIKE ?1 OR title LIKE ?1 OR content_preview LIKE ?1
                 ORDER BY updated_at DESC LIMIT ?2",
            )
            .map_err(|e| format!("Failed preparing fallback memory search: {e}"))?;
        let rows = stmt
            .query_map(params![like_pattern, cap], |row| {
                Ok(MemoryEntry {
                    scope: row.get(0)?,
                    title: row.get(1)?,
                    file_path: row.get(2)?,
                    content_preview: row.get(3)?,
                    updated_at: row.get(4)?,
                })
            })
            .map_err(|e| format!("Failed mapping memory search rows: {e}"))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Memory row decode error: {e}"))?);
        }
        Ok(out)
    }

    pub fn list_memories(&self) -> Result<Vec<MemoryEntry>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT scope, title, file_path, content_preview, updated_at
                 FROM memories
                 ORDER BY CASE WHEN scope = 'global' THEN 0 ELSE 1 END, scope ASC",
            )
            .map_err(|e| format!("Failed preparing memories query: {e}"))?;

        let rows = stmt
            .query_map([], |row| {
                Ok(MemoryEntry {
                    scope: row.get(0)?,
                    title: row.get(1)?,
                    file_path: row.get(2)?,
                    content_preview: row.get(3)?,
                    updated_at: row.get(4)?,
                })
            })
            .map_err(|e| format!("Failed mapping memories: {e}"))?;

        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Memory row decode error: {e}"))?);
        }
        Ok(out)
    }

    pub fn delete_memory_index(&self, scope: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute("DELETE FROM memories_fts WHERE scope = ?1", params![scope])
            .map_err(|e| format!("Failed deleting memory FTS5 index: {e}"))?;
        conn.execute("DELETE FROM memories WHERE scope = ?1", params![scope])
            .map_err(|e| format!("Failed deleting memory index: {e}"))?;
        Ok(())
    }

    // ---------------- E2EE Sync Helpers & Handoffs ----------------

    pub fn export_credentials_for_sync(&self) -> Result<Vec<SaveCredentialInput>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare("SELECT id, domain, username, password_dpapi, label, access_policy, totp_secret_dpapi FROM credentials")
            .map_err(|e| format!("Failed preparing sync credentials query: {e}"))?;

        let rows = stmt
            .query_map([], |r| {
                Ok((
                    r.get::<_, String>(0)?,
                    r.get::<_, String>(1)?,
                    r.get::<_, String>(2)?,
                    r.get::<_, String>(3)?,
                    r.get::<_, Option<String>>(4)?,
                    r.get::<_, String>(5)?,
                    r.get::<_, Option<String>>(6)?,
                ))
            })
            .map_err(|e| format!("Failed mapping sync credentials: {e}"))?;

        let mut out = Vec::new();
        for row in rows {
            let (id, domain, username, cipher, label, access_policy, totp_cipher) =
                row.map_err(|e| format!("Sync credential row error: {e}"))?;
            let plain = vault::unprotect_secret(&cipher)?;
            let totp_plain = match totp_cipher {
                Some(ref c) if !c.trim().is_empty() => Some(vault::unprotect_secret(c)?.to_string()),
                _ => None,
            };
            out.push(SaveCredentialInput {
                id: Some(id),
                domain,
                username,
                password: plain.to_string(),
                label,
                access_policy,
                totp_secret: totp_plain,
            });
        }
        Self::append_audit_conn(
            &conn,
            "e2ee_sync",
            "sync_export_vault",
            "credentials",
            Some(&format!("Exported {} credential(s) into E2EE bundle", out.len())),
        )?;
        Ok(out)
    }

    pub fn save_handoff(&self, rec: &HandoffRecord) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO handoffs (id, run_id, profile_id, start_url, current_url, prompt, reason, state_json, status, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
             ON CONFLICT(id) DO UPDATE SET
               current_url = excluded.current_url,
               state_json = excluded.state_json,
               status = excluded.status",
            params![
                rec.id,
                rec.run_id,
                rec.profile_id,
                rec.start_url,
                rec.current_url,
                rec.prompt,
                rec.reason,
                rec.state_json,
                rec.status,
                rec.created_at
            ],
        )
        .map_err(|e| format!("Failed saving handoff record: {e}"))?;
        Ok(())
    }

    pub fn list_handoffs(&self) -> Result<Vec<HandoffRecord>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, run_id, profile_id, start_url, current_url, prompt, reason, state_json, status, created_at
                 FROM handoffs ORDER BY created_at DESC LIMIT 50",
            )
            .map_err(|e| format!("Failed preparing handoffs query: {e}"))?;
        let rows = stmt
            .query_map([], |r| {
                Ok(HandoffRecord {
                    id: r.get(0)?,
                    run_id: r.get(1)?,
                    profile_id: r.get(2)?,
                    start_url: r.get(3)?,
                    current_url: r.get(4)?,
                    prompt: r.get(5)?,
                    reason: r.get(6)?,
                    state_json: r.get(7)?,
                    status: r.get(8)?,
                    created_at: r.get(9)?,
                })
            })
            .map_err(|e| format!("Failed mapping handoffs: {e}"))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Handoff row error: {e}"))?);
        }
        Ok(out)
    }

    pub fn get_handoff(&self, id: &str) -> Result<Option<HandoffRecord>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.query_row(
            "SELECT id, run_id, profile_id, start_url, current_url, prompt, reason, state_json, status, created_at
             FROM handoffs WHERE id = ?1",
            params![id],
            |r| {
                Ok(HandoffRecord {
                    id: r.get(0)?,
                    run_id: r.get(1)?,
                    profile_id: r.get(2)?,
                    start_url: r.get(3)?,
                    current_url: r.get(4)?,
                    prompt: r.get(5)?,
                    reason: r.get(6)?,
                    state_json: r.get(7)?,
                    status: r.get(8)?,
                    created_at: r.get(9)?,
                })
            },
        )
        .optional()
        .map_err(|e| format!("Failed fetching handoff: {e}"))
    }

    pub fn update_handoff_status(&self, id: &str, status: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "UPDATE handoffs SET status = ?1 WHERE id = ?2",
            params![status, id],
        )
        .map_err(|e| format!("Failed updating handoff status: {e}"))?;
        Ok(())
    }

    // ---------------- App Settings, Projects, Bookmarks & History ----------------

    pub fn get_app_settings(&self) -> Result<AppSettings, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let bool_setting = |key: &str, default: bool| -> bool {
            Self::get_setting_conn(&conn, key)
                .map(|v| v == "true")
                .unwrap_or(default)
        };
        let str_setting = |key: &str, default: &str| -> String {
            Self::get_setting_conn(&conn, key)
                .filter(|s| !s.trim().is_empty())
                .unwrap_or_else(|| default.to_string())
        };

        let excluded_domains: Vec<String> = Self::get_setting_conn(&conn, "excluded_domains_json")
            .and_then(|s| serde_json::from_str(&s).ok())
            .unwrap_or_default();

        let sandbox_allowed_dirs: Vec<String> =
            Self::get_setting_conn(&conn, "sandbox_allowed_dirs_json")
                .and_then(|s| serde_json::from_str(&s).ok())
                .unwrap_or_else(|| {
                    vec![self
                        .data_dir
                        .join("memory")
                        .to_string_lossy()
                        .to_string()]
                });

        let default_skills = serde_json::json!({
            "visual_browse": true,
            "adblock": true,
            "secure_form": true,
            "xhr_sniffer": true,
            "captcha_handoff": true,
            "computer_use": false,
            "auto_memory": true
        })
        .to_string();

        let default_lasso = serde_json::json!([
            { "id": "summarize", "label": "Summarize Page", "prompt": "Summarize the key points and main entities on this page in structured JSON." },
            { "id": "extract_table", "label": "Extract Table / Leads", "prompt": "Extract all table rows, pricing tiers, or contact items on this page into JSON." },
            { "id": "translate", "label": "Translate to English", "prompt": "Translate the primary visible text on this page to clear English." }
        ])
        .to_string();

        let install_id = match Self::get_setting_conn(&conn, "install_id")
            .filter(|s| !s.trim().is_empty())
        {
            Some(existing) => existing,
            None => {
                let generated = Uuid::new_v4().to_string();
                let _ = Self::set_setting_conn(&conn, "install_id", &generated);
                generated
            }
        };

        Ok(AppSettings {
            onboarding_completed: bool_setting("onboarding_completed", false),
            user_display_name: Self::get_setting_conn(&conn, "user_display_name")
                .filter(|s| !s.trim().is_empty()),
            default_search_engine: str_setting("default_search_engine", "google"),
            new_tab_default_mode: str_setting("new_tab_default_mode", "ask"),
            adblock_enabled: bool_setting("adblock_enabled", true),
            completion_sound: bool_setting("completion_sound", true),
            auto_cleanup_tabs_min: Self::get_setting_conn(&conn, "auto_cleanup_tabs_min")
                .and_then(|v| v.parse::<i64>().ok())
                .unwrap_or(15),
            autofill_enabled: bool_setting("autofill_enabled", true),
            auto_submit_after_autofill: bool_setting("auto_submit_after_autofill", false),
            turn_off_autofill_incognito: bool_setting("turn_off_autofill_incognito", true),
            excluded_domains,
            skills_json: str_setting("skills_json", &default_skills),
            mcp_connectors_json: str_setting("mcp_connectors_json", "[]"),
            sandbox_allowed_dirs,
            default_model_tier: str_setting("default_model_tier", "normal"),
            light_provider: Self::get_setting_conn(&conn, "light_provider")
                .filter(|s| !s.trim().is_empty()),
            light_model: Self::get_setting_conn(&conn, "light_model")
                .filter(|s| !s.trim().is_empty()),
            lasso_presets_json: str_setting("lasso_presets_json", &default_lasso),
            has_recovery_key: Self::get_setting_conn(&conn, "vault_recovery_dpapi")
                .map(|s| !s.trim().is_empty())
                .unwrap_or(false),
            install_id,
            telemetry_enabled: bool_setting("telemetry_enabled", false),
            telemetry_endpoint: str_setting(
                "telemetry_endpoint",
                "https://glide.zelmu.com",
            ),
            update_feed_url: str_setting(
                "update_feed_url",
                "https://glide.zelmu.com/update/latest.json",
            ),
            user_region: Self::get_setting_conn(&conn, "user_region")
                .filter(|s| !s.trim().is_empty()),
            user_role_segment: Self::get_setting_conn(&conn, "user_role_segment")
                .filter(|s| !s.trim().is_empty()),
            team_size_bucket: Self::get_setting_conn(&conn, "team_size_bucket")
                .filter(|s| !s.trim().is_empty()),
            primary_use_case: Self::get_setting_conn(&conn, "primary_use_case")
                .filter(|s| !s.trim().is_empty()),
        })
    }

    pub fn save_app_settings(&self, input: AppSettings) -> Result<AppSettings, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        Self::set_setting_conn(
            &conn,
            "onboarding_completed",
            &input.onboarding_completed.to_string(),
        )?;
        Self::set_setting_conn(
            &conn,
            "user_display_name",
            input.user_display_name.as_deref().unwrap_or("").trim(),
        )?;
        Self::set_setting_conn(&conn, "default_search_engine", input.default_search_engine.trim())?;
        Self::set_setting_conn(&conn, "new_tab_default_mode", input.new_tab_default_mode.trim())?;
        Self::set_setting_conn(&conn, "adblock_enabled", &input.adblock_enabled.to_string())?;
        Self::set_setting_conn(&conn, "completion_sound", &input.completion_sound.to_string())?;
        Self::set_setting_conn(
            &conn,
            "auto_cleanup_tabs_min",
            &input.auto_cleanup_tabs_min.to_string(),
        )?;
        Self::set_setting_conn(&conn, "autofill_enabled", &input.autofill_enabled.to_string())?;
        Self::set_setting_conn(
            &conn,
            "auto_submit_after_autofill",
            &input.auto_submit_after_autofill.to_string(),
        )?;
        Self::set_setting_conn(
            &conn,
            "turn_off_autofill_incognito",
            &input.turn_off_autofill_incognito.to_string(),
        )?;
        Self::set_setting_conn(
            &conn,
            "excluded_domains_json",
            &serde_json::to_string(&input.excluded_domains).unwrap_or_else(|_| "[]".to_string()),
        )?;
        Self::set_setting_conn(&conn, "skills_json", &input.skills_json)?;
        Self::set_setting_conn(&conn, "mcp_connectors_json", &input.mcp_connectors_json)?;
        Self::set_setting_conn(
            &conn,
            "sandbox_allowed_dirs_json",
            &serde_json::to_string(&input.sandbox_allowed_dirs)
                .unwrap_or_else(|_| "[]".to_string()),
        )?;
        Self::set_setting_conn(&conn, "default_model_tier", input.default_model_tier.trim())?;
        Self::set_setting_conn(
            &conn,
            "light_provider",
            input.light_provider.as_deref().unwrap_or("").trim(),
        )?;
        Self::set_setting_conn(
            &conn,
            "light_model",
            input.light_model.as_deref().unwrap_or("").trim(),
        )?;
        Self::set_setting_conn(&conn, "lasso_presets_json", &input.lasso_presets_json)?;
        Self::set_setting_conn(&conn, "telemetry_enabled", &input.telemetry_enabled.to_string())?;
        Self::set_setting_conn(&conn, "telemetry_endpoint", input.telemetry_endpoint.trim())?;
        Self::set_setting_conn(&conn, "update_feed_url", input.update_feed_url.trim())?;
        Self::set_setting_conn(
            &conn,
            "user_region",
            input.user_region.as_deref().unwrap_or("").trim(),
        )?;
        Self::set_setting_conn(
            &conn,
            "user_role_segment",
            input.user_role_segment.as_deref().unwrap_or("").trim(),
        )?;
        Self::set_setting_conn(
            &conn,
            "team_size_bucket",
            input.team_size_bucket.as_deref().unwrap_or("").trim(),
        )?;
        Self::set_setting_conn(
            &conn,
            "primary_use_case",
            input.primary_use_case.as_deref().unwrap_or("").trim(),
        )?;
        drop(conn);
        self.get_app_settings()
    }

    pub fn mark_recovery_key_generated(&self, phrase: &str) -> Result<(), String> {
        let cipher = vault::protect_secret(phrase)?;
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        Self::set_setting_conn(&conn, "vault_recovery_dpapi", &cipher)?;
        Self::append_audit_conn(
            &conn,
            "ui",
            "vault_recovery_key_generated",
            "vault",
            Some("12-word recovery key generated & DPAPI anchored"),
        )?;
        Ok(())
    }

    pub fn clear_vault_data(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute("DELETE FROM credentials", [])
            .map_err(|e| format!("Failed clearing credentials: {e}"))?;
        Self::append_audit_conn(
            &conn,
            "ui",
            "vault_cleared",
            "credentials",
            Some("All stored credentials deleted"),
        )?;
        Ok(())
    }

    pub fn list_projects(&self) -> Result<Vec<Project>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, name, folder_path, start_url, notes, created_at
                 FROM projects ORDER BY created_at DESC",
            )
            .map_err(|e| format!("Failed preparing projects query: {e}"))?;
        let rows = stmt
            .query_map([], |r| {
                Ok(Project {
                    id: r.get(0)?,
                    name: r.get(1)?,
                    folder_path: r.get(2)?,
                    start_url: r.get(3)?,
                    notes: r.get(4)?,
                    created_at: r.get(5)?,
                })
            })
            .map_err(|e| format!("Failed mapping projects: {e}"))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Project row error: {e}"))?);
        }
        Ok(out)
    }

    pub fn upsert_project(&self, input: UpsertProjectInput) -> Result<Project, String> {
        let id = input
            .id
            .filter(|s| !s.trim().is_empty())
            .unwrap_or_else(|| format!("prj_{}", &Uuid::new_v4().simple().to_string()[..10]));
        let now = now_iso();
        let folder = input.folder_path.filter(|s| !s.trim().is_empty());
        let start_url = input.start_url.filter(|s| !s.trim().is_empty());
        let notes = input.notes.filter(|s| !s.trim().is_empty());
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO projects (id, name, folder_path, start_url, notes, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6)
             ON CONFLICT(id) DO UPDATE SET
               name = excluded.name,
               folder_path = excluded.folder_path,
               start_url = excluded.start_url,
               notes = excluded.notes",
            params![id, input.name.trim(), folder, start_url, notes, now],
        )
        .map_err(|e| format!("Failed upserting project: {e}"))?;
        drop(conn);
        Ok(Project {
            id,
            name: input.name.trim().to_string(),
            folder_path: folder,
            start_url,
            notes,
            created_at: now,
        })
    }

    pub fn delete_project(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute("DELETE FROM projects WHERE id = ?1", params![id])
            .map_err(|e| format!("Failed deleting project: {e}"))?;
        Ok(())
    }

    pub fn list_bookmarks(&self) -> Result<Vec<BookmarkEntry>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, title, url, source, created_at
                 FROM bookmarks ORDER BY created_at DESC LIMIT 300",
            )
            .map_err(|e| format!("Failed preparing bookmarks query: {e}"))?;
        let rows = stmt
            .query_map([], |r| {
                Ok(BookmarkEntry {
                    id: r.get(0)?,
                    title: r.get(1)?,
                    url: r.get(2)?,
                    source: r.get(3)?,
                    created_at: r.get(4)?,
                })
            })
            .map_err(|e| format!("Failed mapping bookmarks: {e}"))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Bookmark row error: {e}"))?);
        }
        Ok(out)
    }

    pub fn save_bookmark(&self, title: &str, url: &str, source: &str) -> Result<BookmarkEntry, String> {
        let id = format!("bm_{}", &Uuid::new_v4().simple().to_string()[..10]);
        let now = now_iso();
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let exists: bool = conn
            .query_row(
                "SELECT EXISTS(SELECT 1 FROM bookmarks WHERE url = ?1)",
                params![url.trim()],
                |r| r.get(0),
            )
            .unwrap_or(false);
        if !exists {
            conn.execute(
                "INSERT INTO bookmarks (id, title, url, source, created_at)
                 VALUES (?1, ?2, ?3, ?4, ?5)",
                params![id, title.trim(), url.trim(), source, now],
            )
            .map_err(|e| format!("Failed saving bookmark: {e}"))?;
        }
        Ok(BookmarkEntry {
            id,
            title: title.trim().to_string(),
            url: url.trim().to_string(),
            source: source.to_string(),
            created_at: now,
        })
    }

    pub fn list_history(&self, query: Option<&str>, limit: i64) -> Result<Vec<HistoryEntry>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let cap = limit.clamp(1, 200);
        let q = query.map(str::trim).filter(|s| !s.is_empty());
        let mut out = Vec::new();
        if let Some(filter) = q {
            let pat = format!("%{filter}%");
            let mut stmt = conn
                .prepare(
                    "SELECT id, title, url, visited_at FROM history_entries
                     WHERE title LIKE ?1 OR url LIKE ?1
                     ORDER BY id DESC LIMIT ?2",
                )
                .map_err(|e| format!("Failed preparing history filter query: {e}"))?;
            let rows = stmt
                .query_map(params![pat, cap], |r| {
                    Ok(HistoryEntry {
                        id: r.get(0)?,
                        title: r.get(1)?,
                        url: r.get(2)?,
                        visited_at: r.get(3)?,
                    })
                })
                .map_err(|e| format!("Failed mapping filtered history: {e}"))?;
            for item in rows {
                out.push(item.map_err(|e| format!("History row error: {e}"))?);
            }
        } else {
            let mut stmt = conn
                .prepare(
                    "SELECT id, title, url, visited_at FROM history_entries
                     ORDER BY id DESC LIMIT ?1",
                )
                .map_err(|e| format!("Failed preparing history query: {e}"))?;
            let rows = stmt
                .query_map(params![cap], |r| {
                    Ok(HistoryEntry {
                        id: r.get(0)?,
                        title: r.get(1)?,
                        url: r.get(2)?,
                        visited_at: r.get(3)?,
                    })
                })
                .map_err(|e| format!("Failed mapping history: {e}"))?;
            for item in rows {
                out.push(item.map_err(|e| format!("History row error: {e}"))?);
            }
        }
        Ok(out)
    }

    pub fn record_history(&self, title: &str, url: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute(
            "INSERT INTO history_entries (title, url, visited_at) VALUES (?1, ?2, ?3)",
            params![title.trim(), url.trim(), now_iso()],
        )
        .map_err(|e| format!("Failed recording history: {e}"))?;
        Ok(())
    }

    pub fn clear_browsing_history(&self) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute("DELETE FROM history_entries", [])
            .map_err(|e| format!("Failed clearing history: {e}"))?;
        Self::append_audit_conn(&conn, "ui", "history_cleared", "history_entries", None)?;
        Ok(())
    }

    pub fn list_tasks(&self) -> Result<Vec<TaskRecord>, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let mut stmt = conn
            .prepare(
                "SELECT id, title, prompt, status, pinned, unread, archived, project_id,
                        folder_path, permission_mode, effort_mode, incognito, messages_json, updated_at
                 FROM tasks
                 ORDER BY pinned DESC, updated_at DESC",
            )
            .map_err(|e| format!("Failed preparing tasks query: {e}"))?;
        let rows = stmt
            .query_map([], |r| {
                let messages_raw: String = r.get(12)?;
                let messages = serde_json::from_str(&messages_raw).unwrap_or_default();
                Ok(TaskRecord {
                    id: r.get(0)?,
                    title: r.get(1)?,
                    prompt: r.get(2)?,
                    status: r.get(3)?,
                    pinned: r.get::<_, i64>(4)? != 0,
                    unread: r.get::<_, i64>(5)? != 0,
                    archived: r.get::<_, i64>(6)? != 0,
                    project_id: r.get(7)?,
                    folder_path: r.get(8)?,
                    permission_mode: r.get(9)?,
                    effort_mode: r.get(10)?,
                    incognito: r.get::<_, i64>(11)? != 0,
                    updated_at: r.get(13)?,
                    messages,
                })
            })
            .map_err(|e| format!("Failed mapping tasks: {e}"))?;
        let mut out = Vec::new();
        for item in rows {
            out.push(item.map_err(|e| format!("Task row error: {e}"))?);
        }
        Ok(out)
    }

    pub fn upsert_task(&self, input: TaskRecord) -> Result<TaskRecord, String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        let now = now_iso();
        let id = if input.id.trim().is_empty() {
            Uuid::new_v4().to_string()
        } else {
            input.id.trim().to_string()
        };
        let messages_json = serde_json::to_string(&input.messages)
            .map_err(|e| format!("Failed serializing task messages: {e}"))?;
        let updated_at = if input.updated_at.trim().is_empty() {
            now.clone()
        } else {
            input.updated_at.clone()
        };
        conn.execute(
            "INSERT INTO tasks (
                id, title, prompt, status, pinned, unread, archived, project_id,
                folder_path, permission_mode, effort_mode, incognito, messages_json,
                updated_at, created_at
             ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15)
             ON CONFLICT(id) DO UPDATE SET
                title = excluded.title,
                prompt = excluded.prompt,
                status = excluded.status,
                pinned = excluded.pinned,
                unread = excluded.unread,
                archived = excluded.archived,
                project_id = excluded.project_id,
                folder_path = excluded.folder_path,
                permission_mode = excluded.permission_mode,
                effort_mode = excluded.effort_mode,
                incognito = excluded.incognito,
                messages_json = excluded.messages_json,
                updated_at = excluded.updated_at",
            params![
                id,
                input.title,
                input.prompt,
                input.status,
                if input.pinned { 1 } else { 0 },
                if input.unread { 1 } else { 0 },
                if input.archived { 1 } else { 0 },
                input.project_id,
                input.folder_path,
                input.permission_mode,
                input.effort_mode,
                if input.incognito { 1 } else { 0 },
                messages_json,
                updated_at,
                now,
            ],
        )
        .map_err(|e| format!("Failed upserting task: {e}"))?;
        Ok(TaskRecord {
            id,
            updated_at,
            ..input
        })
    }

    pub fn delete_task(&self, id: &str) -> Result<(), String> {
        let conn = self.conn.lock().map_err(|_| "DB mutex poisoned")?;
        conn.execute("DELETE FROM tasks WHERE id = ?1", params![id.trim()])
            .map_err(|e| format!("Failed deleting task: {e}"))?;
        Ok(())
    }
}

fn parse_csv_row(line: &str) -> Vec<String> {
    let mut fields = Vec::new();
    let mut current = String::new();
    let mut in_quotes = false;
    let mut chars = line.chars().peekable();

    while let Some(c) = chars.next() {
        match c {
            '"' if in_quotes => {
                if chars.peek() == Some(&'"') {
                    current.push('"');
                    chars.next();
                } else {
                    in_quotes = false;
                }
            }
            '"' => {
                in_quotes = true;
            }
            ',' if !in_quotes => {
                fields.push(std::mem::take(&mut current));
            }
            _ => {
                current.push(c);
            }
        }
    }
    fields.push(current);
    fields
}
