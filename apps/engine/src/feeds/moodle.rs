//! `GET /webservice/rest/server.php` for academic-agent `kind = "moodle_api"` (PRD 5.4).
//!
//! Only `core_calendar_get_action_events_by_timesort` is implemented. Errors follow Moodle:
//! HTTP 200 with an `exception` field, which academic-agent checks explicitly.

use axum::extract::{Query, State};
use axum::response::{IntoResponse, Response};
use axum::Json;
use chrono::{DateTime, Duration, Utc};
use serde::Deserialize;
use serde_json::{json, Value};

use crate::auth::{find_token, touch_token, TokenType};
use crate::domain::{fetch_feed_items, FeedItem, FeedQuery};
use crate::error::AppResult;
use crate::events::{record, Channel, ClientMeta, EventRecord};
use crate::AppState;

const SUPPORTED_FUNCTION: &str = "core_calendar_get_action_events_by_timesort";

#[derive(Debug, Deserialize)]
pub struct MoodleParams {
    pub wstoken: Option<String>,
    pub wsfunction: Option<String>,
    pub timesortfrom: Option<i64>,
    pub limitnum: Option<i64>,
}

pub async fn server(
    State(state): State<AppState>,
    client: ClientMeta,
    Query(params): Query<MoodleParams>,
) -> AppResult<Response> {
    let token = params.wstoken.as_deref().unwrap_or("");
    let Some(owner) = find_token(&state.pool, token, TokenType::LmsApi).await? else {
        let mut event = EventRecord::new(Channel::MoodleApi, 401, &client);
        event.error = Some("invalidtoken".to_string());
        record(&state.pool, event).await;
        return Ok(moodle_exception(
            "invalidtoken",
            "Invalid token - token not found",
        ));
    };

    if params.wsfunction.as_deref().map(str::trim) != Some(SUPPORTED_FUNCTION) {
        let mut event = EventRecord::new(Channel::MoodleApi, 400, &client);
        event.user_id = Some(owner.user_id);
        event.token_id = Some(owner.token_id);
        event.error = Some("invalidfunction".to_string());
        record(&state.pool, event).await;
        return Ok(moodle_exception(
            "invalidfunction",
            "Only core_calendar_get_action_events_by_timesort is supported by Lumina Learn",
        ));
    }

    let from = params
        .timesortfrom
        .and_then(|ts| DateTime::<Utc>::from_timestamp(ts, 0))
        .unwrap_or_else(|| Utc::now() - Duration::days(7));
    let limit = params.limitnum.unwrap_or(50).clamp(1, 50);

    let items = fetch_feed_items(
        &state.pool,
        &FeedQuery {
            user_id: owner.user_id,
            include_completed: false,
            course: None,
            due_from: Some(from),
            due_to: None,
            limit,
        },
    )
    .await?;

    touch_token(&state.pool, owner.token_id, client.ip.as_deref()).await?;
    let mut event = EventRecord::new(Channel::MoodleApi, 200, &client);
    event.user_id = Some(owner.user_id);
    event.token_id = Some(owner.token_id);
    event.items = items.len();
    record(&state.pool, event).await;

    let events: Vec<Value> = items
        .iter()
        .map(|item| moodle_event(item, &state.config.web_public_url))
        .collect();

    Ok(Json(json!({
        "events": events,
        "firstid": items.first().map(|i| i.id),
        "lastid": items.last().map(|i| i.id),
    }))
    .into_response())
}

/// Shape read by academic-agent `fetch_moodle_events`: id, name, course.fullname, timesort,
/// description, modulename, url.
pub fn moodle_event(item: &FeedItem, web_url: &str) -> Value {
    json!({
        "id": item.id,
        "name": format!("{} is due", item.title),
        "description": item.html_description(),
        "descriptionformat": 1,
        "modulename": item.moodle_module(),
        "instance": item.id,
        "eventtype": "due",
        "timestart": item.due_at.timestamp(),
        "timesort": item.due_at.timestamp(),
        "course": {
            "id": item.course_id,
            "fullname": item.course_title,
            "shortname": item.course_code,
        },
        "url": item.html_url(web_url),
    })
}

fn moodle_exception(code: &str, message: &str) -> Response {
    Json(json!({
        "exception": "moodle_exception",
        "errorcode": code,
        "message": message,
    }))
    .into_response()
}
