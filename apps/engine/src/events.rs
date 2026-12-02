//! Audit trail of academic-agent traffic (`integration_events`), shown on the Integrations page.

use std::convert::Infallible;
use std::net::SocketAddr;

use axum::extract::{ConnectInfo, FromRequestParts};
use axum::http::header::USER_AGENT;
use axum::http::request::Parts;
use sqlx::PgPool;

/// Caller metadata used for auditing (first X-Forwarded-For hop, else the socket peer).
#[derive(Debug, Clone, Default)]
pub struct ClientMeta {
    pub ip: Option<String>,
    pub user_agent: Option<String>,
}

impl<S> FromRequestParts<S> for ClientMeta
where
    S: Send + Sync,
{
    type Rejection = Infallible;

    async fn from_request_parts(parts: &mut Parts, _state: &S) -> Result<Self, Self::Rejection> {
        let forwarded = parts
            .headers
            .get("x-forwarded-for")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.split(',').next())
            .map(str::trim)
            .filter(|v| !v.is_empty())
            .map(str::to_string);

        let ip = forwarded.or_else(|| {
            parts
                .extensions
                .get::<ConnectInfo<SocketAddr>>()
                .map(|info| info.0.ip().to_string())
        });

        let user_agent = parts
            .headers
            .get(USER_AGENT)
            .and_then(|v| v.to_str().ok())
            .map(|v| truncate(v, 512));

        Ok(Self {
            ip: ip.map(|v| truncate(&v, 45)),
            user_agent,
        })
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Channel {
    IcsFeed,
    CanvasApi,
    MoodleApi,
    Webhook,
    Extract,
}

impl Channel {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::IcsFeed => "ics_feed",
            Self::CanvasApi => "canvas_api",
            Self::MoodleApi => "moodle_api",
            Self::Webhook => "webhook",
            Self::Extract => "extract",
        }
    }
}

#[derive(Debug)]
pub struct EventRecord<'a> {
    pub channel: Channel,
    pub status_code: u16,
    pub user_id: Option<i64>,
    pub token_id: Option<i64>,
    pub connection_id: Option<i64>,
    pub items: usize,
    pub not_modified: bool,
    pub client: &'a ClientMeta,
    pub error: Option<String>,
}

impl<'a> EventRecord<'a> {
    pub fn new(channel: Channel, status_code: u16, client: &'a ClientMeta) -> Self {
        Self {
            channel,
            status_code,
            user_id: None,
            token_id: None,
            connection_id: None,
            items: 0,
            not_modified: false,
            client,
            error: None,
        }
    }
}

/// Best effort: a failure to audit never fails the request.
pub async fn record(pool: &PgPool, event: EventRecord<'_>) {
    let result = sqlx::query(
        "INSERT INTO integration_events \
         (user_id, integration_token_id, agent_connection_id, channel, status_code, items, not_modified, ip, user_agent, error, created_at) \
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())",
    )
    .bind(event.user_id)
    .bind(event.token_id)
    .bind(event.connection_id)
    .bind(event.channel.as_str())
    .bind(i16::try_from(event.status_code).unwrap_or(i16::MAX))
    .bind(i32::try_from(event.items).unwrap_or(i32::MAX))
    .bind(event.not_modified)
    .bind(event.client.ip.as_deref())
    .bind(event.client.user_agent.as_deref())
    .bind(event.error.as_deref().map(|e| truncate(e, 1000)))
    .execute(pool)
    .await;

    if let Err(err) = result {
        tracing::warn!("failed to record integration event: {err}");
    }
}

pub fn truncate(value: &str, max_chars: usize) -> String {
    value.chars().take(max_chars).collect()
}
