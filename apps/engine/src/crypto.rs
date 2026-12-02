//! AES-256-GCM envelope shared with lumina-api (`App\Services\IntegrationCrypto`).
//!
//! Format: `"v1:" + base64(nonce[12] || ciphertext || tag[16])`, no associated data.

use aes_gcm::aead::{Aead, AeadCore, KeyInit, OsRng};
use aes_gcm::{Aes256Gcm, Nonce};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;

const PREFIX: &str = "v1:";
const NONCE_LEN: usize = 12;
const TAG_LEN: usize = 16;

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum CryptoError {
    #[error("unsupported ciphertext version")]
    Version,
    #[error("malformed ciphertext")]
    Malformed,
    #[error("ciphertext authentication failed")]
    Authentication,
}

pub fn decrypt(key: &[u8; 32], payload: &str) -> Result<String, CryptoError> {
    let encoded = payload.strip_prefix(PREFIX).ok_or(CryptoError::Version)?;
    let raw = STANDARD
        .decode(encoded)
        .map_err(|_| CryptoError::Malformed)?;
    if raw.len() < NONCE_LEN + TAG_LEN {
        return Err(CryptoError::Malformed);
    }
    let (nonce, ciphertext_and_tag) = raw.split_at(NONCE_LEN);
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|_| CryptoError::Malformed)?;
    let plaintext = cipher
        .decrypt(Nonce::from_slice(nonce), ciphertext_and_tag)
        .map_err(|_| CryptoError::Authentication)?;
    String::from_utf8(plaintext).map_err(|_| CryptoError::Malformed)
}

pub fn encrypt(key: &[u8; 32], plaintext: &str) -> Result<String, CryptoError> {
    let nonce = Aes256Gcm::generate_nonce(&mut OsRng);
    let mut fixed = [0u8; NONCE_LEN];
    fixed.copy_from_slice(nonce.as_slice());
    encrypt_with_nonce(key, plaintext, &fixed)
}

/// Deterministic variant used for cross-language test vectors.
pub fn encrypt_with_nonce(
    key: &[u8; 32],
    plaintext: &str,
    nonce: &[u8; NONCE_LEN],
) -> Result<String, CryptoError> {
    let cipher = Aes256Gcm::new_from_slice(key).map_err(|_| CryptoError::Malformed)?;
    let ciphertext = cipher
        .encrypt(Nonce::from_slice(nonce), plaintext.as_bytes())
        .map_err(|_| CryptoError::Malformed)?;
    let mut out = Vec::with_capacity(NONCE_LEN + ciphertext.len());
    out.extend_from_slice(nonce);
    out.extend_from_slice(&ciphertext);
    Ok(format!("{PREFIX}{}", STANDARD.encode(out)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::decode_key;
    use serde_json::Value;

    fn vectors() -> Value {
        serde_json::from_str(include_str!("../tests/fixtures/crypto_vectors.json")).unwrap()
    }

    #[test]
    fn decrypts_and_reproduces_php_vectors() {
        let v = vectors();
        let key = decode_key(v["key_b64"].as_str().unwrap()).unwrap();
        for vector in v["aes_gcm"].as_array().unwrap() {
            let plaintext = vector["plaintext"].as_str().unwrap();
            let ciphertext = vector["ciphertext"].as_str().unwrap();
            assert_eq!(decrypt(&key, ciphertext).unwrap(), plaintext);

            let nonce: [u8; 12] = hex::decode(vector["nonce_hex"].as_str().unwrap())
                .unwrap()
                .try_into()
                .unwrap();
            assert_eq!(
                encrypt_with_nonce(&key, plaintext, &nonce).unwrap(),
                ciphertext
            );
        }
    }

    #[test]
    fn round_trip_and_tamper_detection() {
        let key = [7u8; 32];
        let sealed = encrypt(&key, "agent-secret-token").unwrap();
        assert_eq!(decrypt(&key, &sealed).unwrap(), "agent-secret-token");

        let mut raw = STANDARD.decode(&sealed[3..]).unwrap();
        raw[14] ^= 0x01;
        let tampered = format!("v1:{}", STANDARD.encode(raw));
        assert_eq!(decrypt(&key, &tampered), Err(CryptoError::Authentication));
        assert_eq!(decrypt(&key, "v2:abc"), Err(CryptoError::Version));
        assert_eq!(decrypt(&key, "v1:AAAA"), Err(CryptoError::Malformed));
    }
}
