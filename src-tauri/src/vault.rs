use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
use zeroize::{Zeroize, Zeroizing};

#[cfg(target_os = "windows")]
mod win_dpapi {
    use core::ffi::c_void;
    use windows::Win32::Foundation::{LocalFree, HLOCAL};
    use windows::Win32::Security::Cryptography::{
        CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
    };
    use zeroize::Zeroize;

    struct LocalBlobGuard {
        ptr: *mut u8,
        len: usize,
        zeroize_on_drop: bool,
    }

    impl Drop for LocalBlobGuard {
        fn drop(&mut self) {
            if !self.ptr.is_null() {
                unsafe {
                    if self.zeroize_on_drop && self.len > 0 {
                        let slice = core::slice::from_raw_parts_mut(self.ptr, self.len);
                        slice.zeroize();
                    }
                    let _ = LocalFree(HLOCAL(self.ptr as *mut c_void));
                }
            }
        }
    }

    pub fn protect(plaintext: &[u8]) -> Result<Vec<u8>, String> {
        let mut in_buf = plaintext.to_vec();
        let in_blob = CRYPT_INTEGER_BLOB {
            cbData: u32::try_from(in_buf.len()).map_err(|_| "Secret exceeds u32 length")?,
            pbData: in_buf.as_mut_ptr(),
        };
        let mut out_blob = CRYPT_INTEGER_BLOB::default();

        let res = unsafe {
            CryptProtectData(
                &in_blob,
                None,
                None,
                None,
                None,
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        };
        in_buf.zeroize();

        res.map_err(|e| format!("DPAPI CryptProtectData failed: {e}"))?;

        let _guard = LocalBlobGuard {
            ptr: out_blob.pbData,
            len: out_blob.cbData as usize,
            zeroize_on_drop: false,
        };

        let out_slice =
            unsafe { core::slice::from_raw_parts(out_blob.pbData, out_blob.cbData as usize) };
        Ok(out_slice.to_vec())
    }

    pub fn unprotect(ciphertext: &[u8]) -> Result<Vec<u8>, String> {
        let mut in_buf = ciphertext.to_vec();
        let in_blob = CRYPT_INTEGER_BLOB {
            cbData: u32::try_from(in_buf.len()).map_err(|_| "Ciphertext exceeds u32 length")?,
            pbData: in_buf.as_mut_ptr(),
        };
        let mut out_blob = CRYPT_INTEGER_BLOB::default();

        unsafe {
            CryptUnprotectData(
                &in_blob,
                None,
                None,
                None,
                None,
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut out_blob,
            )
        }
        .map_err(|e| format!("DPAPI CryptUnprotectData failed: {e}"))?;

        let _guard = LocalBlobGuard {
            ptr: out_blob.pbData,
            len: out_blob.cbData as usize,
            zeroize_on_drop: true,
        };

        let out_slice =
            unsafe { core::slice::from_raw_parts(out_blob.pbData, out_blob.cbData as usize) };
        Ok(out_slice.to_vec())
    }
}

#[cfg(not(target_os = "windows"))]
mod unix_vault {
    use base64::{engine::general_purpose::STANDARD as B64, Engine as _};
    use chacha20poly1305::aead::{Aead, KeyInit};
    use chacha20poly1305::{XChaCha20Poly1305, XNonce};
    use rand::RngCore;
    use zeroize::{Zeroize, Zeroizing};

    fn load_or_create_master_key() -> Result<Zeroizing<[u8; 32]>, String> {
        // Prefer OS native Keychain (macOS) / Secret Service (Linux)
        if let Ok(entry) = keyring::Entry::new("com.glide.browser", "vault-master-key") {
            if let Ok(secret_b64) = entry.get_password() {
                if let Ok(bytes) = B64.decode(secret_b64.trim()) {
                    if bytes.len() == 32 {
                        let mut key = Zeroizing::new([0u8; 32]);
                        key.copy_from_slice(&bytes);
                        return Ok(key);
                    }
                }
            }
            let mut key = Zeroizing::new([0u8; 32]);
            rand::rngs::OsRng.fill_bytes(&mut *key);
            let encoded = Zeroizing::new(B64.encode(&*key));
            if entry.set_password(&encoded).is_ok() {
                return Ok(key);
            }
        }

        // Headless Linux daemon fallback: 0600 machine-local key file
        let base = dirs_next::data_local_dir().unwrap_or_else(|| std::path::PathBuf::from("."));
        let dir = base.join("Glide");
        std::fs::create_dir_all(&dir).map_err(|e| format!("Failed creating vault dir: {e}"))?;
        let key_path = dir.join(".vault-key");
        if key_path.is_file() {
            let txt = Zeroizing::new(
                std::fs::read_to_string(&key_path)
                    .map_err(|e| format!("Failed reading keyfile: {e}"))?,
            );
            let bytes = B64
                .decode(txt.trim())
                .map_err(|e| format!("Invalid keyfile encoding: {e}"))?;
            if bytes.len() == 32 {
                let mut key = Zeroizing::new([0u8; 32]);
                key.copy_from_slice(&bytes);
                return Ok(key);
            }
        }
        let mut key = Zeroizing::new([0u8; 32]);
        rand::rngs::OsRng.fill_bytes(&mut *key);
        let encoded = Zeroizing::new(B64.encode(&*key));
        std::fs::write(&key_path, encoded.as_bytes())
            .map_err(|e| format!("Failed writing keyfile: {e}"))?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let _ = std::fs::set_permissions(&key_path, std::fs::Permissions::from_mode(0o600));
        }
        Ok(key)
    }

    pub fn protect(plaintext: &[u8]) -> Result<Vec<u8>, String> {
        let key = load_or_create_master_key()?;
        let cipher = XChaCha20Poly1305::new((&*key).into());
        let mut nonce_bytes = [0u8; 24];
        rand::rngs::OsRng.fill_bytes(&mut nonce_bytes);
        let nonce = XNonce::from_slice(&nonce_bytes);
        let mut ct = cipher
            .encrypt(nonce, plaintext)
            .map_err(|e| format!("Unix vault encrypt failed: {e}"))?;
        let mut out = Vec::with_capacity(24 + ct.len());
        out.extend_from_slice(&nonce_bytes);
        out.extend_from_slice(&ct);
        ct.zeroize();
        Ok(out)
    }

    pub fn unprotect(ciphertext: &[u8]) -> Result<Vec<u8>, String> {
        if ciphertext.len() < 25 {
            return Err("Invalid unix vault ciphertext length".to_string());
        }
        let key = load_or_create_master_key()?;
        let cipher = XChaCha20Poly1305::new((&*key).into());
        let nonce = XNonce::from_slice(&ciphertext[..24]);
        cipher
            .decrypt(nonce, &ciphertext[24..])
            .map_err(|e| format!("Unix vault decrypt failed: {e}"))
    }
}

pub fn protect_secret(plaintext: &str) -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        let cipher = win_dpapi::protect(plaintext.as_bytes())?;
        Ok(B64.encode(cipher))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let cipher = unix_vault::protect(plaintext.as_bytes())?;
        Ok(B64.encode(cipher))
    }
}

pub fn unprotect_secret(cipher_b64: &str) -> Result<Zeroizing<String>, String> {
    #[cfg(target_os = "windows")]
    {
        let cipher = B64
            .decode(cipher_b64.trim())
            .map_err(|e| format!("Invalid DPAPI base64 payload: {e}"))?;
        let mut raw = win_dpapi::unprotect(&cipher)?;
        let decoded = String::from_utf8(raw.clone())
            .map_err(|e| format!("DPAPI decrypted payload is not valid UTF-8: {e}"));
        raw.zeroize();
        Ok(Zeroizing::new(decoded?))
    }
    #[cfg(not(target_os = "windows"))]
    {
        let cipher = B64
            .decode(cipher_b64.trim())
            .map_err(|e| format!("Invalid vault base64 payload: {e}"))?;
        let mut raw = unix_vault::unprotect(&cipher)?;
        let decoded = String::from_utf8(raw.clone())
            .map_err(|e| format!("Decrypted payload is not valid UTF-8: {e}"));
        raw.zeroize();
        Ok(Zeroizing::new(decoded?))
    }
}

pub fn mask_secret(secret: &str) -> String {
    let trimmed = secret.trim();
    let chars: Vec<char> = trimmed.chars().collect();
    if chars.len() <= 4 {
        return "••••".to_string();
    }
    let tail: String = chars[chars.len() - 4..].iter().collect();
    let prefix: String = chars.iter().take(3).collect();
    format!("{prefix}••••{tail}")
}
