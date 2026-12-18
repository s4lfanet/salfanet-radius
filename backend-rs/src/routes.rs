use std::{sync::OnceLock, time::Instant};

use axum::{extract::State, http::StatusCode, routing::get, Json, Router};
use serde::Serialize;
use sqlx::MySqlPool;

#[derive(Clone)]
pub struct AppState {
    pub pool: Option<MySqlPool>,
}

static STARTED: OnceLock<Instant> = OnceLock::new();

pub fn router(state: AppState) -> Router {
    STARTED.get_or_init(Instant::now);
    Router::new()
        .route("/api/health", get(health))
        .route("/api/public/areas", get(public_areas))
        .with_state(state)
}

/// URL Prisma membawa parameter khusus (`connection_limit`, `pool_timeout`) yang tidak dikenal sqlx.
/// Buang query string; pool diatur lewat RUST_DB_MAX_CONNECTIONS.
pub fn normalize_database_url(url: &str) -> String {
    url.split('?').next().unwrap_or(url).to_string()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Health {
    pub name: &'static str,
    pub version: String,
    pub status: &'static str,
    pub timestamp: String,
    pub uptime_seconds: u64,
}

// Kontrak sama dengan backend/src/app/api/health/route.ts.
async fn health() -> Json<Health> {
    let uptime = STARTED.get().map(|s| s.elapsed().as_secs_f64().round() as u64).unwrap_or(0);
    Json(Health {
        name: "Salfanet Radius API",
        version: std::env::var("APP_VERSION").unwrap_or_else(|_| env!("CARGO_PKG_VERSION").to_string()),
        status: "ok",
        // Format sama dengan Date#toISOString() di JavaScript: milidetik + "Z".
        timestamp: chrono::Utc::now().format("%Y-%m-%dT%H:%M:%S%.3fZ").to_string(),
        uptime_seconds: uptime,
    })
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Area {
    pub id: String,
    pub name: String,
}

#[derive(Serialize)]
pub struct AreasResponse {
    pub success: bool,
    pub areas: Vec<Area>,
}

// Kontrak sama dengan backend/src/app/api/public/areas/route.ts:
// area aktif, urut nama naik; gagal -> 500 {success:false, areas:[]}.
async fn public_areas(State(st): State<AppState>) -> (StatusCode, Json<AreasResponse>) {
    let fail = || (StatusCode::INTERNAL_SERVER_ERROR, Json(AreasResponse { success: false, areas: vec![] }));
    let Some(pool) = st.pool.as_ref() else { return fail() };
    match sqlx::query_as::<_, Area>("SELECT id, name FROM pppoe_areas WHERE isActive = 1 ORDER BY name ASC")
        .fetch_all(pool)
        .await
    {
        Ok(areas) => (StatusCode::OK, Json(AreasResponse { success: true, areas })),
        Err(e) => {
            eprintln!("[areas] query gagal: {e}");
            fail()
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use axum::{body::Body, http::Request};
    use http_body_util::BodyExt;
    use tower::ServiceExt;

    async fn get_json(uri: &str) -> (StatusCode, serde_json::Value) {
        let app = router(AppState { pool: None });
        let res = app.oneshot(Request::builder().uri(uri).body(Body::empty()).unwrap()).await.unwrap();
        let status = res.status();
        let bytes = res.into_body().collect().await.unwrap().to_bytes();
        (status, serde_json::from_slice(&bytes).unwrap())
    }

    #[tokio::test]
    async fn health_has_same_fields_and_types_as_nextjs() {
        let (s, v) = get_json("/api/health").await;
        assert_eq!(s, StatusCode::OK);
        let o = v.as_object().unwrap();
        let mut keys: Vec<_> = o.keys().cloned().collect();
        keys.sort();
        assert_eq!(keys, ["name", "status", "timestamp", "uptimeSeconds", "version"]);
        assert_eq!(o["name"], "Salfanet Radius API");
        assert_eq!(o["status"], "ok");
        assert!(o["version"].is_string() && o["uptimeSeconds"].is_u64());
        let ts = o["timestamp"].as_str().unwrap();
        assert_eq!(ts.len(), 24);
        assert!(ts.ends_with('Z') && ts.as_bytes()[19] == b'.');
    }

    #[tokio::test]
    async fn areas_without_database_returns_contract_error_shape() {
        let (s, v) = get_json("/api/public/areas").await;
        assert_eq!(s, StatusCode::INTERNAL_SERVER_ERROR);
        assert_eq!(v, serde_json::json!({"success": false, "areas": []}));
    }

    #[test]
    fn prisma_query_params_are_stripped() {
        assert_eq!(
            normalize_database_url("mysql://u:p@127.0.0.1:3306/db?connection_limit=10&pool_timeout=20"),
            "mysql://u:p@127.0.0.1:3306/db"
        );
    }
}
