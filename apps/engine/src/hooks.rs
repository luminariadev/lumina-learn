//! `POST /hooks/academic-agent/{connection}` receives academic-agent `[n8n]` webhooks (PRD 5.5).
//!
//! academic-agent signs the raw body with `X-Academic-Signature: sha256=<hex>`; the signature is
//! verified with `academic_core::verify_hmac_sha256`, the exact function academic-agent ships.

use academic_core::{verify_hmac_sha256, TaskRecord};
use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use serde_json::{json, Value};
use sqlx::FromRow;
use uuid::Uuid;

use crate::crypto;
use crate::error::{AppError, AppResult};
use crate::events::{record, truncate, Channel, ClientMeta, EventRecord};
use crate::AppState;

pub const SIGNATURE_HEADER: &str = "x-academic-signature";
pub const SUPPORTED_EVENT: &str = "new_academic_task";

#[derive(Debug, FromRow)]
struct Connection {
    id: i64,
    user_id: i64,
    webhook_secret_enc: String,
}

pub async fn academic_agent_webhook(
    State(state): State<AppState>,
    Path(connection): Path<String>,
    headers: HeaderMap,
    client: ClientMeta,
    body: Bytes,
) -> AppResult<Response> {
    let Ok(connection_uuid) = Uuid::parse_str(connection.trim()) else {
        return Err(AppError::NotFound("unknown webhook connection".to_string()));
    };

    let Some(conn) = sqlx::query_as::<_, Connection>(
        "SELECT id, user_id, webhook_secret_enc FROM agent_connections WHERE uuid = $1",
    )
    .bind(connection_uuid)
    .fetch_optional(&state.pool)
    .await?
    else {
        return Err(AppError::NotFound("unknown webhook connection".to_string()));
    };

    let secret = crypto::decrypt(&state.config.encryption_key, &conn.webhook_secret_enc)
        .map_err(|e| AppError::Internal(format!("cannot decrypt webhook secret: {e}")))?;

    let signature = headers
        .get(SIGNATURE_HEADER)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");

    if !verify_hmac_sha256(&secret, &body, signature) {
        finish(
            &state,
            &conn,
            &client,
            401,
            0,
            Some("invalid or missing X-Academic-Signature"),
        )
        .await;
        return Err(AppError::Unauthorized(
            "invalid or missing X-Academic-Signature".to_string(),
        ));
    }

    let payload: Value = match serde_json::from_slice(&body) {
        Ok(v) => v,
        Err(e) => {
            finish(&state, &conn, &client, 400, 0, Some("invalid JSON payload")).await;
            return Err(AppError::BadRequest(format!("invalid JSON payload: {e}")));
        }
    };

    if payload.get("event").and_then(Value::as_str) != Some(SUPPORTED_EVENT) {
        finish(&state, &conn, &client, 202, 0, None).await;
        return Ok((
            StatusCode::ACCEPTED,
            Json(json!({ "accepted": false, "ignored": "unknown_event" })),
        )
            .into_response());
    }

    let task: TaskRecord = match payload.get("task").cloned().map(serde_json::from_value) {
        Some(Ok(task)) => task,
        _ => {
            finish(&state, &conn, &client, 400, 0, Some("invalid task payload")).await;
            return Err(AppError::BadRequest(
                "payload.task is not a valid academic-agent TaskRecord".to_string(),
            ));
        }
    };

    let external_id = i64::try_from(task.id)
        .map_err(|_| AppError::BadRequest("task.id is out of range".to_string()))?;

    let assignment_id = match lumina_assignment_uuid(&task, &state.config.web_public_url) {
        Some(uuid) => {
            sqlx::query_scalar::<_, i64>("SELECT id FROM assignments WHERE uuid = $1")
                .bind(uuid)
                .fetch_optional(&state.pool)
                .await?
        }
        None => None,
    };
    let origin = if assignment_id.is_some() {
        "lumina"
    } else {
        "agent"
    };

    let kind = serde_json::to_value(task.kind)
        .ok()
        .and_then(|v| v.as_str().map(str::to_string))
        .unwrap_or_else(|| "general".to_string());

    let agent_task_uuid: Uuid = sqlx::query_scalar(
        r#"
        INSERT INTO agent_tasks
            (uuid, user_id, agent_connection_id, external_id, origin, assignment_id, title, course,
             kind, priority, status, deadline_raw, deadline_utc, summary, subtasks, subtasks_done,
             deliverables, google_calendar_url, extractor, payload, received_at, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, now(), now(), now())
        ON CONFLICT (agent_connection_id, external_id) DO UPDATE SET
            origin = EXCLUDED.origin,
            assignment_id = EXCLUDED.assignment_id,
            title = EXCLUDED.title,
            course = EXCLUDED.course,
            kind = EXCLUDED.kind,
            priority = EXCLUDED.priority,
            status = EXCLUDED.status,
            deadline_raw = EXCLUDED.deadline_raw,
            deadline_utc = EXCLUDED.deadline_utc,
            summary = EXCLUDED.summary,
            subtasks = EXCLUDED.subtasks,
            subtasks_done = EXCLUDED.subtasks_done,
            deliverables = EXCLUDED.deliverables,
            google_calendar_url = EXCLUDED.google_calendar_url,
            extractor = EXCLUDED.extractor,
            payload = EXCLUDED.payload,
            received_at = now(),
            updated_at = now()
        RETURNING uuid
        "#,
    )
    .bind(Uuid::now_v7())
    .bind(conn.user_id)
    .bind(conn.id)
    .bind(external_id)
    .bind(origin)
    .bind(assignment_id)
    .bind(truncate(task.title.trim(), 300))
    .bind(truncate(task.course.trim(), 200))
    .bind(kind)
    .bind(task.priority.as_str().to_ascii_lowercase())
    .bind(task.status.as_str().to_ascii_lowercase())
    .bind(task.deadline_raw.as_deref().map(|d| truncate(d, 64)))
    .bind(task.deadline_utc)
    .bind(&task.summary)
    .bind(json!(task.subtasks))
    .bind(json!(task.subtasks_done))
    .bind(json!(task.deliverables))
    .bind(task.google_calendar_url.as_deref())
    .bind(truncate(&task.extractor, 40))
    .bind(&payload)
    .fetch_one(&state.pool)
    .await?;

    finish(&state, &conn, &client, 202, 1, None).await;

    Ok((
        StatusCode::ACCEPTED,
        Json(json!({ "accepted": true, "agent_task_id": agent_task_uuid, "origin": origin })),
    )
        .into_response())
}

/// Detects tasks that academic-agent imported from Lumina itself (ICS UID, Canvas id or Moodle URL),
/// so the dashboard can merge them with the original assignment instead of showing duplicates.
pub fn lumina_assignment_uuid(task: &TaskRecord, web_url: &str) -> Option<Uuid> {
    let prefix = format!("{}/assignments/", web_url.trim_end_matches('/'));

    let from_url = task
        .source_file
        .as_deref()
        .and_then(|src| src.strip_prefix(prefix.as_str()))
        .and_then(|rest| Uuid::parse_str(rest.trim_end_matches('/')).ok());

    from_url.or_else(|| {
        let hash = task.content_hash.as_deref()?;
        if !hash.starts_with("lms:") {
            return None;
        }
        let (_, rest) = hash.split_once("lumina-assignment-")?;
        Uuid::parse_str(rest.split('@').next()?.trim()).ok()
    })
}

async fn finish(
    state: &AppState,
    conn: &Connection,
    client: &ClientMeta,
    status: u16,
    items: usize,
    error: Option<&str>,
) {
    if let Err(err) = sqlx::query(
        "UPDATE agent_connections SET last_webhook_at = now(), last_webhook_status = $2 WHERE id = $1",
    )
    .bind(conn.id)
    .bind(i16::try_from(status).unwrap_or(i16::MAX))
    .execute(&state.pool)
    .await
    {
        tracing::warn!("failed to update agent connection status: {err}");
    }

    let mut event = EventRecord::new(Channel::Webhook, status, client);
    event.user_id = Some(conn.user_id);
    event.connection_id = Some(conn.id);
    event.items = items;
    event.error = error.map(str::to_string);
    record(&state.pool, event).await;
}

#[cfg(test)]
mod tests {
    use super::*;
    use academic_core::{Priority, TaskKind, TaskStatus};
    use chrono::Utc;

    fn task(source: Option<&str>, hash: Option<&str>) -> TaskRecord {
        TaskRecord {
            id: 1,
            title: "t".into(),
            course: "c".into(),
            kind: TaskKind::Assignment,
            deadline_raw: None,
            deadline_utc: None,
            priority: Priority::Medium,
            status: TaskStatus::Pending,
            estimated_hours: 1,
            summary: String::new(),
            subtasks: vec![],
            subtasks_done: vec![],
            deliverables: vec![],
            ics_file: None,
            google_calendar_url: None,
            source_file: source.map(str::to_string),
            content_hash: hash.map(str::to_string),
            extractor: "ics_feed".into(),
            snoozed_until: None,
            created_at: Utc::now(),
            updated_at: Utc::now(),
        }
    }

    #[test]
    fn detects_lumina_origin_from_url_or_uid() {
        let id = "0193c0de-0000-7000-8000-000000000001";
        let web = "https://app.lumina.test";
        assert_eq!(
            lumina_assignment_uuid(&task(Some(&format!("{web}/assignments/{id}")), None), web)
                .unwrap()
                .to_string(),
            id
        );
        assert_eq!(
            lumina_assignment_uuid(
                &task(
                    Some("lms:lumina-learn"),
                    Some(&format!(
                        "lms:lumina-learn:lumina-assignment-{id}@lumina-learn"
                    ))
                ),
                web
            )
            .unwrap()
            .to_string(),
            id
        );
        assert!(lumina_assignment_uuid(&task(Some("discord:/add"), Some("api:x")), web).is_none());
    }
}
