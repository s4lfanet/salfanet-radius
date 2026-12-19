//! Admin read routes that replace legacy `/api/*` handlers. Paths, bodies and
//! error messages are the legacy ones.

use std::{net::IpAddr, sync::Arc};

use axum::{
    Json,
    extract::{Path, RawQuery, State},
    http::{HeaderMap, header},
};
use salfanet_auth::{Admin, Permissions};
use salfanet_domain::{
    catalog, customers,
    installers::{self, InstallerFilter},
    invoices::{self, Filter, StatusFilter},
    period::CompanyClock,
    routers,
};
use serde_json::{Value, json};

use crate::{
    AppState,
    error::ApiError,
    query::{Paging, Params, year_month},
};

const INTERNAL: &str = "Internal server error";

/// `checkAuth`: any active admin.
pub(crate) async fn admin_session(
    state: &AppState,
    headers: &HeaderMap,
) -> Result<Admin, ApiError> {
    let cookie = headers
        .get(header::COOKIE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();
    Ok(state.auth.admin(cookie).await?)
}

/// `requirePermission` / `requireAnyPermission`, for handlers that also need
/// to know who is acting.
pub(crate) async fn require_admin(
    state: &AppState,
    headers: &HeaderMap,
    any_of: &[&str],
) -> Result<(Admin, Permissions), ApiError> {
    let admin = admin_session(state, headers).await?;
    let permissions = Permissions::load(&state.pool, &admin).await?;
    if any_of.iter().any(|key| permissions.allows(key)) {
        Ok((admin, permissions))
    } else {
        Err(ApiError::Forbidden)
    }
}

pub(crate) async fn require(
    state: &AppState,
    headers: &HeaderMap,
    any_of: &[&str],
) -> Result<Permissions, ApiError> {
    require_admin(state, headers, any_of)
        .await
        .map(|(_, permissions)| permissions)
}

/// The name the activity log records for an admin.
pub(crate) fn actor(admin: &Admin) -> String {
    admin
        .name
        .clone()
        .filter(|n| !n.is_empty())
        .unwrap_or_else(|| "System".to_owned())
}

pub(crate) fn failed(message: &'static str) -> impl Fn(sqlx::Error) -> ApiError {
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
    Ok(Json(json!({ "areas": areas, "count": areas.len() })))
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
        json!({ "profiles": profiles, "count": profiles.len() }),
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
    });
    if by_installer {
        let summary = invoices::by_installer(&state.pool, &filter)
            .await
            .map_err(&failed)?;
        body["installerSummary"] = json!(summary);
    }
    body["stats"] = json!(stats);
    Ok(Json(body))
}

/// `None` for a date range the legacy code would fail on.
fn invoice_filter(params: &Params, clock: CompanyClock) -> Option<Filter> {
    let month = params
        .get("month")
        .and_then(year_month)
        .and_then(|(year, month)| clock.month(year, month));
    let created = match (params.get("startDate"), params.get("endDate")) {
        (Some(from), Some(to)) if !from.is_empty() && !to.is_empty() => Some(clock.days(from, to)?),
        _ => None,
    };
    Some(Filter {
        status: StatusFilter::parse(params.get("status")),
        month,
        created,
        user_id: params.non_empty("userId"),
        search: params
            .get("search")
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned),
        installer: InstallerFilter::parse(params.get("installerId")),
    })
}

pub async fn customers(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["customers.view"]).await?;
    let params = Params::parse(raw.as_deref());
    let failed = failed(INTERNAL);

    let filter = customers::Filter {
        status: params.non_empty("status"),
        search: params
            .get("search")
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_owned),
        profile_id: params.non_empty("profileId"),
        router_id: params.non_empty("routerId"),
        area_id: params.non_empty("areaId"),
        installer: InstallerFilter::parse(params.get("installerId")),
    };
    let sort = customers::Sort::parse(params.get("sortBy"), params.get("sortOrder"));
    // Unlike the invoice list, bad numbers fall back to the defaults here.
    let page = params
        .number("page")
        .filter(|n| *n != 0)
        .unwrap_or(1)
        .max(1)
        .unsigned_abs();
    let limit = params
        .number("limit")
        .filter(|n| *n != 0)
        .unwrap_or(100)
        .clamp(1, 500)
        .unsigned_abs();
    let offset = (page - 1).saturating_mul(limit);

    let users = customers::list(&state.pool, &filter, sort, offset, limit)
        .await
        .map_err(&failed)?;
    let (total, summary) = tokio::try_join!(
        customers::count(&state.pool, &filter),
        customers::summary(&state.pool),
    )
    .map_err(&failed)?;
    Ok(Json(json!({
        "users": users,
        "summary": summary,
        "count": users.len(),
        "total": total,
        "page": page,
        "limit": limit,
        "totalPages": u64::try_from(total).unwrap_or_default().div_ceil(limit),
    })))
}

pub async fn customer(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["customers.view"]).await?;
    customers::detail(&state.pool, &id)
        .await
        .map_err(failed(INTERNAL))?
        .map(Json)
        .ok_or(ApiError::NotFound("User not found"))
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

/// `GET /api/permissions/role-templates`
pub async fn role_templates(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["users.permissions"]).await?;
    let templates = salfanet_domain::role_templates::templates(&state.pool)
        .await
        .map_err(failed("Failed to fetch role templates"))?;
    Ok(Json(json!({ "success": true, "templates": templates })))
}
