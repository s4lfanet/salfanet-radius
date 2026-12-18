//! Routes that need no sign-in.

use std::{net::SocketAddr, sync::Arc};

use axum::{
    Json,
    extract::{ConnectInfo, State},
    http::{HeaderMap, StatusCode, Uri},
    response::{IntoResponse, Response},
};
use salfanet_domain::{banners, catalog, company};
use serde_json::json;

use crate::{
    AppState,
    error::ApiError,
    rate_limit::{self, VERY_RELAXED},
};

/// `GET /api/company/info`
pub async fn company_info(
    State(state): State<Arc<AppState>>,
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    headers: HeaderMap,
    uri: Uri,
) -> Result<Response, ApiError> {
    if state.limiter.limited(
        &headers,
        Some(peer.ip()),
        uri.path(),
        VERY_RELAXED,
        rate_limit::now_ms(),
    ) {
        return Ok((
            StatusCode::TOO_MANY_REQUESTS,
            Json(json!({ "success": false, "error": "Too many requests" })),
        )
            .into_response());
    }
    let info = company::public_info(&state.pool).await.map_err(|error| {
        tracing::error!(error = ?error, "company info failed");
        ApiError::Unsuccessful("Internal server error")
    })?;
    let Some(info) = info else {
        return Ok((
            StatusCode::NOT_FOUND,
            Json(json!({ "success": false, "error": "Company not found" })),
        )
            .into_response());
    };
    // The legacy route asks for "public, max-age=300", but next.config.ts sets
    // no-store on every /api response and wins; the layer in lib.rs does the same.
    Ok(Json(json!({ "success": true, "data": info })).into_response())
}

/// `GET /api/public/areas`: active areas for the registration form. When the
/// read fails the legacy route answers 500 with an empty list and no message.
pub async fn areas(State(state): State<Arc<AppState>>) -> Response {
    match catalog::public_areas(&state.pool).await {
        Ok(areas) => Json(json!({ "success": true, "areas": areas })).into_response(),
        Err(error) => {
            tracing::error!(error = ?error, "public areas failed");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "success": false, "areas": [] })),
            )
                .into_response()
        }
    }
}

/// `GET /api/public/promo-banners`
pub async fn promo_banners(State(state): State<Arc<AppState>>) -> Response {
    match banners::active(&state.pool).await {
        Ok(banners) => Json(json!({ "success": true, "banners": banners })).into_response(),
        Err(error) => {
            tracing::error!(error = ?error, "promo banners failed");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({ "success": false, "error": "Failed to load promo banners" })),
            )
                .into_response()
        }
    }
}

/// `GET /api/public/company`: never fails; a read that fails answers 200 with
/// blank fields, as the legacy route does.
pub async fn public_company(State(state): State<Arc<AppState>>) -> Response {
    let company = company::public_profile(&state.pool)
        .await
        .unwrap_or_else(|error| {
            tracing::error!(error = ?error, "public company failed");
            company::public_profile_unavailable()
        });
    Json(json!({ "success": true, "company": company })).into_response()
}

/// `GET /api/settings/company`: no sign-in, like the legacy route. A failed
/// read answers 500 with a constant message and the fallback company.
pub async fn settings_company(State(state): State<Arc<AppState>>) -> Response {
    match company::settings(&state.pool).await {
        Ok(company) => Json(json!({ "success": true, "company": company })).into_response(),
        Err(error) => {
            tracing::error!(error = ?error, "settings company failed");
            (
                StatusCode::INTERNAL_SERVER_ERROR,
                Json(json!({
                    "error": "Failed to fetch company settings",
                    "company": company::settings_fallback(),
                })),
            )
                .into_response()
        }
    }
}
