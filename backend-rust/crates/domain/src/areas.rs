//! Customer areas: create, change, delete (`/api/pppoe/areas`).

use chrono::NaiveDateTime;
use salfanet_platform::time::now_utc_ms;
use serde::Serialize;
use sqlx::{FromRow, MySqlPool};
use uuid::Uuid;

use crate::json;

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Area {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub is_active: bool,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
}

pub async fn find(pool: &MySqlPool, id: &str) -> Result<Option<Area>, sqlx::Error> {
    sqlx::query_as(
        "SELECT id, name, description, isActive, createdAt, updatedAt FROM pppoe_areas WHERE id = ?",
    )
        .bind(id)
        .fetch_optional(pool)
        .await
}

/// Whether some area already has this name (the column's collation decides
/// what counts as the same).
pub async fn name_taken(pool: &MySqlPool, name: &str) -> Result<bool, sqlx::Error> {
    sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM pppoe_areas WHERE name = ?)")
        .bind(name)
        .fetch_one(pool)
        .await
}

pub struct Fields {
    pub name: String,
    pub description: Option<String>,
    pub is_active: bool,
}

pub async fn create(pool: &MySqlPool, fields: &Fields) -> Result<Area, sqlx::Error> {
    let id = Uuid::new_v4().to_string();
    let now = now_utc_ms();
    sqlx::query(
        "INSERT INTO pppoe_areas (id, name, description, isActive, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, ?)",
    )
    .bind(&id)
    .bind(&fields.name)
    .bind(&fields.description)
    .bind(fields.is_active)
    .bind(now)
    .bind(now)
    .execute(pool)
    .await?;
    find(pool, &id).await?.ok_or(sqlx::Error::RowNotFound)
}

pub async fn update(pool: &MySqlPool, id: &str, fields: &Fields) -> Result<Area, sqlx::Error> {
    sqlx::query(
        "UPDATE pppoe_areas SET name = ?, description = ?, isActive = ?, updatedAt = ?
         WHERE id = ?",
    )
    .bind(&fields.name)
    .bind(&fields.description)
    .bind(fields.is_active)
    .bind(now_utc_ms())
    .bind(id)
    .execute(pool)
    .await?;
    find(pool, id).await?.ok_or(sqlx::Error::RowNotFound)
}

pub async fn customer_count(pool: &MySqlPool, id: &str) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar("SELECT COUNT(*) FROM pppoe_users WHERE areaId = ?")
        .bind(id)
        .fetch_one(pool)
        .await
}

pub async fn delete(pool: &MySqlPool, id: &str) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM pppoe_areas WHERE id = ?")
        .bind(id)
        .execute(pool)
        .await
        .map(|_| ())
}
