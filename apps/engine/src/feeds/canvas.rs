//! `GET /api/v1/users/self/upcoming_events` for academic-agent `kind = "canvas_api"` (PRD 5.3).

use axum::extract::State;
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::{Duration, SecondsFormat, Utc};
use serde_json::{json, Value};

use crate::auth::{bearer_token, find_token, touch_token, TokenType};
use crate::domain::{fetch_feed_items, FeedItem, FeedQuery};
use crate::error::AppResult;
use crate::events::{record, Channel, ClientMeta, EventRecord};
use crate::AppState;

pub async fn upcoming_events(
    State(state): State<AppState>,
    headers: HeaderMap,
    client: ClientMeta,
) -> AppResult<Response> {
    let token = bearer_token(&headers).unwrap_or("");
    let Some(owner) = find_token(&state.pool, token, TokenType::LmsApi).await? else {
        let mut event = EventRecord::new(Channel::CanvasApi, 401, &client);
        event.error = Some("invalid access token".to_string());
        record(&state.pool, event).await;
        return Ok((
            StatusCode::UNAUTHORIZED,
            Json(json!({ "errors": [{ "message": "Invalid access token." }] })),
        )
            .into_response());
    };

    let now = Utc::now();
    let items = fetch_feed_items(
        &state.pool,
        &FeedQuery {
            user_id: owner.user_id,
            include_completed: false,
            course: None,
            due_from: Some(now - Duration::days(7)),
            due_to: Some(now + Duration::days(120)),
            limit: 100,
        },
    )
    .await?;

    touch_token(&state.pool, owner.token_id, client.ip.as_deref()).await?;
    let mut event = EventRecord::new(Channel::CanvasApi, 200, &client);
    event.user_id = Some(owner.user_id);
    event.token_id = Some(owner.token_id);
    event.items = items.len();
    record(&state.pool, event).await;

    let payload: Vec<Value> = items
        .iter()
        .map(|item| canvas_event(item, &state.config.web_public_url))
        .collect();

    Ok(Json(payload).into_response())
}

/// Shape read by academic-agent `fetch_canvas_events`: id, title, context_name,
/// assignment.due_at (RFC 3339), description, html_url.
pub fn canvas_event(item: &FeedItem, web_url: &str) -> Value {
    let due = item.due_at.to_rfc3339_opts(SecondsFormat::Secs, true);
    json!({
        "id": format!("lumina-assignment-{}", item.uuid),
        "title": item.title,
        "type": "assignment",
        "context_code": format!("course_{}", item.course_id),
        "context_name": item.course_title,
        "description": item.html_description(),
        "start_at": item.start_at().to_rfc3339_opts(SecondsFormat::Secs, true),
        "end_at": due,
        "html_url": item.html_url(web_url),
        "assignment": {
            "id": item.uuid.to_string(),
            "name": item.title,
            "due_at": due,
            "points_possible": item.max_score,
        },
    })
}
