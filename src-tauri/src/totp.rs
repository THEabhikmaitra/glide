use chrono::Utc;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;
use zeroize::Zeroizing;

fn decode_base32(input: &str) -> Result<Vec<u8>, String> {
    let cleaned: String = input
        .trim()
        .to_uppercase()
        .chars()
        .filter(|c| *c != ' ' && *c != '-' && *c != '=')
        .collect();

    if cleaned.is_empty() {
        return Err("Empty Base32 TOTP secret".to_string());
    }

    let mut out = Vec::with_capacity((cleaned.len() * 5) / 8);
    let mut buffer: u32 = 0;
    let mut bits_left: u8 = 0;

    for ch in cleaned.bytes() {
        let val = match ch {
            b'A'..=b'Z' => (ch - b'A') as u32,
            b'2'..=b'7' => (ch - b'2' + 26) as u32,
            _ => return Err(format!("Invalid Base32 character '{}'", ch as char)),
        };
        buffer = (buffer << 5) | val;
        bits_left += 5;
        if bits_left >= 8 {
            bits_left -= 8;
            out.push(((buffer >> bits_left) & 0xff) as u8);
        }
    }
    Ok(out)
}

fn extract_totp_seed(raw: &str) -> &str {
    let trimmed = raw.trim();
    if trimmed.to_lowercase().starts_with("otpauth://") {
        if let Some(q_idx) = trimmed.find('?') {
            for part in trimmed[q_idx + 1..].split('&') {
                if let Some(val) = part.strip_prefix("secret=").or_else(|| part.strip_prefix("SECRET=")) {
                    return val;
                }
            }
        }
    }
    trimmed
}

fn sha1(data: &[u8]) -> [u8; 20] {
    let mut msg = data.to_vec();
    let bit_len = (msg.len() as u64) * 8;
    msg.push(0x80);
    while (msg.len() % 64) != 56 {
        msg.push(0);
    }
    msg.extend_from_slice(&bit_len.to_be_bytes());

    let mut h0: u32 = 0x67452301;
    let mut h1: u32 = 0xEFCDAB89;
    let mut h2: u32 = 0x98BADCFE;
    let mut h3: u32 = 0x10325476;
    let mut h4: u32 = 0xC3D2E1F0;

    for chunk in msg.chunks_exact(64) {
        let mut w = [0u32; 80];
        for i in 0..16 {
            w[i] = u32::from_be_bytes([
                chunk[i * 4],
                chunk[i * 4 + 1],
                chunk[i * 4 + 2],
                chunk[i * 4 + 3],
            ]);
        }
        for i in 16..80 {
            w[i] = (w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16]).rotate_left(1);
        }

        let (mut a, mut b, mut c, mut d, mut e) = (h0, h1, h2, h3, h4);
        for (i, &wi) in w.iter().enumerate() {
            let (f, k) = match i {
                0..=19 => ((b & c) | ((!b) & d), 0x5A827999u32),
                20..=39 => (b ^ c ^ d, 0x6ED9EBA1u32),
                40..=59 => ((b & c) | (b & d) | (c & d), 0x8F1BBCDCu32),
                _ => (b ^ c ^ d, 0xCA62C1D6u32),
            };
            let temp = a
                .rotate_left(5)
                .wrapping_add(f)
                .wrapping_add(e)
                .wrapping_add(k)
                .wrapping_add(wi);
            e = d;
            d = c;
            c = b.rotate_left(30);
            b = a;
            a = temp;
        }

        h0 = h0.wrapping_add(a);
        h1 = h1.wrapping_add(b);
        h2 = h2.wrapping_add(c);
        h3 = h3.wrapping_add(d);
        h4 = h4.wrapping_add(e);
    }

    let mut digest = [0u8; 20];
    digest[0..4].copy_from_slice(&h0.to_be_bytes());
    digest[4..8].copy_from_slice(&h1.to_be_bytes());
    digest[8..12].copy_from_slice(&h2.to_be_bytes());
    digest[12..16].copy_from_slice(&h3.to_be_bytes());
    digest[16..20].copy_from_slice(&h4.to_be_bytes());
    digest
}

fn hmac_sha1(key: &[u8], data: &[u8]) -> [u8; 20] {
    let mut k_block = [0u8; 64];
    if key.len() > 64 {
        let hashed = sha1(key);
        k_block[..20].copy_from_slice(&hashed);
    } else {
        k_block[..key.len()].copy_from_slice(key);
    }

    let mut ipad = [0x36u8; 64];
    let mut opad = [0x5cu8; 64];
    for i in 0..64 {
        ipad[i] ^= k_block[i];
        opad[i] ^= k_block[i];
    }

    let mut inner = Vec::with_capacity(64 + data.len());
    inner.extend_from_slice(&ipad);
    inner.extend_from_slice(data);
    let inner_hash = sha1(&inner);

    let mut outer = Vec::with_capacity(64 + 20);
    outer.extend_from_slice(&opad);
    outer.extend_from_slice(&inner_hash);
    sha1(&outer)
}

pub fn generate_totp_at(secret_raw: &str, epoch_secs: u64) -> Result<String, String> {
    let seed = extract_totp_seed(secret_raw);
    let key = Zeroizing::new(decode_base32(seed)?);
    let counter = epoch_secs / 30;
    let hash = hmac_sha1(&key, &counter.to_be_bytes());

    let offset = (hash[19] & 0x0f) as usize;
    let binary = ((hash[offset] as u32 & 0x7f) << 24)
        | ((hash[offset + 1] as u32 & 0xff) << 16)
        | ((hash[offset + 2] as u32 & 0xff) << 8)
        | (hash[offset + 3] as u32 & 0xff);

    let otp = binary % 1_000_000;
    Ok(format!("{otp:06}"))
}

pub fn generate_totp(secret_raw: &str) -> Result<String, String> {
    let now_secs = Utc::now().timestamp().max(0) as u64;
    generate_totp_at(secret_raw, now_secs)
}

fn extract_six_digit_otp(body: &str) -> Option<String> {
    let bytes = body.as_bytes();
    for i in 0..bytes.len() {
        if i + 6 <= bytes.len() && bytes[i..i + 6].iter().all(|b| b.is_ascii_digit()) {
            let prev_ok = i == 0 || !bytes[i - 1].is_ascii_digit();
            let next_ok = i + 6 == bytes.len() || !bytes[i + 6].is_ascii_digit();
            if prev_ok && next_ok {
                return Some(body[i..i + 6].to_string());
            }
        }
    }
    None
}

pub async fn fetch_recent_email_otp(
    host: &str,
    port: u16,
    username: &str,
    password: &str,
    domain_hint: Option<&str>,
) -> Result<Option<String>, String> {
    let tcp = TcpStream::connect((host, port))
        .await
        .map_err(|e| format!("IMAP TCP connect to {host}:{port} failed: {e}"))?;
    let connector = tokio_native_tls::TlsConnector::from(
        native_tls::TlsConnector::new().map_err(|e| format!("TLS init error: {e}"))?,
    );
    let stream = connector
        .connect(host, tcp)
        .await
        .map_err(|e| format!("IMAP TLS handshake failed: {e}"))?;

    let (reader_half, mut writer) = tokio::io::split(stream);
    let mut lines = BufReader::new(reader_half).lines();

    let _ = lines.next_line().await; // Greeting

    let escaped_user = username.replace('"', "\\\"");
    let escaped_pass = password.replace('"', "\\\"");
    writer
        .write_all(format!("A1 LOGIN \"{escaped_user}\" \"{escaped_pass}\"\r\n").as_bytes())
        .await
        .map_err(|e| format!("IMAP LOGIN write failed: {e}"))?;
    writer.flush().await.ok();

    while let Ok(Some(line)) = lines.next_line().await {
        if line.starts_with("A1 ") {
            if !line.contains("OK") {
                return Err(format!("IMAP login rejected: {line}"));
            }
            break;
        }
    }

    writer
        .write_all(b"A2 SELECT INBOX\r\n")
        .await
        .map_err(|e| format!("IMAP SELECT failed: {e}"))?;
    writer.flush().await.ok();
    while let Ok(Some(line)) = lines.next_line().await {
        if line.starts_with("A2 ") {
            break;
        }
    }

    writer
        .write_all(b"A3 SEARCH ALL\r\n")
        .await
        .map_err(|e| format!("IMAP SEARCH failed: {e}"))?;
    writer.flush().await.ok();

    let mut ids: Vec<String> = Vec::new();
    while let Ok(Some(line)) = lines.next_line().await {
        if let Some(rest) = line.strip_prefix("* SEARCH") {
            ids = rest.split_whitespace().map(String::from).collect();
        }
        if line.starts_with("A3 ") {
            break;
        }
    }

    // Check most recent 5 messages in reverse order
    for seq in ids.iter().rev().take(5) {
        writer
            .write_all(format!("A4 FETCH {seq} BODY[TEXT]\r\n").as_bytes())
            .await
            .map_err(|e| format!("IMAP FETCH failed: {e}"))?;
        writer.flush().await.ok();

        let mut body_buf = String::new();
        while let Ok(Some(line)) = lines.next_line().await {
            if line.starts_with("A4 ") {
                break;
            }
            body_buf.push_str(&line);
            body_buf.push('\n');
        }

        if let Some(hint) = domain_hint.filter(|s| !s.trim().is_empty()) {
            let lower_hint = hint.to_lowercase();
            let base = lower_hint.split('.').next().unwrap_or(&lower_hint);
            if !body_buf.to_lowercase().contains(base) {
                continue;
            }
        }

        if let Some(code) = extract_six_digit_otp(&body_buf) {
            let _ = writer.write_all(b"A5 LOGOUT\r\n").await;
            return Ok(Some(code));
        }
    }

    let _ = writer.write_all(b"A5 LOGOUT\r\n").await;
    Ok(None)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rfc6238_sha1_vectors_and_otpauth_uri() {
        // RFC 6238 Appendix B secret: ASCII "12345678901234567890"
        let base32_secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        assert_eq!(generate_totp_at(base32_secret, 59).unwrap(), "287082");
        assert_eq!(generate_totp_at(base32_secret, 1_111_111_109).unwrap(), "081804");
        assert_eq!(
            generate_totp_at("otpauth://totp/Glide:bot?secret=gezd-gnbv-gy3t-qojq-gezd-gnbv-gy3t-qojq&issuer=Glide", 59).unwrap(),
            "287082"
        );
    }

    #[test]
    fn extracts_isolated_six_digit_otp_from_email() {
        assert_eq!(
            extract_six_digit_otp("Your verification code is 492018 (valid for 10 mins). Ref #12345678"),
            Some("492018".to_string())
        );
        assert_eq!(extract_six_digit_otp("No code here 12345"), None);
    }
}
