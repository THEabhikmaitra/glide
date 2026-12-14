use crate::db::{glide_data_dir, Database};
use rand::RngCore;
use serde::Serialize;
use serde_json::Value;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedBrowser {
    pub id: String,
    pub name: String,
    pub user_data_dir: String,
    pub bookmark_count: usize,
    pub has_history: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BrowserImportResult {
    pub browser_id: String,
    pub bookmarks_imported: usize,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectedAgent {
    pub id: String,
    pub name: String,
    pub config_dir: String,
    pub installed: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryKeyBundle {
    pub words: Vec<String>,
    pub file_name: String,
    pub file_content: String,
}

const RECOVERY_WORDS: &[&str] = &[
    "anchor", "atlas", "beacon", "cipher", "comet", "crest", "crunch", "delta",
    "drift", "echo", "ember", "falcon", "flare", "forge", "frost", "glacier",
    "glide", "harbor", "horizon", "indigo", "iris", "jade", "kestrel", "lantern",
    "lattice", "lumen", "marble", "matrix", "meadow", "meteor", "mosaic", "nebula",
    "nexus", "nimbus", "nordic", "obsidian", "onyx", "orbit", "osprey", "oxide",
    "paragon", "pelican", "phantom", "phoenix", "prism", "pulse", "quartz", "quiver",
    "radial", "raven", "receive", "ripple", "rocket", "saffron", "satisfy", "scalar",
    "sector", "shadow", "signal", "silver", "solstice", "spark", "spectrum", "spire",
    "summit", "syntax", "tangent", "tempo", "thought", "thunder", "timber", "titan",
    "topaz", "torrent", "trace", "transit", "trident", "tundra", "tunnel", "umbra",
    "vapor", "vector", "velvet", "vertex", "vortex", "warden", "whisper", "zenith",
];

fn local_app_data() -> PathBuf {
    std::env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .or_else(dirs_next::data_local_dir)
        .unwrap_or_else(|| PathBuf::from("."))
}

fn user_home_dir() -> PathBuf {
    std::env::var_os("USERPROFILE")
        .map(PathBuf::from)
        .or_else(dirs_next::home_dir)
        .unwrap_or_else(|| PathBuf::from("."))
}

fn collect_bookmarks_from_node(node: &Value, out: &mut Vec<(String, String)>) {
    let node_type = node.get("type").and_then(|v| v.as_str()).unwrap_or("");
    if node_type == "url" {
        if let (Some(name), Some(url)) = (
            node.get("name").and_then(|v| v.as_str()),
            node.get("url").and_then(|v| v.as_str()),
        ) {
            if !url.trim().is_empty() {
                out.push((name.trim().to_string(), url.trim().to_string()));
            }
        }
    }
    if let Some(children) = node.get("children").and_then(|v| v.as_array()) {
        for child in children {
            collect_bookmarks_from_node(child, out);
        }
    }
}

fn read_chromium_bookmarks(user_data_dir: &Path) -> Vec<(String, String)> {
    let path = user_data_dir.join("Default").join("Bookmarks");
    let Ok(raw) = std::fs::read_to_string(&path) else {
        return Vec::new();
    };
    let Ok(json) = serde_json::from_str::<Value>(&raw) else {
        return Vec::new();
    };
    let mut out = Vec::new();
    if let Some(roots) = json.get("roots").and_then(|v| v.as_object()) {
        for (_, root_node) in roots {
            collect_bookmarks_from_node(root_node, &mut out);
        }
    }
    out
}

pub fn detect_local_browsers() -> Vec<DetectedBrowser> {
    let la = local_app_data();
    let candidates = [
        ("chrome", "Google Chrome", la.join("Google\\Chrome\\User Data")),
        ("edge", "Microsoft Edge", la.join("Microsoft\\Edge\\User Data")),
        ("brave", "Brave Browser", la.join("BraveSoftware\\Brave-Browser\\User Data")),
    ];

    let mut found = Vec::new();
    for (id, name, dir) in candidates {
        if dir.is_dir() {
            let bookmarks = read_chromium_bookmarks(&dir);
            let has_history = dir.join("Default").join("History").is_file();
            found.push(DetectedBrowser {
                id: id.to_string(),
                name: name.to_string(),
                user_data_dir: dir.to_string_lossy().to_string(),
                bookmark_count: bookmarks.len(),
                has_history,
            });
        }
    }
    found
}

pub fn import_browser_bookmarks(db: &Database, browser_id: &str) -> Result<BrowserImportResult, String> {
    let browsers = detect_local_browsers();
    let target = browsers
        .into_iter()
        .find(|b| b.id == browser_id)
        .ok_or_else(|| format!("Browser '{browser_id}' profile not found on this PC"))?;

    let entries = read_chromium_bookmarks(Path::new(&target.user_data_dir));
    let mut imported = 0usize;
    for (title, url) in entries.into_iter().take(500) {
        if db.save_bookmark(&title, &url, &target.name).is_ok() {
            imported += 1;
        }
    }

    let _ = db.append_audit(
        "importer",
        "browser_bookmarks_import",
        &target.name,
        Some(&format!("Imported {imported} bookmark(s)")),
    );

    Ok(BrowserImportResult {
        browser_id: target.id,
        bookmarks_imported: imported,
    })
}

pub fn detect_local_agents() -> Vec<DetectedAgent> {
    let home = user_home_dir();
    let la = local_app_data();
    let candidates = [
        ("claude", "Claude Code", home.join(".claude")),
        ("codex", "Codex CLI", home.join(".codex")),
        ("cursor", "Cursor", home.join(".cursor")),
        ("hermes", "Hermes", la.join("hermes")),
        ("grok", "Grok Build", home.join(".grosser")),
    ];

    let mut out = Vec::new();
    for (id, name, dir) in candidates {
        if dir.exists() {
            let installed = dir.join("skills").join("glide-browser").join("SKILL.md").is_file();
            out.push(DetectedAgent {
                id: id.to_string(),
                name: name.to_string(),
                config_dir: dir.to_string_lossy().to_string(),
                installed,
            });
        }
    }
    out
}

pub fn install_agent_integration(db: &Database, agent_id: &str) -> Result<DetectedAgent, String> {
    let agents = detect_local_agents();
    let agent = agents
        .into_iter()
        .find(|a| a.id == agent_id)
        .ok_or_else(|| format!("Agent '{agent_id}' config folder not found"))?;

    let skill_dir = PathBuf::from(&agent.config_dir)
        .join("skills")
        .join("glide-browser");
    std::fs::create_dir_all(&skill_dir)
        .map_err(|e| format!("Failed creating skill directory: {e}"))?;

    let skill_md = [
        "---",
        "name: glide-browser",
        "description: Drive Glide autonomous Windows browser over stdio MCP (`glide.exe mcp`) or HTTP MCP (`http://127.0.0.1:41920/mcp`) or CLI (`glide.exe exec`).",
        "---",
        "",
        "# Glide Browser Integration",
        "",
        "- Stdio MCP: `glide.exe mcp`",
        "- HTTP MCP: `http://127.0.0.1:41920/mcp`",
        "- CLI one-shot: `glide.exe exec \"<goal>\" --profile default`",
        "- Available MCP tools: `list_profiles`, `run_task`, `replay_workflow`, `read_memory`, `write_memory`.",
        "",
    ]
    .join("\n");

    std::fs::write(skill_dir.join("SKILL.md"), skill_md)
        .map_err(|e| format!("Failed writing glide-browser SKILL.md: {e}"))?;

    let _ = db.append_audit(
        "ui",
        "agent_skill_install",
        &agent.name,
        Some(&skill_dir.to_string_lossy()),
    );

    Ok(DetectedAgent {
        installed: true,
        ..agent
    })
}

pub fn generate_vault_recovery_key(db: &Database) -> Result<RecoveryKeyBundle, String> {
    let mut bytes = [0u8; 24];
    rand::rngs::OsRng.fill_bytes(&mut bytes);

    let mut words = Vec::with_capacity(12);
    for chunk in bytes.chunks_exact(2) {
        let idx = (u16::from_be_bytes([chunk[0], chunk[1]]) as usize) % RECOVERY_WORDS.len();
        words.push(RECOVERY_WORDS[idx].to_string());
    }

    let date = chrono::Utc::now().format("%Y-%m-%d").to_string();
    let file_name = format!("glide-recovery-key-{date}.txt");
    let file_content = format!(
        "Glide Vault Recovery Key ({date})\r\nStore offline in a safe place. Anyone with this key + local DPAPI backup can recover your vault.\r\n\r\n{}\r\n",
        words.join(" ")
    );

    let backup_dir = glide_data_dir();
    let _ = std::fs::create_dir_all(&backup_dir);
    db.mark_recovery_key_generated(&words.join(" "))?;

    Ok(RecoveryKeyBundle {
        words,
        file_name,
        file_content,
    })
}
