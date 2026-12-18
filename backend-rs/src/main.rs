//! Salfanet backend Rust (strangler fig, tahap 1).
//!
//! Aturan tahap ini:
//! - Hanya endpoint read-only tanpa efek samping dan tanpa autentikasi.
//! - Bentuk JSON, status HTTP, dan urutan data identik dengan backend Next.js.
//! - Berjalan di port terpisah (default 3101). Tidak ada yang mengarahkan trafik ke sini
//!   sampai reverse proxy diubah secara manual setelah persetujuan (lihat docs/deployment/RUST_STRANGLER.md).
//! - Tidak pernah menulis ke database.

mod routes;

use std::{net::SocketAddr, time::Duration};

use sqlx::mysql::MySqlPoolOptions;

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("RUST_BACKEND_PORT").ok().and_then(|v| v.parse().ok()).unwrap_or(3101);
    // Hanya loopback: proses ini tidak boleh terbuka ke jaringan.
    let addr = SocketAddr::from(([127, 0, 0, 1], port));

    let pool = match std::env::var("DATABASE_URL") {
        Ok(url) => {
            // Pool kecil dan malas: tidak membuka koneksi sampai request pertama.
            let max: u32 = std::env::var("RUST_DB_MAX_CONNECTIONS").ok().and_then(|v| v.parse().ok()).unwrap_or(3);
            MySqlPoolOptions::new()
                .max_connections(max)
                .acquire_timeout(Duration::from_secs(5))
                .idle_timeout(Duration::from_secs(60))
                .connect_lazy(&routes::normalize_database_url(&url))
                .ok()
        }
        Err(_) => None,
    };

    let app = routes::router(routes::AppState { pool });
    let listener = tokio::net::TcpListener::bind(addr).await.expect("gagal bind port");
    eprintln!("[salfanet-backend-rs] listening on http://{addr}");
    axum::serve(listener, app).with_graceful_shutdown(shutdown_signal()).await.expect("server error");
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let term = async {
        if let Ok(mut s) = tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            s.recv().await;
        }
    };
    #[cfg(not(unix))]
    let term = std::future::pending::<()>();
    tokio::select! { _ = ctrl_c => {}, _ = term => {} }
}
