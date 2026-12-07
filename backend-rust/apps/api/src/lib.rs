//! HTTP surface. Phase 1 serves operational endpoints only; nginx routes none
//! of them, and each also refuses callers that are not on this machine.

mod error;
mod internal;
mod middleware;

use std::{sync::Arc, time::Duration};

use axum::{Router, http::StatusCode, routing::get};
use metrics_exporter_prometheus::PrometheusHandle;
use salfanet_auth::Authenticator;
use sqlx::MySqlPool;
use tower::ServiceBuilder;
use tower_http::{
    catch_panic::CatchPanicLayer,
    limit::RequestBodyLimitLayer,
    request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer},
    timeout::TimeoutLayer,
    trace::TraceLayer,
};

const REQUEST_TIMEOUT: Duration = Duration::from_secs(30);
/// Upload routes will raise this individually; nginx allows 50 MB.
const BODY_LIMIT: usize = 1024 * 1024;

pub struct AppState {
    pub pool: MySqlPool,
    pub auth: Authenticator,
    pub metrics: PrometheusHandle,
}

pub fn router(state: Arc<AppState>) -> Router {
    Router::new()
        .route("/health", get(internal::health))
        .route("/ready", get(internal::ready))
        .route("/metrics", get(internal::metrics))
        .route("/openapi.json", get(internal::openapi))
        .route("/internal/auth/admin", get(internal::admin))
        .route("/internal/auth/technician", get(internal::technician))
        .route("/internal/auth/collector", get(internal::collector))
        .route("/internal/auth/agent", get(internal::agent))
        .route("/internal/auth/customer", get(internal::customer))
        .route_layer(axum::middleware::from_fn(middleware::local_only))
        .route_layer(axum::middleware::from_fn(middleware::record_metrics))
        .layer(
            ServiceBuilder::new()
                .layer(SetRequestIdLayer::x_request_id(MakeRequestUuid))
                // Path only: query strings and headers can carry tokens.
                .layer(TraceLayer::new_for_http().make_span_with(middleware::request_span))
                .layer(PropagateRequestIdLayer::x_request_id())
                .layer(CatchPanicLayer::new())
                .layer(TimeoutLayer::with_status_code(
                    StatusCode::REQUEST_TIMEOUT,
                    REQUEST_TIMEOUT,
                ))
                .layer(RequestBodyLimitLayer::new(BODY_LIMIT)),
        )
        .with_state(state)
}
