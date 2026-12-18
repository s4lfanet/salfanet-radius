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
    Forbidden,
    NotFound(&'static str),
    BadRequest(&'static str),
    /// A failed route whose body is `{ success: false, error }` with status 500.
    Unsuccessful(&'static str),
    InvalidUserId,
    /// A refusal with its own status: `{ error }`.
    Rejected(StatusCode, String),
    /// A failure that is not a query: `{ error }` with status 500.
    Failed(&'static str),
    /// `{ success: false, error }` with a message that reaches the client.
    Message(String),
    Internal(AuthError),
    /// A query parameter the legacy route fails on; it answers 500.
    BadParameter {
        message: &'static str,
    },
    /// A failed read, with the message the legacy route returns for it.
    Query {
        error: sqlx::Error,
        message: &'static str,
    },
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
            Self::Query { error, message } => {
                tracing::error!(error = ?error, "query failed");
                // Legacy handlers omit `success` here.
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({ "error": message })),
                )
                    .into_response();
            }
            Self::Rejected(status, message) => {
                return (status, Json(json!({ "error": message }))).into_response();
            }
            Self::Failed(message) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({ "error": message })),
                )
                    .into_response();
            }
            Self::Message(message) => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({ "success": false, "error": message })),
                )
                    .into_response();
            }
            Self::BadRequest(message) => {
                return (StatusCode::BAD_REQUEST, Json(json!({ "error": message })))
                    .into_response();
            }
            Self::Unsuccessful(message) => (StatusCode::INTERNAL_SERVER_ERROR, message),
            Self::InvalidUserId => {
                return (
                    StatusCode::BAD_REQUEST,
                    Json(
                        json!({ "success": false, "error": "Invalid user ID", "permissions": [] }),
                    ),
                )
                    .into_response();
            }
            Self::NotFound(message) => {
                return (StatusCode::NOT_FOUND, Json(json!({ "error": message }))).into_response();
            }
            Self::BadParameter { message } => {
                return (
                    StatusCode::INTERNAL_SERVER_ERROR,
                    Json(json!({ "error": message })),
                )
                    .into_response();
            }
            Self::Forbidden => (StatusCode::FORBIDDEN, "Forbidden: Insufficient permissions"),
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
