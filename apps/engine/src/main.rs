use std::net::SocketAddr;
use std::sync::Arc;

use lumina_engine::{build_router, connect, AppState, EngineConfig};
use tokio::net::TcpListener;
use tracing::info;
use tracing_subscriber::EnvFilter;

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let _ = dotenvy::dotenv();

    tracing_subscriber::fmt()
        .with_env_filter(
            EnvFilter::try_from_default_env()
                .unwrap_or_else(|_| EnvFilter::new("lumina_engine=info,tower_http=info")),
        )
        .init();

    let config = EngineConfig::from_env().map_err(|e| format!("configuration error: {e}"))?;
    let pool = connect(&config.database_url).await?;
    let listener = TcpListener::bind(&config.bind).await?;

    info!(
        "lumina-engine listening on http://{} (public URL {})",
        listener.local_addr()?,
        config.engine_public_url
    );

    let state = AppState {
        pool,
        config: Arc::new(config),
    };

    axum::serve(
        listener,
        build_router(state).into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(async {
        let _ = tokio::signal::ctrl_c().await;
    })
    .await?;

    Ok(())
}
