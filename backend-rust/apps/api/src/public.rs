//! Routes that need no sign-in.

use std::{net::SocketAddr, sync::Arc};

use axum::{
    Json,
    extract::{ConnectInfo, State},
    http::{HeaderMap, StatusCode, Uri},
    response::{IntoResponse, Response},
};
use salfanet_domain::company;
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
