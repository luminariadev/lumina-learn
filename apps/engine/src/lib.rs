//! lumina-engine: the integration plane between Lumina Learn and academic-agent.
//!
//! It serves academic-agent compatible LMS sources (`ics_feed`, `canvas_api`, `moodle_api`),
//! receives signed `new_academic_task` webhooks, and runs academic-core document extraction
//! for lumina-api. The database schema is owned by Laravel migrations (apps/api).

pub mod auth;
pub mod config;
pub mod crypto;
pub mod domain;
pub mod error;
pub mod events;
pub mod extract;
pub mod feeds;
pub mod hooks;
pub mod routes;

use std::sync::Arc;
use std::time::Duration;

use sqlx::postgres::PgPoolOptions;
use sqlx::PgPool;

pub use config::EngineConfig;
pub use routes::build_router;

/// Shared state for every request handler.
#[derive(Clone)]
pub struct AppState {
    pub pool: PgPool,
    pub config: Arc<EngineConfig>,
}

/// Opens a small Postgres pool. Neon pooled endpoints work with the default statement cache.
pub async fn connect(database_url: &str) -> Result<PgPool, sqlx::Error> {
    PgPoolOptions::new()
        .max_connections(5)
        .acquire_timeout(Duration::from_secs(10))
        .connect(database_url)
        .await
}
