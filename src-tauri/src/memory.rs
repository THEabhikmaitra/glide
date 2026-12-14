use crate::db::{glide_data_dir, Database};
use std::path::PathBuf;

pub fn memory_dir() -> PathBuf {
    glide_data_dir().join("memory")
}

pub fn sanitize_scope(scope: &str) -> String {
    let trimmed = scope
        .trim()
        .trim_start_matches("https://")
        .trim_start_matches("http://")
        .split('/')
        .next()
        .unwrap_or("global")
        .to_lowercase();

    let clean: String = trimmed
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '.' || c == '-' || c == '_' {
                c
            } else {
                '_'
            }
        })
        .collect();

    if clean.is_empty() {
        "global".to_string()
    } else {
        clean
    }
}

pub fn scope_file_path(scope: &str) -> PathBuf {
    let clean = sanitize_scope(scope);
    memory_dir().join(format!("{clean}.md"))
}

pub fn ensure_global_memory(db: &Database) -> Result<(), String> {
    let dir = memory_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed creating Glide memory directory: {e}"))?;

    let global_path = scope_file_path("global");
    if !global_path.exists() {
        let initial = [
            "# Glide Global Memory",
            "",
            "Human-editable rules and user context injected into cold exploration and UI self-healing runs.",
            "",
            "- Prefer semantic role/label locators over brittle CSS class selectors.",
            "- Never store raw credentials here; always emit `// AUTOFILL:<domain>`.",
            "",
        ]
        .join("\n");
        std::fs::write(&global_path, &initial)
            .map_err(|e| format!("Failed writing global.md: {e}"))?;
        db.index_memory_file("global", "Global Rules", &global_path, &initial)?;
    } else if let Ok(content) = std::fs::read_to_string(&global_path) {
        let _ = db.index_memory_file("global", "Global Rules", &global_path, &content);
    }

    // Index any user-created .md files on disk
    if let Ok(entries) = std::fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_file() && path.extension().and_then(|e| e.to_str()) == Some("md") {
                let stem = path
                    .file_stem()
                    .and_then(|s| s.to_str())
                    .unwrap_or("global");
                let scope = sanitize_scope(stem);
                if let Ok(content) = std::fs::read_to_string(&path) {
                    let title = if scope == "global" {
                        "Global Rules".to_string()
                    } else {
                        format!("Site Memory: {scope}")
                    };
                    let _ = db.index_memory_file(&scope, &title, &path, &content);
                }
            }
        }
    }

    Ok(())
}

pub fn read_memory(scope: &str) -> Result<String, String> {
    let path = scope_file_path(scope);
    if !path.exists() {
        return Ok(String::new());
    }
    std::fs::read_to_string(&path)
        .map_err(|e| format!("Failed reading memory file {}: {e}", path.display()))
}

pub fn write_memory(db: &Database, scope: &str, content: &str) -> Result<String, String> {
    std::fs::create_dir_all(memory_dir())
        .map_err(|e| format!("Failed creating memory directory: {e}"))?;
    let clean_scope = sanitize_scope(scope);
    let path = scope_file_path(&clean_scope);
    std::fs::write(&path, content)
        .map_err(|e| format!("Failed writing memory file {}: {e}", path.display()))?;

    let title = if clean_scope == "global" {
        "Global Rules".to_string()
    } else {
        format!("Site Memory: {clean_scope}")
    };
    db.index_memory_file(&clean_scope, &title, &path, content)?;
    Ok(path.to_string_lossy().to_string())
}

pub fn append_learned_note(db: &Database, domain: &str, note: &str) -> Result<(), String> {
    let trimmed = note.trim();
    if trimmed.is_empty() {
        return Ok(());
    }
    let clean_scope = sanitize_scope(domain);
    if clean_scope == "global" {
        return Ok(());
    }
    let existing = read_memory(&clean_scope).unwrap_or_default();
    if existing.contains(trimmed) {
        return Ok(());
    }
    let updated = if existing.trim().is_empty() {
        format!("# Site Memory: {clean_scope}\n\n- {trimmed}\n")
    } else {
        format!("{}\n- {trimmed}\n", existing.trim_end())
    };
    let _ = write_memory(db, &clean_scope, &updated)?;
    Ok(())
}

pub fn delete_memory(db: &Database, scope: &str) -> Result<(), String> {
    let clean_scope = sanitize_scope(scope);
    if clean_scope == "global" {
        return Err("Cannot delete global.md".to_string());
    }
    let path = scope_file_path(&clean_scope);
    if path.exists() {
        std::fs::remove_file(&path)
            .map_err(|e| format!("Failed deleting memory file: {e}"))?;
    }
    db.delete_memory_index(&clean_scope)
}

pub fn resolve_context_for_prompt(db: &Database, url: &str, prompt: &str) -> String {
    let mut seen = std::collections::HashSet::new();
    let mut parts = Vec::new();

    for scope in ["global".to_string(), sanitize_scope(url)] {
        if seen.insert(scope.clone()) {
            if let Ok(content) = read_memory(&scope) {
                if !content.trim().is_empty() {
                    parts.push(format!("--- {scope}.md ---\n{}", content.trim()));
                }
            }
        }
    }

    let query = format!("{url} {prompt}");
    if let Ok(hits) = db.search_memories(&query, 3) {
        for hit in hits {
            if seen.insert(hit.scope.clone()) {
                if let Ok(content) = read_memory(&hit.scope) {
                    if !content.trim().is_empty() {
                        parts.push(format!("--- {}.md (fts5) ---\n{}", hit.scope, content.trim()));
                    }
                }
            }
        }
    }

    parts.join("\n\n")
}
