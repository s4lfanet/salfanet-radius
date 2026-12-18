//! `POST /api/pppoe/installers`. There is no delete: an installer is
//! deactivated so that the customers it installed keep that history.

use std::sync::Arc;

use axum::{
    Json,
    body::Bytes,
    extract::State,
    http::{HeaderMap, StatusCode},
};
use salfanet_domain::{
    audit::{self, Entry},
    installers,
};
use serde_json::{Value, json};

use crate::{
    AppState,
    admin::{actor, require_admin},
    body::Body,
    error::ApiError,
};

const MAX_NAME_UNITS: usize = 100;

/// JavaScript `\s`: also non-breaking and ideographic spaces and the byte
/// order mark, but not U+0085.
fn is_js_space(c: char) -> bool {
    matches!(c, '\u{feff}') || (c.is_whitespace() && c != '\u{85}')
}

/// `name.trim().replace(/\s+/g, ' ')`
fn tidy(name: &str) -> String {
    name.split(is_js_space)
        .filter(|part| !part.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
}

pub async fn create(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    bytes: Bytes,
) -> Result<(StatusCode, Json<Value>), ApiError> {
    let (admin, _) = require_admin(&state, &headers, &["customers.edit"]).await?;
    let failed = |error: sqlx::Error| {
        tracing::error!(error = ?error, "cannot add installer");
        ApiError::Failed("Gagal menambah instalatur")
    };
    let rejected = |status, message: String| ApiError::Rejected(status, message);

    // A body that cannot be read counts as an empty one here.
    let body = Body::parse(&bytes);
    let name = body
        .as_ref()
        .and_then(|b| b.get("name"))
        .and_then(Value::as_str)
        .map(tidy)
        .unwrap_or_default();
    if name.is_empty() {
        return Err(rejected(
            StatusCode::BAD_REQUEST,
            "Nama instalatur wajib diisi".into(),
        ));
    }
    if name.encode_utf16().count() > MAX_NAME_UNITS {
        return Err(rejected(
            StatusCode::BAD_REQUEST,
            "Nama instalatur maksimal 100 karakter".into(),
        ));
    }
    if let Some(active) = installers::existing_status(&state.pool, &name)
        .await
        .map_err(failed)?
    {
        let message = if active {
            format!("Instalatur \"{name}\" sudah ada")
        } else {
            format!(
                "Instalatur \"{name}\" sudah ada dan sedang nonaktif. Aktifkan kembali dari daftar."
            )
        };
        return Err(rejected(StatusCode::CONFLICT, message));
    }

    let is_active = body.as_ref().and_then(|b| b.get("isActive")) != Some(&Value::Bool(false));
    let mut installer = installers::create(&state.pool, &name, is_active)
        .await
        .map_err(failed)?;
    installer.set_customer_count(0);

    audit::record(
        &state.pool,
        Entry {
            username: &actor(&admin),
            role: Some(&admin.role),
            action: "CREATE_INSTALLER",
            description: format!("Instalatur \"{}\" ditambahkan", installer.name()),
            module: "pppoe",
            // The legacy handler logs without the request, so no address.
            ip_address: None,
            metadata: Some(json!({ "installerId": installer.id() })),
        },
    )
    .await;
    Ok((StatusCode::CREATED, Json(json!({ "installer": installer }))))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tidies_names_like_javascript() {
        assert_eq!(tidy("  Tim \t\n Lapangan\u{a0}A  "), "Tim Lapangan A");
        assert_eq!(tidy("\u{feff}Budi\u{3000}"), "Budi");
        assert_eq!(tidy("a\u{85}b"), "a\u{85}b");
        assert_eq!(tidy("   "), "");
    }
}
