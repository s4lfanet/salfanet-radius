use std::{net::SocketAddr, sync::Arc};

use anyhow::Context;
use metrics_exporter_prometheus::PrometheusBuilder;
use salfanet_api::{AppState, cache::Invalidator, rate_limit::RateLimiter, router};
use salfanet_auth::Authenticator;
use salfanet_platform::{config::Config, db, telemetry};
use tokio::net::TcpListener;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    // Answered before anything is read from the environment, so the installer can ask a downloaded binary what it is
    // without a database or a secret. `SALFANET_GIT_SHA` is set by the release build; a local build prints "unknown".
    if std::env::args().nth(1).as_deref() == Some("--version") {
        println!(
            "salfanet-api {} ({})",
            env!("CARGO_PKG_VERSION"),
            option_env!("SALFANET_GIT_SHA").unwrap_or("unknown")
        );
        return Ok(());
    }
    telemetry::init();
    let config = Config::from_env().context("configuration")?;
    let pool = db::pool(&config.database_url).context("DATABASE_URL")?;
    let auth = Authenticator::new(&config.auth, pool.clone()).context("session key")?;
    let metrics = PrometheusBuilder::new()
        .install_recorder()
        .context("metrics recorder")?;

    let app = router(Arc::new(AppState {
        pool: pool.clone(),
        auth,
        metrics,
        radius_server_ip: config.radius_server_ip,
        fallback_timezone: match config.timezone {
            Some(name) => name
                .parse()
                .ok()
                .context("NEXT_PUBLIC_TIMEZONE is not a known timezone")?,
            None => chrono_tz::Asia::Jakarta,
        },
        limiter: RateLimiter::default(),
        cache: Invalidator::new(config.redis_host, config.redis_port),
    }));
    let listener = TcpListener::bind(config.bind)
        .await
        .with_context(|| format!("bind {}", config.bind))?;
    tracing::info!(address = %config.bind, "listening");

    axum::serve(
        listener,
        app.into_make_service_with_connect_info::<SocketAddr>(),
    )
    .with_graceful_shutdown(shutdown_signal())
    .await?;

    pool.close().await;
    tracing::info!("stopped");
    Ok(())
}

async fn shutdown_signal() {
    let ctrl_c = async {
        if let Err(error) = tokio::signal::ctrl_c().await {
            tracing::error!(%error, "cannot listen for ctrl-c");
            std::future::pending::<()>().await;
        }
    };

    #[cfg(unix)]
    let terminate = async {
        use tokio::signal::unix::{SignalKind, signal};
        match signal(SignalKind::terminate()) {
            Ok(mut stream) => {
                stream.recv().await;
            }
            Err(error) => {
                tracing::error!(%error, "cannot listen for SIGTERM");
                std::future::pending::<()>().await;
            }
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        () = ctrl_c => {}
        () = terminate => {}
    }
}
