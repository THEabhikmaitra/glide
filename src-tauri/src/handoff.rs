use crate::db::{Database, HandoffRecord};
use chrono::Utc;
use serde::{Deserialize, Serialize};
use uuid::Uuid;

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ExportHandoffInput {
    pub run_id: String,
    pub profile_id: String,
    pub start_url: String,
    pub current_url: String,
    pub prompt: String,
    pub reason: String,
    pub state_json: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HandoffResumeContext {
    pub handoff: HandoffRecord,
    pub storage_state_path: String,
}

pub fn create_handoff(db: &Database, input: ExportHandoffInput) -> Result<HandoffRecord, String> {
    let id = format!("ho_{}", &Uuid::new_v4().simple().to_string()[..10]);
    let state_json = input
        .state_json
        .filter(|s| !s.trim().is_empty())
        .unwrap_or_else(|| r#"{"cookies":[],"origins":[]}"#.to_string());

    let rec = HandoffRecord {
        id,
        run_id: input.run_id,
        profile_id: input.profile_id,
        start_url: input.start_url,
        current_url: input.current_url,
        prompt: input.prompt,
        reason: input.reason,
        state_json,
        status: "pending".to_string(),
        created_at: Utc::now().to_rfc3339(),
    };

    db.save_handoff(&rec)?;
    let _ = db.append_audit(
        "handoff",
        "handoff_exported",
        &rec.id,
        Some(&format!("{} ({})", rec.reason, rec.current_url)),
    );
    Ok(rec)
}

pub fn prepare_local_resume(
    db: &Database,
    handoff_id: &str,
) -> Result<HandoffResumeContext, String> {
    let handoff = db
        .get_handoff(handoff_id)?
        .ok_or_else(|| format!("Handoff '{handoff_id}' not found"))?;

    let profile_dir = db.profile_dir(&handoff.profile_id);
    std::fs::create_dir_all(&profile_dir)
        .map_err(|e| format!("Failed creating profile dir for handoff: {e}"))?;

    let state_path = profile_dir.join(format!("handoff-{}.json", handoff.id));
    std::fs::write(&state_path, &handoff.state_json)
        .map_err(|e| format!("Failed writing handoff storageState: {e}"))?;

    db.update_handoff_status(&handoff.id, "resumed")?;
    let _ = db.append_audit(
        "handoff",
        "handoff_resumed_local",
        &handoff.id,
        Some(&handoff.current_url),
    );

    Ok(HandoffResumeContext {
        handoff,
        storage_state_path: state_path.to_string_lossy().to_string(),
    })
}
