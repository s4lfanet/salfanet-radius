//! `POST`, `PUT` and `DELETE /api/pppoe/areas`. Messages and status codes are
//! the legacy ones, Indonesian text included.

use std::sync::Arc;

use axum::{
    Json,
    body::Bytes,
    extract::{RawQuery, State},
    http::{HeaderMap, StatusCode},
};
use salfanet_domain::{
    areas::{self, Fields},
    audit::{self, Entry},
};
use serde_json::{Value, json};

use crate::{
    AppState,
    admin::{actor, failed, require_admin},
    body::{Body, text},
    cache::AREAS_KEY,
    error::ApiError,
    query::Params,
};

const INTERNAL: &str = "Internal server error";

fn rejected(status: StatusCode, message: impl Into<String>) -> ApiError {
    ApiError::Rejected(status, message.into())
}

/// Name, description and active flag of a create or update. `None` means the
/// legacy handler would answer 500 (a truthy value of the wrong type).
struct Input {
    id: Option<String>,
    name: Option<String>,
    fields: Fields,
}

fn input(body: &Body) -> Option<Input> {
    Some(Input {
        id: text(body, "id").ok()?,
        name: text(body, "name").ok()?,
        fields: Fields {
            name: String::new(),
            description: text(body, "description").ok()?,
            // Only a literal `false` switches an area off.
            is_active: body.get("isActive") != Some(&Value::Bool(false)),
        },
    })
}

pub async fn create(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    bytes: Bytes,
) -> Result<Json<Value>, ApiError> {
    let (admin, _) = require_admin(&state, &headers, &["customers.edit"]).await?;
    let internal = failed(INTERNAL);
    let body = Body::parse(&bytes).ok_or(ApiError::Failed(INTERNAL))?;
    if !body.has("name") {
        return Err(rejected(StatusCode::BAD_REQUEST, "Nama area wajib diisi"));
    }
    let Some(Input {
        name, mut fields, ..
    }) = input(&body)
    else {
        return Err(ApiError::Failed(INTERNAL));
    };
    let name = name.ok_or(ApiError::Failed(INTERNAL))?;
    if areas::name_taken(&state.pool, &name)
        .await
        .map_err(&internal)?
    {
        return Err(rejected(
            StatusCode::BAD_REQUEST,
            format!("Area \"{name}\" sudah ada"),
        ));
    }
    fields.name = name;
    let area = areas::create(&state.pool, &fields)
        .await
        .map_err(&internal)?;

    audit::record(
        &state.pool,
        Entry {
            username: &actor(&admin),
            role: Some(&admin.role),
            action: "CREATE_AREA",
            description: format!("Area \"{}\" dibuat", area.name),
            module: "pppoe",
            ip_address: Some(&client_address(&headers)),
            metadata: Some(json!({ "areaId": area.id, "areaName": area.name })),
        },
    )
    .await;
    // Legacy deletes the cached list after the write and the log entry (ADR 020).
    state.cache.delete(AREAS_KEY).await;
    Ok(Json(json!({ "area": area, "success": true })))
}

pub async fn update(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    bytes: Bytes,
) -> Result<Json<Value>, ApiError> {
    let (admin, _) = require_admin(&state, &headers, &["customers.edit"]).await?;
    let internal = failed(INTERNAL);
    let body = Body::parse(&bytes).ok_or(ApiError::Failed(INTERNAL))?;
    if !body.has("id") {
        return Err(rejected(StatusCode::BAD_REQUEST, "ID area wajib diisi"));
    }
    if !body.has("name") {
        return Err(rejected(StatusCode::BAD_REQUEST, "Nama area wajib diisi"));
    }
    let Some(Input {
        id,
        name,
        mut fields,
    }) = input(&body)
    else {
        return Err(ApiError::Failed(INTERNAL));
    };
    let (Some(id), Some(name)) = (id, name) else {
        return Err(ApiError::Failed(INTERNAL));
    };

    let existing = areas::find(&state.pool, &id)
        .await
        .map_err(&internal)?
        .ok_or_else(|| rejected(StatusCode::NOT_FOUND, "Area tidak ditemukan"))?;
    // Compared exactly here; the lookup below uses the column's collation.
    if name != existing.name
        && areas::name_taken(&state.pool, &name)
            .await
            .map_err(&internal)?
    {
        return Err(rejected(
            StatusCode::BAD_REQUEST,
            format!("Area \"{name}\" sudah ada"),
        ));
    }
    fields.name = name;
    let area = areas::update(&state.pool, &id, &fields)
        .await
        .map_err(&internal)?;

    audit::record(
        &state.pool,
        Entry {
            username: &actor(&admin),
            role: Some(&admin.role),
            action: "UPDATE_AREA",
            description: format!("Area \"{}\" diperbarui", area.name),
            module: "pppoe",
            ip_address: Some(&client_address(&headers)),
            metadata: Some(json!({ "areaId": area.id, "areaName": area.name })),
        },
    )
    .await;
    state.cache.delete(AREAS_KEY).await;
    Ok(Json(json!({ "area": area, "success": true })))
}

pub async fn delete(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    RawQuery(raw): RawQuery,
) -> Result<Json<Value>, ApiError> {
    let (admin, _) = require_admin(&state, &headers, &["customers.delete"]).await?;
    let internal = failed(INTERNAL);
    let id = Params::parse(raw.as_deref())
        .non_empty("id")
        .ok_or_else(|| rejected(StatusCode::BAD_REQUEST, "ID area wajib diisi"))?;

    let area = areas::find(&state.pool, &id)
        .await
        .map_err(&internal)?
        .ok_or_else(|| rejected(StatusCode::NOT_FOUND, "Area tidak ditemukan"))?;
    let customers = areas::customer_count(&state.pool, &id)
        .await
        .map_err(&internal)?;
    if customers > 0 {
        return Err(rejected(
            StatusCode::BAD_REQUEST,
            format!(
                "Tidak dapat menghapus area \"{}\" karena masih memiliki {customers} pelanggan",
                area.name
            ),
        ));
    }
    areas::delete(&state.pool, &id).await.map_err(&internal)?;

    audit::record(
        &state.pool,
        Entry {
            username: &actor(&admin),
            role: Some(&admin.role),
            action: "DELETE_AREA",
            description: format!("Area \"{}\" dihapus", area.name),
            module: "pppoe",
            ip_address: Some(&client_address(&headers)),
            metadata: Some(json!({ "areaId": id, "areaName": area.name })),
        },
    )
    .await;
    state.cache.delete(AREAS_KEY).await;
    Ok(Json(
        json!({ "success": true, "message": "Area berhasil dihapus" }),
    ))
}

/// Where the activity log says a request came from.
pub(crate) fn client_address(headers: &HeaderMap) -> String {
    ["x-forwarded-for", "x-real-ip"]
        .into_iter()
        .filter_map(|name| headers.get(name)?.to_str().ok())
        .find(|v| !v.is_empty())
        .unwrap_or("unknown")
        .to_owned()
}
