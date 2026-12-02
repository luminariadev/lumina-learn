//! Token authentication. lumina-api stores only `sha256(token)` as lowercase hex.

use axum::http::header::AUTHORIZATION;
use axum::http::HeaderMap;
use sha2::{Digest, Sha256};
use sqlx::{FromRow, PgPool};
use subtle::ConstantTimeEq;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TokenType {
    /// academic-agent `kind = "ics_feed"`
    CalendarFeed,
    /// academic-agent `kind = "canvas_api"` and `kind = "moodle_api"`
    LmsApi,
}

impl TokenType {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::CalendarFeed => "calendar_feed",
            Self::LmsApi => "lms_api",
        }
    }
}

#[derive(Debug, Clone, FromRow)]
pub struct TokenOwner {
    pub token_id: i64,
    pub user_id: i64,
}

/// Same digest as PHP `hash('sha256', $token)`.
pub fn hash_token(token: &str) -> String {
    hex::encode(Sha256::digest(token.trim().as_bytes()))
}

pub async fn find_token(
    pool: &PgPool,
    plaintext: &str,
    token_type: TokenType,
) -> Result<Option<TokenOwner>, sqlx::Error> {
    let plaintext = plaintext.trim();
    if plaintext.is_empty() || plaintext.len() > 128 {
        return Ok(None);
    }

    sqlx::query_as::<_, TokenOwner>(
        "SELECT id AS token_id, user_id FROM integration_tokens \
         WHERE token_hash = $1 AND type = $2 AND revoked_at IS NULL \
         AND (expires_at IS NULL OR expires_at > now())",
    )
    .bind(hash_token(plaintext))
    .bind(token_type.as_str())
    .fetch_optional(pool)
    .await
}

pub async fn touch_token(
    pool: &PgPool,
    token_id: i64,
    ip: Option<&str>,
) -> Result<(), sqlx::Error> {
    sqlx::query(
        "UPDATE integration_tokens SET last_used_at = now(), last_used_ip = $2 WHERE id = $1",
    )
    .bind(token_id)
    .bind(ip)
    .execute(pool)
    .await?;
    Ok(())
}

/// Extracts the token from `Authorization: Bearer <token>` (scheme is case-insensitive).
pub fn bearer_token(headers: &HeaderMap) -> Option<&str> {
    let value = headers.get(AUTHORIZATION)?.to_str().ok()?;
    let (scheme, token) = value.trim().split_once(' ')?;
    scheme
        .eq_ignore_ascii_case("bearer")
        .then(|| token.trim())
        .filter(|t| !t.is_empty())
}

/// Constant-time comparison of the ENGINE_INTERNAL_TOKEN.
pub fn internal_token_matches(expected: &str, provided: Option<&str>) -> bool {
    match provided {
        Some(token) if !expected.is_empty() => token.as_bytes().ct_eq(expected.as_bytes()).into(),
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::http::HeaderValue;

    #[test]
    fn matches_php_sha256_vectors() {
        let v: serde_json::Value =
            serde_json::from_str(include_str!("../tests/fixtures/crypto_vectors.json")).unwrap();
        for vector in v["sha256"].as_array().unwrap() {
            assert_eq!(
                hash_token(vector["token"].as_str().unwrap()),
                vector["hash"].as_str().unwrap()
            );
        }
    }

    #[test]
    fn parses_bearer_tokens_and_compares_in_constant_time() {
        let mut headers = HeaderMap::new();
        headers.insert(AUTHORIZATION, HeaderValue::from_static("bearer ll_lms_abc"));
        assert_eq!(bearer_token(&headers), Some("ll_lms_abc"));

        headers.insert(AUTHORIZATION, HeaderValue::from_static("Basic abc"));
        assert_eq!(bearer_token(&headers), None);

        assert!(internal_token_matches("secret-token", Some("secret-token")));
        assert!(!internal_token_matches(
            "secret-token",
            Some("secret-tokem")
        ));
        assert!(!internal_token_matches("secret-token", None));
        assert!(!internal_token_matches("", Some("")));
    }
}
