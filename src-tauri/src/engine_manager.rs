use crate::db::glide_data_dir;
use futures_util::StreamExt;
use serde::Serialize;
use std::fs::File;
use std::io::Write;
use std::path::{Path, PathBuf};
use tauri::{AppHandle, Emitter};

const CFT_FEED_URL: &str =
    "https://googlechromelabs.github.io/chrome-for-testing/last-known-good-versions-with-downloads.json";

fn cft_platform_key() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "win64"
    }
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        "mac-arm64"
    }
    #[cfg(all(target_os = "macos", not(target_arch = "aarch64")))]
    {
        "mac-x64"
    }
    #[cfg(target_os = "linux")]
    {
        "linux64"
    }
}

fn default_chromium_url() -> &'static str {
    #[cfg(target_os = "windows")]
    {
        "https://storage.googleapis.com/chromium-browser-snapshots/Win_x64/1395420/chrome-win.zip"
    }
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    {
        "https://storage.googleapis.com/chromium-browser-snapshots/Mac_Arm/1395420/chrome-mac.zip"
    }
    #[cfg(all(target_os = "macos", not(target_arch = "aarch64")))]
    {
        "https://storage.googleapis.com/chromium-browser-snapshots/Mac/1395420/chrome-mac.zip"
    }
    #[cfg(target_os = "linux")]
    {
        "https://storage.googleapis.com/chromium-browser-snapshots/Linux_x64/1395420/chrome-linux.zip"
    }
}

pub fn parse_cft_download_url(json_body: &str, platform: &str) -> Option<(String, String)> {
    let val: serde_json::Value = serde_json::from_str(json_body).ok()?;
    let stable = val.get("channels")?.get("Stable")?;
    let version = stable.get("version")?.as_str()?.to_string();
    let downloads = stable.get("downloads")?.get("chrome")?.as_array()?;
    for entry in downloads {
        if entry.get("platform").and_then(|p| p.as_str()) == Some(platform) {
            if let Some(url) = entry.get("url").and_then(|u| u.as_str()) {
                return Some((version, url.to_string()));
            }
        }
    }
    None
}

async fn resolve_cft_stable_url(client: &reqwest::Client) -> Option<(String, String)> {
    let resp = client.get(CFT_FEED_URL).send().await.ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let body = resp.text().await.ok()?;
    parse_cft_download_url(&body, cft_platform_key())
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineStatus {
    pub ready: bool,
    pub source: String,
    pub executable_path: Option<String>,
    pub engine_dir: String,
    pub version: Option<String>,
    pub abp_available: bool,
    pub abp_endpoint: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct EngineProgressEvent {
    pub stage: String,
    pub percent: u8,
    pub message: String,
}

pub fn engine_dir() -> PathBuf {
    glide_data_dir().join("engine")
}

fn emit_progress(app: Option<&AppHandle>, stage: &str, percent: u8, message: &str) {
    if let Some(handle) = app {
        let _ = handle.emit(
            "glide://engine-progress",
            EngineProgressEvent {
                stage: stage.to_string(),
                percent,
                message: message.to_string(),
            },
        );
    }
}

fn find_exe_recursive(dir: &Path, names: &[&str], depth: usize) -> Option<PathBuf> {
    if depth > 4 || !dir.exists() {
        return None;
    }
    let entries = std::fs::read_dir(dir).ok()?;
    let mut subdirs = Vec::new();
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            if let Some(fname) = path.file_name().and_then(|n| n.to_str()) {
                let lower = fname.to_lowercase();
                if names.iter().any(|target| lower == *target) {
                    return Some(path);
                }
            }
        } else if path.is_dir() {
            subdirs.push(path);
        }
    }
    for sub in subdirs {
        if let Some(found) = find_exe_recursive(&sub, names, depth + 1) {
            return Some(found);
        }
    }
    None
}

fn find_system_browser() -> Option<(String, PathBuf)> {
    #[cfg(target_os = "windows")]
    {
        let local_app = std::env::var_os("LOCALAPPDATA").map(PathBuf::from);
        let program_files = std::env::var_os("ProgramFiles").map(PathBuf::from);
        let program_files_x86 = std::env::var_os("ProgramFiles(x86)").map(PathBuf::from);

        let mut candidates: Vec<(&str, PathBuf)> = Vec::new();
        if let Some(pf86) = &program_files_x86 {
            candidates.push((
                "system_edge",
                pf86.join("Microsoft\\Edge\\Application\\msedge.exe"),
            ));
            candidates.push((
                "system_chrome",
                pf86.join("Google\\Chrome\\Application\\chrome.exe"),
            ));
        }
        if let Some(pf) = &program_files {
            candidates.push((
                "system_edge",
                pf.join("Microsoft\\Edge\\Application\\msedge.exe"),
            ));
            candidates.push((
                "system_chrome",
                pf.join("Google\\Chrome\\Application\\chrome.exe"),
            ));
        }
        if let Some(la) = &local_app {
            candidates.push((
                "system_chrome",
                la.join("Google\\Chrome\\Application\\chrome.exe"),
            ));
            candidates.push((
                "brave",
                la.join("BraveSoftware\\Brave-Browser\\Application\\brave.exe"),
            ));
        }
        if let Some(pf) = &program_files {
            candidates.push((
                "brave",
                pf.join("BraveSoftware\\Brave-Browser\\Application\\brave.exe"),
            ));
        }

        for (source, path) in candidates {
            if path.is_file() {
                return Some((source.to_string(), path));
            }
        }
    }

    #[cfg(target_os = "macos")]
    {
        let candidates = [
            (
                "system_chrome",
                PathBuf::from("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"),
            ),
            (
                "system_edge",
                PathBuf::from("/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"),
            ),
            (
                "chromium",
                PathBuf::from("/Applications/Chromium.app/Contents/MacOS/Chromium"),
            ),
            (
                "brave",
                PathBuf::from("/Applications/Brave Browser.app/Contents/MacOS/Brave Browser"),
            ),
        ];
        for (source, path) in candidates {
            if path.is_file() {
                return Some((source.to_string(), path));
            }
        }
    }

    #[cfg(target_os = "linux")]
    {
        let candidates = [
            ("system_chrome", PathBuf::from("/usr/bin/google-chrome")),
            ("system_chrome", PathBuf::from("/usr/bin/google-chrome-stable")),
            ("chromium", PathBuf::from("/usr/bin/chromium")),
            ("chromium", PathBuf::from("/usr/bin/chromium-browser")),
            ("brave", PathBuf::from("/usr/bin/brave-browser")),
            ("system_edge", PathBuf::from("/usr/bin/microsoft-edge")),
        ];
        for (source, path) in candidates {
            if path.is_file() {
                return Some((source.to_string(), path));
            }
        }
    }

    None
}

fn detect_abp() -> (bool, Option<String>) {
    let endpoint = std::env::var("GLIDE_ABP_ENDPOINT")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty());
    let abp_names: &[&str] = if cfg!(target_os = "windows") {
        &["abp.exe", "agent-browser-protocol.exe"]
    } else {
        &["abp", "agent-browser-protocol"]
    };
    let has_bin = find_exe_recursive(&engine_dir().join("abp"), abp_names, 0).is_some();
    (has_bin || endpoint.is_some(), endpoint)
}

fn read_cft_version(dir: &Path) -> Option<String> {
    std::fs::read_to_string(dir.join("cft-version.txt"))
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
}

pub fn get_engine_status() -> EngineStatus {
    let dir = engine_dir();
    let (abp_available, abp_endpoint) = detect_abp();
    let cft_version = read_cft_version(&dir);
    let cloak_names: &[&str] = if cfg!(target_os = "windows") {
        &["cloakbrowser.exe"]
    } else {
        &["cloakbrowser"]
    };
    let chrome_names: &[&str] = if cfg!(target_os = "windows") {
        &["chrome.exe", "chromium.exe"]
    } else {
        &["chrome", "chromium", "google chrome for testing"]
    };

    if let Some(exe) = find_exe_recursive(&dir, cloak_names, 0) {
        return EngineStatus {
            ready: true,
            source: "cloakbrowser".to_string(),
            executable_path: Some(exe.to_string_lossy().to_string()),
            engine_dir: dir.to_string_lossy().to_string(),
            version: None,
            abp_available,
            abp_endpoint,
        };
    }
    if let Some(exe) = find_exe_recursive(&dir, chrome_names, 0) {
        let source = if cft_version.is_some() {
            "chrome_for_testing"
        } else {
            "chromium"
        };
        return EngineStatus {
            ready: true,
            source: source.to_string(),
            executable_path: Some(exe.to_string_lossy().to_string()),
            engine_dir: dir.to_string_lossy().to_string(),
            version: cft_version,
            abp_available,
            abp_endpoint,
        };
    }
    if let Some((source, exe)) = find_system_browser() {
        return EngineStatus {
            ready: true,
            source,
            executable_path: Some(exe.to_string_lossy().to_string()),
            engine_dir: dir.to_string_lossy().to_string(),
            version: None,
            abp_available,
            abp_endpoint,
        };
    }
    EngineStatus {
        ready: false,
        source: "missing".to_string(),
        executable_path: None,
        engine_dir: dir.to_string_lossy().to_string(),
        version: None,
        abp_available,
        abp_endpoint,
    }
}

static ENGINE_LOCK: tokio::sync::Mutex<()> = tokio::sync::Mutex::const_new(());

pub async fn ensure_engine(
    app: Option<&AppHandle>,
    client: &reqwest::Client,
) -> Result<EngineStatus, String> {
    let _engine_guard = ENGINE_LOCK.lock().await;
    let dir = engine_dir();
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Failed creating engine directory {}: {e}", dir.display()))?;

    let existing = get_engine_status();
    if existing.ready
        && (existing.source == "cloakbrowser"
            || existing.source == "chrome_for_testing"
            || existing.source == "chromium")
    {
        emit_progress(
            app,
            "ready",
            100,
            &match &existing.version {
                Some(v) => format!("Chrome for Testing {v} ready."),
                None => "Bundled CloakBrowser/Chromium engine ready.".to_string(),
            },
        );
        return Ok(existing);
    }

    let (download_url, resolved_cft_version) = match std::env::var("GLIDE_ENGINE_URL")
        .ok()
        .filter(|s| !s.trim().is_empty())
    {
        Some(custom) => (custom, None),
        None => match resolve_cft_stable_url(client).await {
            Some((ver, url)) => (url, Some(ver)),
            None => (default_chromium_url().to_string(), None),
        },
    };

    emit_progress(
        app,
        "downloading",
        5,
        &match &resolved_cft_version {
            Some(v) => format!("Downloading Chrome for Testing {v} ({})...", std::env::consts::OS),
            None => format!("Downloading {} Chromium engine...", std::env::consts::OS),
        },
    );

    let archive_path = dir.join("engine.zip");
    match download_archive(app, client, &download_url, &archive_path).await {
        Ok(()) => {
            emit_progress(
                app,
                "extracting",
                85,
                "Extracting browser engine archive...",
            );
            let extract_dir = dir.clone();
            let zip_path = archive_path.clone();
            let extract_res = tokio::task::spawn_blocking(move || -> Result<(), String> {
                let file =
                    File::open(&zip_path).map_err(|e| format!("Failed opening zip archive: {e}"))?;
                let mut archive = zip::ZipArchive::new(file)
                    .map_err(|e| format!("Invalid engine zip archive: {e}"))?;
                archive
                    .extract(&extract_dir)
                    .map_err(|e| format!("Failed extracting engine archive: {e}"))?;
                #[cfg(unix)]
                {
                    use std::os::unix::fs::PermissionsExt;
                    for bin_name in ["chrome", "chromium", "cloakbrowser", "chrome_crashpad_handler"] {
                        if let Some(p) = find_exe_recursive(&extract_dir, &[bin_name], 0) {
                            let _ = std::fs::set_permissions(&p, std::fs::Permissions::from_mode(0o755));
                        }
                    }
                }
                let _ = std::fs::remove_file(&zip_path);
                Ok(())
            })
            .await
            .map_err(|e| format!("Extraction join error: {e}"))?;

            if let Err(err) = extract_res {
                let fallback = get_engine_status();
                if fallback.ready {
                    emit_progress(
                        app,
                        "fallback",
                        100,
                        &format!("Extraction failed ({err}); using {}", fallback.source),
                    );
                    return Ok(fallback);
                }
                return Err(err);
            }

            if let Some(ver) = &resolved_cft_version {
                let _ = std::fs::write(dir.join("cft-version.txt"), ver);
            }
            let status = get_engine_status();
            emit_progress(app, "ready", 100, "Browser engine installed and verified.");
            Ok(status)
        }
        Err(err) => {
            let _ = std::fs::remove_file(&archive_path);
            let fallback = get_engine_status();
            if fallback.ready {
                emit_progress(
                    app,
                    "fallback",
                    100,
                    &format!(
                        "Offline or download error ({err}); falling back to {}.",
                        fallback.source
                    ),
                );
                return Ok(fallback);
            }
            emit_progress(
                app,
                "error",
                0,
                &format!("Engine unavailable and no system Edge/Chrome found: {err}"),
            );
            Ok(fallback)
        }
    }
}

async fn download_archive(
    app: Option<&AppHandle>,
    client: &reqwest::Client,
    url: &str,
    dest: &Path,
) -> Result<(), String> {
    let resp = client
        .get(url)
        .send()
        .await
        .map_err(|e| format!("HTTP request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("HTTP status {}", resp.status()));
    }

    let total = resp.content_length().unwrap_or(0);
    let mut downloaded: u64 = 0;
    let mut last_pct: u8 = 5;
    let mut file = File::create(dest).map_err(|e| format!("Failed creating archive file: {e}"))?;
    let mut stream = resp.bytes_stream();

    while let Some(chunk_res) = stream.next().await {
        let chunk = chunk_res.map_err(|e| format!("Stream read error: {e}"))?;
        file.write_all(&chunk)
            .map_err(|e| format!("Disk write error: {e}"))?;
        downloaded += chunk.len() as u64;

        if total > 0 {
            let pct = (5 + ((downloaded * 78) / total)).min(83) as u8;
            if pct >= last_pct + 5 {
                last_pct = pct;
                emit_progress(
                    app,
                    "downloading",
                    pct,
                    &format!(
                        "Downloading browser engine ({:.1} MB / {:.1} MB)...",
                        downloaded as f64 / 1_048_576.0,
                        total as f64 / 1_048_576.0
                    ),
                );
            }
        }
    }

    file.flush()
        .map_err(|e| format!("Failed flushing archive file: {e}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::parse_cft_download_url;

    #[test]
    fn parses_chrome_for_testing_stable_feed() {
        let sample = r#"{
            "channels": {
                "Stable": {
                    "version": "135.0.7049.42",
                    "downloads": {
                        "chrome": [
                            { "platform": "linux64", "url": "https://example.com/linux64.zip" },
                            { "platform": "mac-arm64", "url": "https://example.com/mac-arm64.zip" },
                            { "platform": "win64", "url": "https://example.com/win64.zip" }
                        ]
                    }
                }
            }
        }"#;
        assert_eq!(
            parse_cft_download_url(sample, "win64"),
            Some(("135.0.7049.42".to_string(), "https://example.com/win64.zip".to_string()))
        );
        assert_eq!(
            parse_cft_download_url(sample, "mac-arm64"),
            Some(("135.0.7049.42".to_string(), "https://example.com/mac-arm64.zip".to_string()))
        );
        assert_eq!(parse_cft_download_url(sample, "missing"), None);
    }
}
