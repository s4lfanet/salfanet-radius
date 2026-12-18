//! The activity log (`services/activity-log.service.ts`).

use salfanet_platform::time::now_utc_ms;
use serde_json::Value;
use sqlx::MySqlPool;
use uuid::Uuid;

pub struct Entry<'a> {
    pub username: &'a str,
    pub role: Option<&'a str>,
    pub action: &'a str,
    pub description: String,
    pub module: &'a str,
    /// `x-forwarded-for`, else `x-real-ip`, else `unknown`; `None` where the
    /// legacy caller passes no request.
    pub ip_address: Option<&'a str>,
    pub metadata: Option<Value>,
}

/// Records an action. Like the legacy logger it never fails the request: a
/// log that cannot be written is itself logged and dropped.
pub async fn record(pool: &MySqlPool, entry: Entry<'_>) {
    let result = sqlx::query(
        "INSERT INTO activity_logs
           (id, username, userRole, action, description, module, status, ipAddress, metadata, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, 'success', ?, ?, ?)",
    )
    .bind(Uuid::new_v4().to_string())
    .bind(entry.username)
    .bind(entry.role)
    .bind(entry.action)
    .bind(&entry.description)
    .bind(entry.module)
    .bind(entry.ip_address)
    .bind(entry.metadata.map(|m| m.to_string()))
    .bind(now_utc_ms())
    .execute(pool)
    .await;
    if let Err(error) = result {
        tracing::error!(%error, action = entry.action, "cannot write the activity log");
    }
}
