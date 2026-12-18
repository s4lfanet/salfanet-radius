//! Health, readiness, metrics, and auth probes. The probes report who a
//! credential resolves to, so the Rust verdict can be compared with the
//! legacy backend's before any real route moves.

use std::sync::Arc;

use axum::{
    Json,
    extract::State,
    http::{HeaderMap, StatusCode, header},
};
use salfanet_auth::Permissions;
use serde::Serialize;
use serde_json::{Value, json};
use utoipa::OpenApi;

use crate::{AppState, error::ApiError};

#[derive(OpenApi)]
#[openapi(paths(health, ready, metrics, admin, technician, collector, agent, customer))]
struct ApiDoc;

pub async fn openapi() -> Json<utoipa::openapi::OpenApi> {
    Json(ApiDoc::openapi())
}

#[derive(Serialize)]
pub struct Status {
    status: &'static str,
}

/// Liveness: the process answers.
#[utoipa::path(get, path = "/health", responses((status = 200)))]
pub async fn health() -> Json<Status> {
    Json(Status { status: "ok" })
}

/// Readiness: the database answers.
#[utoipa::path(get, path = "/ready", responses((status = 200), (status = 503)))]
pub async fn ready(State(state): State<Arc<AppState>>) -> (StatusCode, Json<Status>) {
    match sqlx::query("SELECT 1").execute(&state.pool).await {
        Ok(_) => (StatusCode::OK, Json(Status { status: "ready" })),
        Err(error) => {
            tracing::warn!(%error, "database not reachable");
            (
                StatusCode::SERVICE_UNAVAILABLE,
                Json(Status {
                    status: "unavailable",
                }),
            )
        }
    }
}

#[utoipa::path(get, path = "/metrics", responses((status = 200)))]
pub async fn metrics(State(state): State<Arc<AppState>>) -> String {
    state.metrics.render()
}

fn header_str(headers: &HeaderMap, name: header::HeaderName) -> &str {
    headers
        .get(name)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default()
}

#[utoipa::path(get, path = "/internal/auth/admin", responses((status = 200), (status = 401)))]
pub async fn admin(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    let admin = state
        .auth
        .admin(header_str(&headers, header::COOKIE))
        .await?;
    let permissions = Permissions::load(&state.pool, &admin).await?;
    Ok(Json(json!({
        "id": admin.id,
        "username": admin.username,
        "role": admin.role,
        "permissions": permissions.keys().collect::<Vec<_>>(),
    })))
}

#[utoipa::path(get, path = "/internal/auth/technician", responses((status = 200), (status = 401)))]
pub async fn technician(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    let t = state
        .auth
        .technician(header_str(&headers, header::COOKIE))
        .await?;
    Ok(Json(
        json!({ "id": t.id, "name": t.name, "isAdminUser": t.is_admin_user }),
    ))
}

#[utoipa::path(get, path = "/internal/auth/collector", responses((status = 200), (status = 401)))]
pub async fn collector(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    let c = state
        .auth
        .collector(header_str(&headers, header::COOKIE))
        .await?;
    Ok(Json(json!({ "id": c.id, "name": c.name })))
}

#[utoipa::path(get, path = "/internal/auth/agent", responses((status = 200), (status = 401)))]
pub async fn agent(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    let a = state
        .auth
        .agent(header_str(&headers, header::AUTHORIZATION))
        .await?;
    Ok(Json(json!({ "id": a.id, "phone": a.phone })))
}

#[utoipa::path(get, path = "/internal/auth/customer", responses((status = 200), (status = 401)))]
pub async fn customer(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    let c = state
        .auth
        .customer(header_str(&headers, header::AUTHORIZATION))
        .await?;
    Ok(Json(json!({ "userId": c.user_id })))
}
