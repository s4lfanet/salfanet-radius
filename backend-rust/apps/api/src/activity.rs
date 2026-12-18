//! Handlers for what the admin shell and dashboard poll.

use std::{collections::BTreeMap, sync::Arc};

use axum::{
    Json,
    body::Bytes,
    extract::{Path, RawQuery, State},
    http::HeaderMap,
};
use chrono::{DateTime, NaiveDate, NaiveDateTime, Utc};
use salfanet_auth::Permissions;
use salfanet_domain::{
    activity::{self, ManualPaymentFilter, NotificationFilter},
    analytics, customers, dashboard, invoices, overview,
    period::CompanyClock,
};
use serde_json::{Value, json};

use crate::{
    AppState,
    admin::{admin_session, failed, require},
    body::Body,
    error::ApiError,
    query::{Params, year_month},
};

pub async fn notifications(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["notifications.view"]).await?;
    let params = Params::parse(raw.as_deref());
    let bad = ApiError::BadParameter {
        message: "Internal server error",
    };

    let limit = match params.get("limit") {
        None | Some("") => Some(10),
        Some(_) => params.number("limit").and_then(|n| u64::try_from(n).ok()),
    };
    let since = match params.get("since") {
        None | Some("") => Some(None),
        Some(text) => instant(text).map(Some),
    };
    let (Some(limit), Some(since)) = (limit, since) else {
        return Err(bad);
    };
    let filter = NotificationFilter {
        unread_only: params.get("unreadOnly") == Some("true"),
        kind: params.non_empty("type"),
        since,
        limit,
    };

    let (list, unread, types) = tokio::try_join!(
        activity::notifications(&state.pool, &filter),
        activity::unread_notifications(&state.pool),
        activity::notification_types(&state.pool),
    )
    .map_err(failed("Internal server error"))?;
    Ok(Json(json!({
        "success": true,
        "notifications": list,
        "unreadCount": unread,
        "categoryCounts": types,
    })))
}

/// An ISO timestamp with offset, or a date meaning midnight UTC.
fn instant(text: &str) -> Option<NaiveDateTime> {
    DateTime::parse_from_rfc3339(text)
        .map(|t| t.naive_utc())
        .ok()
        .or_else(|| {
            NaiveDate::parse_from_str(text, "%Y-%m-%d")
                .ok()?
                .and_hms_opt(0, 0, 0)
        })
}

/// `PUT /api/notifications`: mark some or all as read.
pub async fn mark_notifications_read(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    bytes: Bytes,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["notifications.manage"]).await?;
    let internal = || ApiError::Failed("Internal server error");
    let body = Body::parse(&bytes).ok_or_else(internal)?;

    let ids = if body.has("markAll") {
        None
    } else if let Some(Value::Array(list)) = body.get("notificationIds") {
        // Prisma rejects anything but strings.
        let ids: Option<Vec<String>> = list.iter().map(|v| v.as_str().map(str::to_owned)).collect();
        Some(ids.ok_or_else(internal)?)
    } else {
        return Err(ApiError::BadRequest(
            "Permintaan tidak valid: isi notificationIds[] atau markAll",
        ));
    };
    activity::mark_read(&state.pool, ids.as_deref())
        .await
        .map_err(failed("Internal server error"))?;
    Ok(Json(json!({ "message": "Notifikasi ditandai dibaca" })))
}

/// `DELETE /api/notifications?id=`, `?ids=a,b` or `?read=true`.
///
/// The messages are Indonesian, as in the legacy handler since #238.
pub async fn delete_notifications(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["notifications.manage"]).await?;
    let params = Params::parse(raw.as_deref());
    let failed = failed("Internal server error");

    // Everything already read, including what the list does not show. Checked first, as in the legacy code.
    if params.get("read") == Some("true") {
        let count = activity::delete_read_notifications(&state.pool)
            .await
            .map_err(&failed)?;
        return Ok(Json(
            json!({ "message": format!("{count} notifikasi dihapus"), "count": count }),
        ));
    }
    if let Some(ids) = params.non_empty("ids") {
        let ids = list(Some(&ids));
        if ids.is_empty() {
            return Err(ApiError::BadRequest("ID notifikasi wajib diisi"));
        }
        activity::delete_notifications(&state.pool, &ids)
            .await
            .map_err(&failed)?;
        return Ok(Json(
            json!({ "message": format!("{} notifikasi dihapus", ids.len()), "count": ids.len() }),
        ));
    }
    let id = params
        .non_empty("id")
        .ok_or(ApiError::BadRequest("ID notifikasi wajib diisi"))?;
    // Deleting a notification that is not there is an error in the legacy code.
    if !activity::delete_notification(&state.pool, &id)
        .await
        .map_err(&failed)?
    {
        return Err(ApiError::Failed("Internal server error"));
    }
    Ok(Json(json!({ "message": "Notifikasi dihapus" })))
}

pub async fn manual_payments(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["invoices.view"]).await?;
    let params = Params::parse(raw.as_deref());
    // This route's error body carries `success: false`.
    const MESSAGE: &str = "Failed to fetch manual payments";

    let status = match params.get("status") {
        None | Some("" | "ALL") => None,
        Some("PENDING") => Some("PENDING"),
        Some("APPROVED") => Some("APPROVED"),
        Some("REJECTED") => Some("REJECTED"),
        Some(_) => return Err(ApiError::Unsuccessful(MESSAGE)),
    };
    let query_failed = |error| {
        tracing::error!(error = ?error, "query failed");
        ApiError::Unsuccessful(MESSAGE)
    };
    let created = match params.get("month").and_then(year_month) {
        Some((year, month)) => CompanyClock::load(&state.pool, state.fallback_timezone)
            .await
            .map_err(query_failed)?
            .month(year, month),
        None => None,
    };
    let filter = ManualPaymentFilter {
        user_id: params.non_empty("userId"),
        status,
        created,
    };
    let data = activity::manual_payments(&state.pool, &filter)
        .await
        .map_err(query_failed)?;
    Ok(Json(json!({ "success": true, "data": data })))
}

pub async fn registrations(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["registrations.view"]).await?;
    let params = Params::parse(raw.as_deref());
    let status = params.non_empty("status").filter(|s| s != "all");
    let search = params.non_empty("search");

    let (list, counts) = tokio::try_join!(
        activity::registrations(&state.pool, status.as_deref(), search.as_deref()),
        activity::registration_statuses(&state.pool),
    )
    .map_err(failed("Failed to fetch registrations"))?;
    let of = |status: &str| {
        counts
            .iter()
            .find(|(s, _)| s == status)
            .map_or(0, |(_, n)| *n)
    };
    Ok(Json(json!({
        "registrations": list,
        "stats": {
            "total": list.len(),
            "pending": of("PENDING"),
            "approved": of("APPROVED"),
            "installed": of("INSTALLED"),
            "active": of("ACTIVE"),
            "rejected": of("REJECTED"),
        },
    })))
}

/// Anyone may read their own permissions, since menus are built from them.
pub async fn user_permissions(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let admin = admin_session(&state, &headers).await?;
    if admin.id != id {
        require(&state, &headers, &["users.view"]).await?;
    }
    if id == "undefined" || id == "null" {
        return Err(ApiError::InvalidUserId);
    }
    Ok(Json(match Permissions::of_user(&state.pool, &id).await {
        Ok(found) => json!({
            "success": true,
            "permissions": found.as_ref().map(|p| p.keys().collect::<Vec<_>>()).unwrap_or_default(),
        }),
        // The legacy route keeps the menu usable instead of failing.
        Err(error) => {
            tracing::error!(error = ?error, "cannot load permissions");
            json!({ "success": true, "permissions": [], "warning": "Failed to load permissions" })
        }
    }))
}

pub async fn invoice_counts(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["invoices.view"]).await?;
    let ids = list(Params::parse(raw.as_deref()).get("userIds"));
    if ids.is_empty() {
        return Err(ApiError::BadRequest("User IDs are required"));
    }
    let counts: BTreeMap<String, i64> = invoices::unpaid_counts(&state.pool, ids)
        .await
        .map_err(failed("Failed to get invoice counts"))?;
    Ok(Json(json!({ "success": true, "counts": counts })))
}

fn list(value: Option<&str>) -> Vec<String> {
    value
        .unwrap_or_default()
        .split(',')
        .filter(|v| !v.is_empty())
        .map(str::to_owned)
        .collect()
}

pub async fn online_status(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["customers.view"]).await?;
    let usernames: Vec<String> = list(Params::parse(raw.as_deref()).get("usernames"))
        .iter()
        .map(|u| u.trim().to_owned())
        .filter(|u| !u.is_empty())
        .collect();
    let status = customers::online_status(&state.pool, usernames)
        .await
        .map_err(failed("Internal server error"))?;
    Ok(Json(json!({
        "online": status.online,
        "onlineCount": status.online.len(),
        "total": status.statuses.len(),
        "statusMap": status.statuses,
        "timestamp": Utc::now().format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string(),
    })))
}

pub async fn payment_activity(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["dashboard.view"]).await?;
    let limit = Params::parse(raw.as_deref())
        .number("limit")
        .filter(|n| *n != 0)
        .unwrap_or(15)
        .clamp(1, 50)
        .unsigned_abs();
    let activities = dashboard::payment_activity(&state.pool, limit)
        .await
        .map_err(|error| {
            tracing::error!(error = ?error, "query failed");
            ApiError::Unsuccessful("Failed to fetch payment activity")
        })?;
    Ok(Json(json!({ "success": true, "activities": activities })))
}

pub async fn new_customers(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["dashboard.view"]).await?;
    const MESSAGE: &str = "Failed to fetch new customers";
    let (year, month) = Params::parse(raw.as_deref())
        .get("month")
        .and_then(year_month)
        .unwrap_or_else(|| dashboard::current_month(state.fallback_timezone, Utc::now()));
    let month = i32::try_from(month).map_err(|_| ApiError::Unsuccessful(MESSAGE))?;
    let (first, from, to) =
        dashboard::utc_month(year, month).ok_or(ApiError::Unsuccessful(MESSAGE))?;

    let customers = dashboard::new_customers(&state.pool, from, to)
        .await
        .map_err(|error| {
            tracing::error!(error = ?error, "query failed");
            ApiError::Unsuccessful(MESSAGE)
        })?;
    // The legacy label echoes the requested numbers, overflow included.
    let label = if (1..=12).contains(&month) {
        first.format("%Y-%m").to_string()
    } else {
        format!("{year}-{month:02}")
    };
    Ok(Json(json!({
        "success": true,
        "month": label,
        "count": customers.len(),
        "customers": customers,
    })))
}

pub async fn dashboard_stats(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["dashboard.view"]).await?;
    // The legacy handler answers with the error text itself.
    let requested = Params::parse(raw.as_deref())
        .get("month")
        .and_then(year_month)
        .map(|(year, month)| (year, i64::from(month) - 1));
    let body = overview::stats(&state.pool, state.fallback_timezone, requested)
        .await
        .map_err(|error| {
            tracing::error!(error = ?error, "dashboard failed");
            ApiError::Message(error.to_string())
        })?;
    // "success" leads the legacy object.
    let mut ordered = serde_json::Map::new();
    ordered.insert("success".to_owned(), json!(true));
    if let Value::Object(stats) = body {
        ordered.extend(stats);
    }
    Ok(Json(Value::Object(ordered)))
}

pub async fn dashboard_analytics(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["dashboard.view"]).await?;
    let requested = Params::parse(raw.as_deref())
        .non_empty("type")
        .unwrap_or_else(|| "all".to_owned());
    let data = analytics::analytics(&state.pool, state.fallback_timezone, &requested)
        .await
        .map_err(|error| {
            tracing::error!(error = ?error, "analytics failed");
            ApiError::Message(error.to_string())
        })?;
    Ok(Json(json!({ "success": true, "data": data })))
}

pub async fn revenue_trend(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    require(&state, &headers, &["dashboard.view"]).await?;
    // `Number(days)`; anything but the three offered periods means 30.
    let requested = Params::parse(raw.as_deref())
        .get("days")
        .and_then(|d| d.trim().parse::<f64>().ok());
    let days = [7, 30, 90]
        .into_iter()
        .find(|d| requested == Some(f64::from(*d)))
        .map_or(30, i64::from);

    let (series, totals) = dashboard::revenue_trend(&state.pool, state.fallback_timezone, days)
        .await
        .map_err(|error| {
            tracing::error!(error = ?error, "query failed");
            ApiError::Unsuccessful("Gagal memuat tren pendapatan")
        })?;
    Ok(Json(json!({
        "success": true,
        "days": days,
        "series": series,
        "totals": totals,
    })))
}
