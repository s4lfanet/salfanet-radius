//! Admin read routes that replace legacy `/api/*` handlers. Paths, bodies and
//! error messages are the legacy ones.

use std::{net::IpAddr, sync::Arc};

use axum::{
    Json,
    extract::{RawQuery, State},
    http::{HeaderMap, header},
};
use salfanet_auth::Permissions;
use salfanet_domain::{
    catalog,
    installers::{self, InstallerFilter},
    invoices::{self, Filter, StatusFilter},
    period::CompanyClock,
    routers,
};
use serde_json::{Value, json};

use crate::{
    AppState,
    error::ApiError,
    query::{Paging, Params},
};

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

pub async fn installers(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["customers.view"]).await?;
    let active_only = Params::parse(raw.as_deref()).get("active") == Some("1");
    let failed = failed("Gagal memuat daftar instalatur");

    let list = installers::list(&state.pool, active_only)
        .await
        .map_err(&failed)?;
    // Only the unfiltered screen shows how many customers have no installer.
    let unassigned = if active_only {
        None
    } else {
        Some(
            installers::unassigned_customers(&state.pool)
                .await
                .map_err(&failed)?,
        )
    };
    Ok(Json(
        json!({ "installers": list, "unassignedCount": unassigned }),
    ))
}

pub async fn invoices(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["invoices.view"]).await?;
    let params = Params::parse(raw.as_deref());
    let failed = failed("Failed to fetch invoices");
    let paging = Paging::parse(&params, 50).ok_or(ApiError::BadParameter {
        message: "Failed to fetch invoices",
    })?;

    let clock = CompanyClock::load(&state.pool, state.fallback_timezone)
        .await
        .map_err(&failed)?;
    let filter = invoice_filter(&params, clock).ok_or(ApiError::BadParameter {
        message: "Failed to fetch invoices",
    })?;
    let by_installer = params.get("groupBy") == Some("installer");

    let (rows, total, stats) = tokio::try_join!(
        invoices::page(
            &state.pool,
            &filter,
            by_installer,
            paging.offset,
            paging.limit
        ),
        invoices::count(&state.pool, &filter),
        invoices::stats(&state.pool, &filter.installer),
    )
    .map_err(&failed)?;

    let mut body = json!({
        "invoices": rows,
        "total": total,
        "totalPages": paging.total_pages(total),
        "page": paging.page,
        "limit": paging.limit,
        "stats": stats,
    });
    if by_installer {
        let summary = invoices::by_installer(&state.pool, &filter)
            .await
            .map_err(&failed)?;
        body["installerSummary"] = json!(summary);
    }
    Ok(Json(body))
}

/// `None` for a date range the legacy code would fail on.
fn invoice_filter(params: &Params, clock: CompanyClock) -> Option<Filter> {
    let month = params.get("month").and_then(|m| {
        let (year, month) = m.split_once('-')?;
        let digits = |s: &str, len| s.len() == len && s.bytes().all(|b| b.is_ascii_digit());
        (digits(year, 4) && digits(month, 2))
            .then(|| clock.month(year.parse().ok()?, month.parse().ok()?))?
    });
    let created = match (params.get("startDate"), params.get("endDate")) {
        (Some(from), Some(to)) if !from.is_empty() && !to.is_empty() => Some(clock.days(from, to)?),
        _ => None,
    };
    let non_empty = |name| {
        params
            .get(name)
            .filter(|v| !v.is_empty())
            .map(str::to_owned)
    };
    Some(Filter {
        status: StatusFilter::parse(params.get("status")),
        month,
        created,
        user_id: non_empty("userId"),
        search: params
            .get("search")
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned),
        installer: InstallerFilter::parse(params.get("installerId")),
    })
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
