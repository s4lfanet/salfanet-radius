//! Admin read routes that replace legacy `/api/*` handlers. Paths, bodies and
//! error messages are the legacy ones.

use std::{net::IpAddr, sync::Arc};

use axum::{
    Json,
    extract::State,
    http::{HeaderMap, header},
};
use salfanet_auth::Permissions;
use salfanet_domain::{catalog, routers};
use serde_json::{Value, json};

use crate::{AppState, error::ApiError};

const INTERNAL: &str = "Internal server error";

/// `requirePermission` / `requireAnyPermission`.
async fn require(
    state: &AppState,
    headers: &HeaderMap,
    any_of: &[&str],
) -> Result<Permissions, ApiError> {
    let cookie = headers
        .get(header::COOKIE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();
    let admin = state.auth.admin(cookie).await?;
    let permissions = Permissions::load(&state.pool, &admin).await?;
    if any_of.iter().any(|key| permissions.allows(key)) {
        Ok(permissions)
    } else {
        Err(ApiError::Forbidden)
    }
}

fn failed(message: &'static str) -> impl Fn(sqlx::Error) -> ApiError {
    move |error| ApiError::Query { error, message }
}

pub async fn areas(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["customers.view"]).await?;
    let areas = catalog::areas(&state.pool)
        .await
        .map_err(failed(INTERNAL))?;
    Ok(Json(json!({ "count": areas.len(), "areas": areas })))
}

pub async fn pppoe_profiles(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["customers.view"]).await?;
    let profiles = catalog::pppoe_profiles(&state.pool)
        .await
        .map_err(failed(INTERNAL))?;
    Ok(Json(
        json!({ "count": profiles.len(), "profiles": profiles }),
    ))
}

pub async fn hotspot_profiles(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["hotspot.view"]).await?;
    let profiles = catalog::hotspot_profiles(&state.pool)
        .await
        .map_err(failed(INTERNAL))?;
    Ok(Json(json!({ "profiles": profiles })))
}

pub async fn routers(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    // Customer, voucher and hotspot pages need router names for their forms.
    let permissions = require(
        &state,
        &headers,
        &[
            "routers.view",
            "customers.view",
            "vouchers.view",
            "hotspot.view",
        ],
    )
    .await?;
    let failed = failed("Failed to load routers");

    if !permissions.allows("routers.view") {
        let routers = routers::summaries(&state.pool).await.map_err(failed)?;
        return Ok(Json(json!({ "routers": routers, "vpnClients": [] })));
    }

    let ip = radius_server_ip(state.radius_server_ip.as_deref());
    let (routers, vpn_clients) = routers::full(&state.pool, &ip).await.map_err(failed)?;
    Ok(Json(json!({
        "routers": routers,
        "vpnClients": vpn_clients,
        "radiusServerIp": ip,
    })))
}

/// Configured address, otherwise the first non-loopback IPv4 interface.
fn radius_server_ip(configured: Option<&str>) -> String {
    if let Some(ip) = configured {
        return ip.to_owned();
    }
    if_addrs::get_if_addrs()
        .ok()
        .and_then(|interfaces| {
            interfaces
                .into_iter()
                .filter(|i| !i.is_loopback())
                .find_map(|i| match i.ip() {
                    IpAddr::V4(v4) => Some(v4.to_string()),
                    IpAddr::V6(_) => None,
                })
        })
        .unwrap_or_else(|| "127.0.0.1".to_owned())
}
