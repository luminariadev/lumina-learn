use academic_core::LlmConfig;
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use chrono_tz::Tz;

/// Runtime configuration read from the environment (see `.env.example`).
#[derive(Debug, Clone)]
pub struct EngineConfig {
    pub database_url: String,
    pub bind: String,
    /// Shared with lumina-api (ENGINE_INTERNAL_TOKEN) for `/internal/*` routes.
    pub internal_token: String,
    /// Shared with lumina-api (INTEGRATION_ENCRYPTION_KEY) for AES-256-GCM "v1:" secrets.
    pub encryption_key: [u8; 32],
    pub web_public_url: String,
    pub engine_public_url: String,
    pub timezone: Tz,
    /// Same variable names as academic-agent: ACADEMIC_LLM_API_BASE, ACADEMIC_LLM_API_KEY, ACADEMIC_LLM_MODEL.
    pub llm: LlmConfig,
    pub max_upload_bytes: usize,
}

impl EngineConfig {
    pub fn from_env() -> Result<Self, String> {
        Self::from_lookup(|key| std::env::var(key).ok())
    }

    pub fn from_lookup<F>(get: F) -> Result<Self, String>
    where
        F: Fn(&str) -> Option<String>,
    {
        let value = |key: &str| {
            get(key)
                .map(|v| v.trim().to_string())
                .filter(|v| !v.is_empty())
        };
        let required = |key: &str| value(key).ok_or_else(|| format!("{key} is required"));

        let database_url = required("DATABASE_URL")?;
        let internal_token = required("ENGINE_INTERNAL_TOKEN")?;
        if internal_token.len() < 32 {
            return Err("ENGINE_INTERNAL_TOKEN must be at least 32 characters".to_string());
        }
        let encryption_key = decode_key(&required("INTEGRATION_ENCRYPTION_KEY")?)?;

        let timezone = value("LUMINA_TIMEZONE")
            .unwrap_or_else(|| "Asia/Jakarta".to_string())
            .parse::<Tz>()
            .map_err(|_| "LUMINA_TIMEZONE must be a valid IANA timezone".to_string())?;

        let mut llm = LlmConfig {
            api_base: value("ACADEMIC_LLM_API_BASE").unwrap_or_default(),
            api_key: value("ACADEMIC_LLM_API_KEY").unwrap_or_default(),
            fallback_to_heuristic: true,
            ..LlmConfig::default()
        };
        if let Some(model) = value("ACADEMIC_LLM_MODEL") {
            llm.model = model;
        }

        Ok(Self {
            database_url,
            bind: value("ENGINE_BIND").unwrap_or_else(|| "127.0.0.1:8090".to_string()),
            internal_token,
            encryption_key,
            web_public_url: trim_url(
                value("WEB_PUBLIC_URL").unwrap_or_else(|| "http://localhost:5173".to_string()),
            ),
            engine_public_url: trim_url(
                value("ENGINE_PUBLIC_URL").unwrap_or_else(|| "http://127.0.0.1:8090".to_string()),
            ),
            timezone,
            llm,
            max_upload_bytes: value("ENGINE_MAX_UPLOAD_BYTES")
                .and_then(|v| v.parse().ok())
                .unwrap_or(16 * 1024 * 1024),
        })
    }
}

/// Decodes the base64 INTEGRATION_ENCRYPTION_KEY into exactly 32 bytes.
pub fn decode_key(encoded: &str) -> Result<[u8; 32], String> {
    let bytes = STANDARD
        .decode(encoded.trim())
        .map_err(|_| "INTEGRATION_ENCRYPTION_KEY must be base64".to_string())?;
    bytes
        .try_into()
        .map_err(|_| "INTEGRATION_ENCRYPTION_KEY must decode to exactly 32 bytes".to_string())
}

fn trim_url(raw: String) -> String {
    raw.trim().trim_end_matches('/').to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    fn base() -> HashMap<&'static str, String> {
        HashMap::from([
            ("DATABASE_URL", "postgres://u:p@localhost/db".to_string()),
            ("ENGINE_INTERNAL_TOKEN", "x".repeat(32)),
            (
                "INTEGRATION_ENCRYPTION_KEY",
                "AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=".to_string(),
            ),
            ("WEB_PUBLIC_URL", "https://app.lumina.test/".to_string()),
        ])
    }

    #[test]
    fn reads_required_values_and_defaults() {
        let env = base();
        let cfg = EngineConfig::from_lookup(|k| env.get(k).cloned()).unwrap();
        assert_eq!(cfg.web_public_url, "https://app.lumina.test");
        assert_eq!(cfg.bind, "127.0.0.1:8090");
        assert_eq!(cfg.timezone, chrono_tz::Asia::Jakarta);
        assert_eq!(cfg.encryption_key[31], 31);
        assert!(cfg.llm.api_base.is_empty());
    }

    #[test]
    fn rejects_short_tokens_and_bad_keys() {
        let mut env = base();
        env.insert("ENGINE_INTERNAL_TOKEN", "short".to_string());
        assert!(EngineConfig::from_lookup(|k| env.get(k).cloned()).is_err());

        let mut env = base();
        env.insert("INTEGRATION_ENCRYPTION_KEY", "dG9vLXNob3J0".to_string());
        assert!(EngineConfig::from_lookup(|k| env.get(k).cloned()).is_err());
    }
}
