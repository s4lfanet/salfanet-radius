//! HTTP surface: migrated `/api` reads, and operational endpoints that nginx
//! does not route and that refuse callers from other machines.

mod activity;
mod admin;
mod areas;
mod body;
pub mod cache;
mod error;
mod installers;
mod internal;
mod middleware;
mod public;
mod query;
pub mod rate_limit;

use std::{sync::Arc, time::Duration};

use axum::{
    Router,
    http::{HeaderName, HeaderValue, StatusCode, header},
    routing::get,
};
use chrono_tz::Tz;
use metrics_exporter_prometheus::PrometheusHandle;
use salfanet_auth::Authenticator;
use sqlx::MySqlPool;
use tower::ServiceBuilder;
use tower_http::{
    catch_panic::CatchPanicLayer,
    limit::RequestBodyLimitLayer,
    request_id::{MakeRequestUuid, PropagateRequestIdLayer, SetRequestIdLayer},
    set_header::SetResponseHeaderLayer,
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
    /// `RADIUS_SERVER_IP` or `VPS_IP`; detected from the interfaces if unset.
    pub radius_server_ip: Option<String>,
    pub fallback_timezone: Tz,
    pub limiter: rate_limit::RateLimiter,
    /// Deletes the legacy Redis cache keys that Rust writes make stale (ADR 020).
    pub cache: cache::Invalidator,
}

/// Headers `backend/next.config.ts` puts on every `/api` response.
const API_HEADERS: [(HeaderName, &str); 5] = [
    (header::ACCESS_CONTROL_ALLOW_ORIGIN, "*"),
    (
        header::ACCESS_CONTROL_ALLOW_METHODS,
        "GET,POST,PUT,DELETE,PATCH,OPTIONS",
    ),
    (
        header::ACCESS_CONTROL_ALLOW_HEADERS,
        "Content-Type, Authorization, x-cron-secret, x-requested-with",
    ),
    (header::ACCESS_CONTROL_ALLOW_CREDENTIALS, "true"),
    (header::CACHE_CONTROL, "no-store, no-cache, must-revalidate"),
];

/// Only reads are registered here; nginx keeps every other method on Node.
fn api_routes() -> Router<Arc<AppState>> {
    let mut routes = Router::new()
        .route(
            "/api/pppoe/areas",
            get(admin::areas)
                .post(areas::create)
                .put(areas::update)
                .delete(areas::delete),
        )
        .route("/api/pppoe/profiles", get(admin::pppoe_profiles))
        .route("/api/hotspot/profiles", get(admin::hotspot_profiles))
        .route("/api/network/routers", get(admin::routers))
        .route(
            "/api/pppoe/installers",
            get(admin::installers).post(installers::create),
        )
        .route("/api/invoices", get(admin::invoices))
        .route("/api/pppoe/users", get(admin::customers))
        .route(
            "/api/pppoe/users/online-status",
            get(activity::online_status),
        )
        .route(
            "/api/notifications",
            get(activity::notifications)
                .put(activity::mark_notifications_read)
                .delete(activity::delete_notifications),
        )
        .route("/api/manual-payments", get(activity::manual_payments))
        .route("/api/admin/registrations", get(activity::registrations))
        .route(
            "/api/admin/users/{id}/permissions",
            get(activity::user_permissions),
        )
        .route("/api/invoices/counts", get(activity::invoice_counts))
        .route(
            "/api/dashboard/payment-activity",
            get(activity::payment_activity),
        )
        .route("/api/dashboard/stats", get(activity::dashboard_stats))
        .route(
            "/api/dashboard/analytics",
            get(activity::dashboard_analytics),
        )
        .route("/api/dashboard/new-customers", get(activity::new_customers))
        .route("/api/dashboard/revenue-trend", get(activity::revenue_trend))
        // Static siblings such as `/api/pppoe/users/export` stay on Node, so
        // the proxy must not forward them here.
        .route("/api/pppoe/users/{id}", get(admin::customer))
        .route("/api/company/info", get(public::company_info))
        .route("/api/settings/company", get(public::settings_company))
        .route(
            "/api/permissions/role-templates",
            get(admin::role_templates),
        )
        .route("/api/public/areas", get(public::areas))
        .route("/api/public/promo-banners", get(public::promo_banners))
        .route("/api/public/company", get(public::public_company));
    for (name, value) in API_HEADERS {
        routes = routes.route_layer(SetResponseHeaderLayer::overriding(
            name,
            HeaderValue::from_static(value),
        ));
    }
    routes
}

pub fn router(state: Arc<AppState>) -> Router {
    let internal = Router::new()
        .route("/health", get(internal::health))
        .route("/ready", get(internal::ready))
        .route("/metrics", get(internal::metrics))
        .route("/openapi.json", get(internal::openapi))
        .route("/internal/auth/admin", get(internal::admin))
        .route("/internal/auth/technician", get(internal::technician))
        .route("/internal/auth/collector", get(internal::collector))
        .route("/internal/auth/agent", get(internal::agent))
        .route("/internal/auth/customer", get(internal::customer))
        .route_layer(axum::middleware::from_fn(middleware::local_only));

    internal
        .merge(api_routes())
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
