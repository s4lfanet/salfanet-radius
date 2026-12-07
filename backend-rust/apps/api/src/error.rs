//! Error bodies copy the legacy `middleware/api-auth.ts` shapes, because web
//! and Flutter clients read them.

use axum::{
    Json,
    http::StatusCode,
    response::{IntoResponse, Response},
};
use salfanet_auth::AuthError;
use serde_json::json;

pub enum ApiError {
    Unauthorized,
    Internal(AuthError),
}

impl From<AuthError> for ApiError {
    fn from(error: AuthError) -> Self {
        match error {
            AuthError::Unauthenticated => Self::Unauthorized,
            other @ AuthError::Database(_) => Self::Internal(other),
        }
    }
}

impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        let (status, message) = match self {
            Self::Unauthorized => (StatusCode::UNAUTHORIZED, "Unauthorized"),
            Self::Internal(error) => {
                // The cause goes to the log, never to the client.
                tracing::error!(error = ?error, "request failed");
                (StatusCode::INTERNAL_SERVER_ERROR, "Internal server error")
            }
        };
        (status, Json(json!({ "success": false, "error": message }))).into_response()
    }
}
