use axum::extract::{DefaultBodyLimit, State};
use axum::http::StatusCode;
use axum::routing::{get, post};
use axum::{Json, Router};
use serde_json::{json, Value};
use tower_http::trace::TraceLayer;

use crate::{extract, feeds, hooks, AppState};

/// academic-agent revision this engine is built and contract-tested against.
pub const ACADEMIC_CORE_VERSION: &str = "0.4.0";

pub fn build_router(state: AppState) -> Router {
    let upload_limit = state.config.max_upload_bytes.saturating_add(64 * 1024);

    Router::new()
        .route("/health", get(health))
        .route("/feeds/calendar.ics", get(feeds::ics::calendar_feed))
        .route(
            "/api/v1/users/self/upcoming_events",
            get(feeds::canvas::upcoming_events),
        )
        .route("/webservice/rest/server.php", get(feeds::moodle::server))
        .route(
            "/hooks/academic-agent/{connection}",
            post(hooks::academic_agent_webhook).layer(DefaultBodyLimit::max(256 * 1024)),
        )
        .route(
            "/internal/extract",
            post(extract::extract_document).layer(DefaultBodyLimit::max(upload_limit)),
        )
        .layer(TraceLayer::new_for_http())
        .with_state(state)
}

async fn health(State(state): State<AppState>) -> (StatusCode, Json<Value>) {
    let db = sqlx::query("SELECT 1").execute(&state.pool).await.is_ok();

    (
        if db {
            StatusCode::OK
        } else {
            StatusCode::SERVICE_UNAVAILABLE
        },
        Json(json!({
            "status": if db { "ok" } else { "degraded" },
            "service": "lumina-engine",
            "version": env!("CARGO_PKG_VERSION"),
            "academic_core": ACADEMIC_CORE_VERSION,
            "db": db,
        })),
    )
}
