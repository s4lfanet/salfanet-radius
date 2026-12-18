//! Installers (`pppoe/installers`) and the shared installer filter.

use chrono::NaiveDateTime;
use serde::Serialize;
use sqlx::{FromRow, MySqlPool};

use crate::json;

/// The `installerId` query parameter used by customer and invoice screens.
#[derive(Debug, PartialEq, Eq)]
pub enum InstallerFilter {
    All,
    Unassigned,
    One(String),
}

impl InstallerFilter {
    pub fn parse(value: Option<&str>) -> Self {
        match value.map(str::trim) {
            None | Some("" | "all") => Self::All,
            Some("none") => Self::Unassigned,
            Some(id) => Self::One(id.to_owned()),
        }
    }
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Installer {
    id: String,
    name: String,
    is_active: bool,
    technician_id: Option<String>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    customer_count: i64,
}

pub async fn list(pool: &MySqlPool, active_only: bool) -> Result<Vec<Installer>, sqlx::Error> {
    sqlx::query_as(
        "SELECT i.id, i.name, i.isActive, i.technician_id AS technicianId, i.createdAt,
                (SELECT COUNT(*) FROM pppoe_users u WHERE u.installer_id = i.id) AS customerCount
         FROM installers i
         WHERE i.isActive = 1 OR NOT ?
         ORDER BY i.isActive DESC, i.name ASC",
    )
    .bind(active_only)
    .fetch_all(pool)
    .await
}

pub async fn unassigned_customers(pool: &MySqlPool) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar("SELECT COUNT(*) FROM pppoe_users WHERE installer_id IS NULL")
        .fetch_one(pool)
        .await
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct NewInstaller {
    id: String,
    name: String,
    is_active: bool,
    technician_id: Option<String>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    /// Always zero for a new one.
    #[sqlx(skip)]
    customer_count: i64,
}

impl NewInstaller {
    pub fn id(&self) -> &str {
        &self.id
    }

    pub fn name(&self) -> &str {
        &self.name
    }

    pub fn set_customer_count(&mut self, count: i64) {
        self.customer_count = count;
    }
}

/// `Some(is_active)` of an installer that already has this name.
pub async fn existing_status(pool: &MySqlPool, name: &str) -> Result<Option<bool>, sqlx::Error> {
    sqlx::query_scalar("SELECT isActive FROM installers WHERE name = ?")
        .bind(name)
        .fetch_optional(pool)
        .await
}

pub async fn create(
    pool: &MySqlPool,
    name: &str,
    is_active: bool,
) -> Result<NewInstaller, sqlx::Error> {
    let id = uuid::Uuid::new_v4().to_string();
    let now = salfanet_platform::time::now_utc_ms();
    sqlx::query(
        "INSERT INTO installers (id, name, isActive, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(name)
    .bind(is_active)
    .bind(now)
    .bind(now)
    .execute(pool)
    .await?;
    sqlx::query_as(
        "SELECT id, name, isActive, technician_id AS technicianId, createdAt, updatedAt
         FROM installers WHERE id = ?",
    )
    .bind(&id)
    .fetch_one(pool)
    .await
}
