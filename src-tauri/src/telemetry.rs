use crate::db::{AppSettings, Database};
use chrono::Utc;
use reqwest::Client;
use serde::{Deserialize, Serialize};
use serde_json::json;

pub const CURRENT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateCheckResult {
    pub current_version: String,
    pub latest_version: String,
    pub update_available: bool,
    pub release_notes: String,
    pub download_url: String,
    pub pub_date: Option<String>,
    pub checked_at: String,
}

#[derive(Debug, Clone, Deserialize)]
struct UpdateManifest {
    version: String,
    #[serde(default)]
    notes: String,
    #[serde(default)]
    pub_date: Option<String>,
    #[serde(default)]
    download_url: String,
    #[serde(default)]
    url: String,
    #[serde(default)]
    platforms: serde_json::Value,
}

pub fn parse_semver_tuple(raw: &str) -> (u64, u64, u64) {
    let clean = raw
        .trim()
        .trim_start_matches('v')
        .split(['-', '+'])
        .next()
        .unwrap_or("0.0.0");
    let mut parts = clean.split('.').map(|s| s.parse::<u64>().unwrap_or(0));
    (
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
        parts.next().unwrap_or(0),
    )
}

pub fn is_newer_version(current: &str, latest: &str) -> bool {
    parse_semver_tuple(latest) > parse_semver_tuple(current)
}

pub async fn check_for_updates(
    http: &Client,
    feed_url: &str,
) -> Result<UpdateCheckResult, String> {
    let trimmed = feed_url.trim();
    if trimmed.is_empty() {
        return Err("Update feed URL is not configured".to_string());
    }

    let sep = if trimmed.contains('?') { '&' } else { '?' };
    let url = format!(
        "{trimmed}{sep}current={CURRENT_VERSION}&os={}&arch={}",
        std::env::consts::OS,
        std::env::consts::ARCH
    );

    let resp = http
        .get(&url)
        .timeout(std::time::Duration::from_secs(6))
        .send()
        .await
        .map_err(|e| format!("Update check request failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Update server returned HTTP {}", resp.status()));
    }

    let manifest: UpdateManifest = resp
        .json()
        .await
        .map_err(|e| format!("Invalid update manifest JSON: {e}"))?;

    let arch_key = if cfg!(target_arch = "aarch64") {
        "windows-aarch64"
    } else {
        "windows-x86_64"
    };
    let platform_url = manifest
        .platforms
        .get(arch_key)
        .and_then(|p| p.get("url"))
        .and_then(|u| u.as_str())
        .unwrap_or("");

    let download_url = if !platform_url.is_empty() {
        platform_url.to_string()
    } else if !manifest.download_url.is_empty() {
        manifest.download_url
    } else if !manifest.url.is_empty() {
        manifest.url
    } else {
        "https://glide.zelmu.com/download".to_string()
    };

    Ok(UpdateCheckResult {
        current_version: CURRENT_VERSION.to_string(),
        latest_version: manifest.version.clone(),
        update_available: is_newer_version(CURRENT_VERSION, &manifest.version),
        release_notes: manifest.notes,
        download_url,
        pub_date: manifest.pub_date,
        checked_at: Utc::now().to_rfc3339(),
    })
}

fn clean_base_endpoint(settings: &AppSettings) -> Result<String, String> {
    let ep = settings.telemetry_endpoint.trim().trim_end_matches('/');
    if ep.is_empty() {
        return Err("Telemetry endpoint URL is empty".to_string());
    }
    Ok(ep.to_string())
}

pub async fn send_anonymous_ping(
    http: &Client,
    db: &Database,
    timezone: &str,
    os_locale: &str,
) -> Result<bool, String> {
    let settings = db.get_app_settings()?;
    if !settings.telemetry_enabled {
        return Ok(false);
    }

    let endpoint = clean_base_endpoint(&settings)?;
    let metrics = db.get_metrics()?;

    let payload = json!({
        "installId": settings.install_id,
        "appVersion": CURRENT_VERSION,
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "osLocale": os_locale,
        "timezone": timezone,
        "userRegion": settings.user_region,
        "userRoleSegment": settings.user_role_segment,
        "teamSizeBucket": settings.team_size_bucket,
        "primaryUseCase": settings.primary_use_case,
        "tokensSaved": metrics.total_tokens_saved,
        "zeroTokenRuns": metrics.total_zero_token_runs,
        "activeProfiles": metrics.total_profiles,
        "activeRoutines": metrics.total_workflows,
    });

    let resp = http
        .post(format!("{endpoint}/ping"))
        .json(&payload)
        .timeout(std::time::Duration::from_secs(5))
        .send()
        .await
        .map_err(|e| format!("Telemetry ping failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Telemetry ping HTTP {}", resp.status()));
    }
    Ok(true)
}

pub async fn submit_feedback(
    http: &Client,
    db: &Database,
    category: &str,
    message: &str,
    timezone: &str,
    os_locale: &str,
) -> Result<String, String> {
    let trimmed = message.trim();
    if trimmed.is_empty() {
        return Err("Feedback message cannot be empty".to_string());
    }

    let settings = db.get_app_settings()?;
    let _ = db.append_audit(
        "ui",
        "feedback_submitted",
        category,
        Some(&trimmed.chars().take(120).collect::<String>()),
    );

    let endpoint = clean_base_endpoint(&settings)?;
    let payload = json!({
        "installId": settings.install_id,
        "category": category,
        "message": trimmed,
        "appVersion": CURRENT_VERSION,
        "os": std::env::consts::OS,
        "arch": std::env::consts::ARCH,
        "osLocale": os_locale,
        "timezone": timezone,
        "userRegion": settings.user_region,
        "userRoleSegment": settings.user_role_segment,
        "teamSizeBucket": settings.team_size_bucket,
    });

    match http
        .post(format!("{endpoint}/feedback"))
        .json(&payload)
        .timeout(std::time::Duration::from_secs(6))
        .send()
        .await
    {
        Ok(resp) if resp.status().is_success() => Ok("Feedback sent to Glide team.".to_string()),
        Ok(resp) => Ok(format!(
            "Saved locally in audit log (fleet server HTTP {}).",
            resp.status()
        )),
        Err(_) => Ok("Saved locally in audit log (fleet endpoint unreachable offline).".to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn semver_comparison_handles_prefixes_and_bumps() {
        assert!(is_newer_version("0.1.0", "0.2.0"));
        assert!(is_newer_version("0.1.0", "v0.1.1"));
        assert!(!is_newer_version("0.2.0", "0.2.0"));
        assert!(!is_newer_version("0.2.0", "0.1.9"));
        assert!(is_newer_version("0.9.9", "1.0.0"));
    }
}
