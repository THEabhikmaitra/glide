use crate::db::{
    Database, Profile, SaveCredentialInput, TaskRecord, UpsertProfileInput, UpsertWorkflowInput,
    Workflow,
};
use crate::memory;
use argon2::Argon2;
use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use chacha20poly1305::aead::{Aead, KeyInit};
use chacha20poly1305::{XChaCha20Poly1305, XNonce};
use chrono::Utc;
use rand::RngCore;
use serde::{Deserialize, Serialize};
use zeroize::{Zeroize, Zeroizing};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncEnvelope {
    pub version: u8,
    pub kdf: String,
    pub cipher: String,
    pub salt_b64: String,
    pub nonce_b64: String,
    pub ciphertext_b64: String,
    pub exported_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SyncPlaintextPayload {
    profiles: Vec<Profile>,
    workflows: Vec<Workflow>,
    credentials: Vec<SyncCredentialEntry>,
    memories: Vec<SyncMemoryEntry>,
    #[serde(default)]
    tasks: Vec<TaskRecord>,
}

fn default_sync_access_policy() -> String {
    "allow".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SyncCredentialEntry {
    id: Option<String>,
    domain: String,
    username: String,
    password: String,
    label: Option<String>,
    #[serde(default = "default_sync_access_policy")]
    access_policy: String,
    #[serde(default)]
    totp_secret: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct SyncMemoryEntry {
    scope: String,
    content: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncImportSummary {
    pub profiles_merged: usize,
    pub workflows_merged: usize,
    pub credentials_merged: usize,
    pub memories_merged: usize,
    pub tasks_merged: usize,
}

fn derive_key(passphrase: &str, salt: &[u8; 16]) -> Result<Zeroizing<[u8; 32]>, String> {
    if passphrase.trim().len() < 8 {
        return Err("Sync passphrase must be at least 8 characters".to_string());
    }
    let mut key = Zeroizing::new([0u8; 32]);
    Argon2::default()
        .hash_password_into(passphrase.as_bytes(), salt, &mut *key)
        .map_err(|e| format!("Argon2id key derivation failed: {e}"))?;
    Ok(key)
}

pub fn encrypt_payload_json(json_bytes: &[u8], passphrase: &str) -> Result<SyncEnvelope, String> {
    let mut salt = [0u8; 16];
    let mut nonce_bytes = [0u8; 24];
    rand::rngs::OsRng.fill_bytes(&mut salt);
    rand::rngs::OsRng.fill_bytes(&mut nonce_bytes);

    let key = derive_key(passphrase, &salt)?;
    let cipher = XChaCha20Poly1305::new((&*key).into());
    let nonce = XNonce::from_slice(&nonce_bytes);
    let mut ct = cipher
        .encrypt(nonce, json_bytes)
        .map_err(|e| format!("Sync AEAD encryption failed: {e}"))?;

    let envelope = SyncEnvelope {
        version: 1,
        kdf: "argon2id".to_string(),
        cipher: "xchacha20poly1305".to_string(),
        salt_b64: B64.encode(salt),
        nonce_b64: B64.encode(nonce_bytes),
        ciphertext_b64: B64.encode(&ct),
        exported_at: Utc::now().to_rfc3339(),
    };
    ct.zeroize();
    Ok(envelope)
}

pub fn decrypt_envelope_json(
    envelope: &SyncEnvelope,
    passphrase: &str,
) -> Result<Zeroizing<Vec<u8>>, String> {
    let salt_vec = B64
        .decode(envelope.salt_b64.trim())
        .map_err(|e| format!("Invalid sync salt: {e}"))?;
    let salt: [u8; 16] = salt_vec
        .try_into()
        .map_err(|_| "Sync salt must be 16 bytes".to_string())?;

    let nonce_vec = B64
        .decode(envelope.nonce_b64.trim())
        .map_err(|e| format!("Invalid sync nonce: {e}"))?;
    let nonce_bytes: [u8; 24] = nonce_vec
        .try_into()
        .map_err(|_| "Sync nonce must be 24 bytes".to_string())?;

    let ct = B64
        .decode(envelope.ciphertext_b64.trim())
        .map_err(|e| format!("Invalid sync ciphertext: {e}"))?;

    let key = derive_key(passphrase, &salt)?;
    let cipher = XChaCha20Poly1305::new((&*key).into());
    let plain = cipher
        .decrypt(XNonce::from_slice(&nonce_bytes), ct.as_slice())
        .map_err(|_| "Sync decryption failed: wrong passphrase or corrupted bundle".to_string())?;

    Ok(Zeroizing::new(plain))
}

pub fn export_e2ee_bundle(
    db: &Database,
    passphrase: &str,
    target_path: Option<&str>,
) -> Result<String, String> {
    let profiles = db.list_profiles()?;
    let workflows = db.list_workflows()?;
    let creds = db
        .export_credentials_for_sync()?
        .into_iter()
        .map(|c| SyncCredentialEntry {
            id: c.id,
            domain: c.domain,
            username: c.username,
            password: c.password,
            label: c.label,
            access_policy: c.access_policy,
            totp_secret: c.totp_secret,
        })
        .collect();

    let memories_index = db.list_memories()?;
    let mut memories = Vec::new();
    for item in memories_index {
        if let Ok(content) = memory::read_memory(&item.scope) {
            memories.push(SyncMemoryEntry {
                scope: item.scope,
                content,
            });
        }
    }

    let tasks = db.list_tasks().unwrap_or_default();

    let payload = SyncPlaintextPayload {
        profiles,
        workflows,
        credentials: creds,
        memories,
        tasks,
    };

    let mut plain_bytes = Zeroizing::new(
        serde_json::to_vec(&payload)
            .map_err(|e| format!("Failed serializing sync payload: {e}"))?,
    );
    let envelope = encrypt_payload_json(&plain_bytes, passphrase)?;
    plain_bytes.zeroize();

    let json_text = serde_json::to_string_pretty(&envelope)
        .map_err(|e| format!("Failed serializing sync envelope: {e}"))?;

    if let Some(path) = target_path.map(str::trim).filter(|p| !p.is_empty()) {
        std::fs::write(path, &json_text)
            .map_err(|e| format!("Failed writing sync bundle to {path}: {e}"))?;
    }

    Ok(json_text)
}

pub fn import_e2ee_bundle(
    db: &Database,
    bundle_json: &str,
    passphrase: &str,
) -> Result<SyncImportSummary, String> {
    let envelope: SyncEnvelope = serde_json::from_str(bundle_json)
        .map_err(|e| format!("Invalid sync bundle JSON: {e}"))?;
    let plain_bytes = decrypt_envelope_json(&envelope, passphrase)?;
    let payload: SyncPlaintextPayload = serde_json::from_slice(&plain_bytes)
        .map_err(|e| format!("Invalid decrypted sync payload: {e}"))?;

    let mut profiles_merged = 0;
    for p in payload.profiles {
        db.upsert_profile(UpsertProfileInput {
            id: Some(p.id),
            name: p.name,
            proxy_url: p.proxy_url,
            headless: p.headless,
            hidden_desktop: p.hidden_desktop,
            user_agent: p.user_agent,
            safety_mode: p.safety_mode,
            graphics_mode: p.graphics_mode,
        })?;
        profiles_merged += 1;
    }

    let mut workflows_merged = 0;
    for w in payload.workflows {
        db.upsert_workflow(UpsertWorkflowInput {
            id: Some(w.id),
            name: w.name,
            prompt: w.prompt,
            profile_id: w.profile_id,
            start_url: w.start_url,
            cached_js_script: w.cached_js_script,
            captured_api_json: w.captured_api_json,
            cron_schedule: w.cron_schedule,
            enabled: w.enabled,
            safety_mode: w.safety_mode,
        })?;
        workflows_merged += 1;
    }

    let mut credentials_merged = 0;
    for c in payload.credentials {
        db.save_credential(SaveCredentialInput {
            id: c.id,
            domain: c.domain,
            username: c.username,
            password: c.password,
            label: c.label,
            access_policy: c.access_policy,
            totp_secret: c.totp_secret,
        })?;
        credentials_merged += 1;
    }

    let mut memories_merged = 0;
    for m in payload.memories {
        let _ = memory::write_memory(db, &m.scope, &m.content)?;
        memories_merged += 1;
    }

    let mut tasks_merged = 0;
    for t in payload.tasks {
        let _ = db.upsert_task(t)?;
        tasks_merged += 1;
    }

    let _ = db.append_audit(
        "e2ee_sync",
        "sync_import_vault",
        "bundle",
        Some(&format!(
            "Merged {profiles_merged} profiles, {workflows_merged} routines, {credentials_merged} creds, {memories_merged} memories, {tasks_merged} tasks"
        )),
    );

    Ok(SyncImportSummary {
        profiles_merged,
        workflows_merged,
        credentials_merged,
        memories_merged,
        tasks_merged,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_e2ee_sync_and_reject_bad_passphrase() {
        let secret_json = br#"{"profiles":[{"id":"default"}],"tokens":"super-secret"}"#;
        let env = encrypt_payload_json(secret_json, "correct-horse-battery").unwrap();
        assert_eq!(env.kdf, "argon2id");
        assert_eq!(env.cipher, "xchacha20poly1305");

        let decrypted = decrypt_envelope_json(&env, "correct-horse-battery").unwrap();
        assert_eq!(&*decrypted, secret_json);

        let err = decrypt_envelope_json(&env, "wrong-passphrase").unwrap_err();
        assert!(err.contains("wrong passphrase"));
    }
}
