//! `GET /feeds/calendar.ics?token=` for academic-agent `kind = "ics_feed"` (PRD 5.2).

use academic_core::calendar::escape_ics;
use axum::extract::{Query, State};
use axum::http::header::{
    CACHE_CONTROL, CONTENT_DISPOSITION, CONTENT_TYPE, ETAG, IF_MODIFIED_SINCE, IF_NONE_MATCH,
    LAST_MODIFIED,
};
use axum::http::{HeaderMap, StatusCode};
use axum::response::{IntoResponse, Response};
use chrono::{DateTime, Duration, Utc};
use serde::Deserialize;
use sha2::{Digest, Sha256};

use crate::auth::{find_token, touch_token, TokenType};
use crate::domain::{fetch_feed_items, fetch_live_lessons, FeedItem, FeedQuery, LessonItem};
use crate::error::{AppError, AppResult};
use crate::events::{record, Channel, ClientMeta, EventRecord};
use crate::{AppState, EngineConfig};

#[derive(Debug, Deserialize)]
pub struct FeedParams {
    pub token: Option<String>,
    pub course: Option<String>,
    pub include_completed: Option<bool>,
    pub include_lessons: Option<bool>,
}

pub async fn calendar_feed(
    State(state): State<AppState>,
    headers: HeaderMap,
    client: ClientMeta,
    Query(params): Query<FeedParams>,
) -> AppResult<Response> {
    let token = params.token.as_deref().unwrap_or("");
    let Some(owner) = find_token(&state.pool, token, TokenType::CalendarFeed).await? else {
        let mut event = EventRecord::new(Channel::IcsFeed, 401, &client);
        event.error = Some("invalid or revoked calendar feed token".to_string());
        record(&state.pool, event).await;
        return Err(AppError::Unauthorized(
            "invalid or revoked calendar feed token".to_string(),
        ));
    };

    let now = Utc::now();
    let items = fetch_feed_items(
        &state.pool,
        &FeedQuery {
            user_id: owner.user_id,
            include_completed: params.include_completed.unwrap_or(false),
            course: params
                .course
                .map(|c| c.trim().to_string())
                .filter(|c| !c.is_empty()),
            due_from: Some(now - Duration::days(30)),
            due_to: None,
            limit: 500,
        },
    )
    .await?;

    let lessons = if params.include_lessons.unwrap_or(false) {
        fetch_live_lessons(&state.pool, owner.user_id, now - Duration::days(1)).await?
    } else {
        Vec::new()
    };

    let body = render_calendar(&items, &lessons, &state.config);
    let etag = format!("\"{}\"", hex::encode(Sha256::digest(body.as_bytes())));
    let last_modified = items
        .iter()
        .map(|i| i.updated_at)
        .chain(lessons.iter().map(|l| l.updated_at))
        .max();

    let not_modified = is_not_modified(&headers, &etag, last_modified);

    touch_token(&state.pool, owner.token_id, client.ip.as_deref()).await?;
    let mut event = EventRecord::new(
        Channel::IcsFeed,
        if not_modified { 304 } else { 200 },
        &client,
    );
    event.user_id = Some(owner.user_id);
    event.token_id = Some(owner.token_id);
    event.items = items.len() + lessons.len();
    event.not_modified = not_modified;
    record(&state.pool, event).await;

    if not_modified {
        return Ok((StatusCode::NOT_MODIFIED, [(ETAG, etag)]).into_response());
    }

    let mut response = (
        StatusCode::OK,
        [
            (CONTENT_TYPE, "text/calendar; charset=utf-8".to_string()),
            (ETAG, etag),
            (CACHE_CONTROL, "private, max-age=300".to_string()),
            (
                CONTENT_DISPOSITION,
                "inline; filename=\"lumina-learn.ics\"".to_string(),
            ),
        ],
        body,
    )
        .into_response();

    if let Some(ts) = last_modified {
        if let Ok(value) = http_date(ts).parse() {
            response.headers_mut().insert(LAST_MODIFIED, value);
        }
    }

    Ok(response)
}

/// `If-None-Match` wins; `If-Modified-Since` is only consulted without it (RFC 9110 13.1.3).
fn is_not_modified(headers: &HeaderMap, etag: &str, last_modified: Option<DateTime<Utc>>) -> bool {
    if let Some(value) = headers.get(IF_NONE_MATCH).and_then(|v| v.to_str().ok()) {
        return value
            .split(',')
            .map(|tag| tag.trim().trim_start_matches("W/"))
            .any(|tag| tag == etag || tag == "*");
    }

    match (
        headers
            .get(IF_MODIFIED_SINCE)
            .and_then(|v| v.to_str().ok())
            .and_then(|v| DateTime::parse_from_rfc2822(v).ok()),
        last_modified,
    ) {
        (Some(since), Some(modified)) => modified.timestamp() <= since.timestamp(),
        _ => false,
    }
}

/// Renders an RFC 5545 calendar with CRLF line endings and 75 octet folding.
pub fn render_calendar(
    items: &[FeedItem],
    lessons: &[LessonItem],
    config: &EngineConfig,
) -> String {
    let mut lines: Vec<String> = vec![
        "BEGIN:VCALENDAR".into(),
        "VERSION:2.0".into(),
        "PRODID:-//luminariadev//lumina-learn//EN".into(),
        "CALSCALE:GREGORIAN".into(),
        "METHOD:PUBLISH".into(),
        "X-WR-CALNAME:Lumina Learn".into(),
        format!("X-WR-TIMEZONE:{}", config.timezone.name()),
        "REFRESH-INTERVAL;VALUE=DURATION:PT1H".into(),
        "X-PUBLISHED-TTL:PT1H".into(),
    ];

    for item in items {
        let summary = format!("[{}] {}", item.course_title.trim(), item.title.trim());
        lines.extend([
            "BEGIN:VEVENT".to_string(),
            format!("UID:lumina-assignment-{}@lumina-learn", item.uuid),
            format!("DTSTAMP:{}", ics_time(item.updated_at)),
            format!("DTSTART:{}", ics_time(item.start_at())),
            format!("DTEND:{}", ics_time(item.due_at)),
            format!("SUMMARY:{}", escape_ics(&summary)),
            format!(
                "DESCRIPTION:{}",
                escape_ics(&item.description(&config.web_public_url))
            ),
            format!("CATEGORIES:{}", escape_ics(item.course_title.trim())),
            format!("PRIORITY:{}", item.ics_priority()),
            format!("STATUS:{}", item.ics_status()),
            format!("URL:{}", item.html_url(&config.web_public_url)),
            "END:VEVENT".to_string(),
        ]);
    }

    for lesson in lessons {
        let end =
            lesson.scheduled_at + Duration::minutes(i64::from(lesson.duration_minutes.max(1)));
        let url = format!("{}/live", config.web_public_url);
        lines.extend([
            "BEGIN:VEVENT".to_string(),
            format!("UID:lumina-lesson-{}@lumina-learn", lesson.uuid),
            format!("DTSTAMP:{}", ics_time(lesson.updated_at)),
            format!("DTSTART:{}", ics_time(lesson.scheduled_at)),
            format!("DTEND:{}", ics_time(end)),
            format!(
                "SUMMARY:{}",
                escape_ics(&format!(
                    "[{}] {}",
                    lesson.course_title.trim(),
                    lesson.title.trim()
                ))
            ),
            format!(
                "DESCRIPTION:{}",
                escape_ics(&format!("Live lesson. Join from Lumina Learn: {url}"))
            ),
            format!("CATEGORIES:{}", escape_ics(lesson.course_title.trim())),
            "STATUS:CONFIRMED".to_string(),
            format!("URL:{url}"),
            "END:VEVENT".to_string(),
        ]);
    }

    lines.push("END:VCALENDAR".into());

    let mut out = String::with_capacity(lines.len() * 64);
    for line in lines {
        out.push_str(&fold_line(&line));
        out.push_str("\r\n");
    }
    out
}

fn ics_time(value: DateTime<Utc>) -> String {
    value.format("%Y%m%dT%H%M%SZ").to_string()
}

fn http_date(value: DateTime<Utc>) -> String {
    value.format("%a, %d %b %Y %H:%M:%S GMT").to_string()
}

/// Folds a content line at 75 octets without splitting UTF-8 characters (RFC 5545 3.1).
pub fn fold_line(line: &str) -> String {
    if line.len() <= 75 {
        return line.to_string();
    }

    let mut out = String::with_capacity(line.len() + line.len() / 74 * 3);
    let mut current = 0usize;
    let mut limit = 75usize;

    for ch in line.chars() {
        let width = ch.len_utf8();
        if current + width > limit {
            out.push_str("\r\n ");
            current = 1;
            limit = 75;
        }
        out.push(ch);
        current += width;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn folds_long_lines_on_char_boundaries() {
        let line = format!("DESCRIPTION:{}", "é".repeat(80));
        let folded = fold_line(&line);
        for part in folded.split("\r\n") {
            assert!(part.len() <= 75, "line too long: {}", part.len());
        }
        let unfolded = folded.replace("\r\n ", "");
        assert_eq!(unfolded, line);
        assert_eq!(fold_line("SHORT:1"), "SHORT:1");
    }

    #[test]
    fn conditional_requests() {
        let mut headers = HeaderMap::new();
        headers.insert(IF_NONE_MATCH, "\"abc\"".parse().unwrap());
        assert!(is_not_modified(&headers, "\"abc\"", None));
        assert!(!is_not_modified(&headers, "\"def\"", None));

        let mut headers = HeaderMap::new();
        let modified = Utc::now();
        headers.insert(IF_MODIFIED_SINCE, http_date(modified).parse().unwrap());
        assert!(is_not_modified(&headers, "\"x\"", Some(modified)));
        assert!(!is_not_modified(
            &headers,
            "\"x\"",
            Some(modified + Duration::seconds(5))
        ));
    }
}
