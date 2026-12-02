//! `POST /internal/extract`: academic-core parse_document + extract_from_text for lumina-api (PRD 5.7).

use academic_core::{extract_from_text, parse_document, sanitize_filename};
use axum::extract::{Multipart, State};
use axum::http::HeaderMap;
use axum::Json;
use chrono_tz::Tz;
use serde_json::{json, Value};

use crate::auth::{bearer_token, internal_token_matches};
use crate::error::{AppError, AppResult};
use crate::events::{record, Channel, ClientMeta, EventRecord};
use crate::AppState;

pub async fn extract_document(
    State(state): State<AppState>,
    headers: HeaderMap,
    client: ClientMeta,
    multipart: Multipart,
) -> AppResult<Json<Value>> {
    if !internal_token_matches(&state.config.internal_token, bearer_token(&headers)) {
        return Err(AppError::Unauthorized(
            "invalid or missing internal token".to_string(),
        ));
    }

    let result = run(&state, multipart).await;

    let status = match &result {
        Ok(_) => 200,
        Err(err) => err.status().as_u16(),
    };
    let mut event = EventRecord::new(Channel::Extract, status, &client);
    event.items = usize::from(result.is_ok());
    event.error = result.as_ref().err().map(AppError::public_message);
    record(&state.pool, event).await;

    result.map(Json)
}

async fn run(state: &AppState, mut multipart: Multipart) -> AppResult<Value> {
    let mut file: Option<(String, Vec<u8>)> = None;
    let mut timezone: Option<String> = None;
    let mut heuristic = false;

    while let Some(field) = multipart
        .next_field()
        .await
        .map_err(|e| AppError::BadRequest(format!("invalid multipart payload: {e}")))?
    {
        match field.name() {
            Some("file") => {
                let name = field
                    .file_name()
                    .map(str::to_string)
                    .ok_or_else(|| AppError::BadRequest("missing uploaded filename".to_string()))?;
                let data = field
                    .bytes()
                    .await
                    .map_err(|e| AppError::BadRequest(format!("failed reading upload: {e}")))?;
                if data.len() > state.config.max_upload_bytes {
                    return Err(AppError::Unprocessable(format!(
                        "file exceeds {} bytes",
                        state.config.max_upload_bytes
                    )));
                }
                file = Some((name, data.to_vec()));
            }
            Some("timezone") => {
                timezone = field.text().await.ok();
            }
            Some("heuristic") => {
                let raw = field.text().await.unwrap_or_default();
                heuristic = matches!(
                    raw.trim().to_ascii_lowercase().as_str(),
                    "true" | "1" | "yes"
                );
            }
            _ => {}
        }
    }

    let (raw_name, data) =
        file.ok_or_else(|| AppError::BadRequest("multipart field 'file' is required".to_string()))?;
    let clean_name = sanitize_filename(&raw_name)?;
    let tz: Tz = timezone
        .as_deref()
        .and_then(|t| t.trim().parse().ok())
        .unwrap_or(state.config.timezone);

    // The temp dir lives until the end of this function and is removed on drop.
    let dir = tempfile::tempdir()?;
    let path = dir.path().join(&clean_name);
    tokio::fs::write(&path, &data).await?;

    let parsed = tokio::task::spawn_blocking(move || parse_document(&path))
        .await
        .map_err(|e| AppError::Internal(format!("parser task failed: {e}")))??;

    let extraction = extract_from_text(
        &state.config.llm,
        &parsed.content,
        &parsed.file_name,
        tz,
        heuristic,
    )
    .await?;

    Ok(json!({
        "document": {
            "file_name": parsed.file_name,
            "extension": parsed.extension,
            "file_size": parsed.file_size,
            "char_count": parsed.char_count,
            "word_count": parsed.word_count,
            "content_hash": parsed.content_hash,
        },
        "extraction": extraction,
    }))
}
