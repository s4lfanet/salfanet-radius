//! Areas and service plans. The legacy backend caches the first two in Redis;
//! reading the database directly is always at least as fresh.

use chrono::NaiveDateTime;
use serde::Serialize;
use sqlx::{FromRow, MySqlPool, QueryBuilder};

use crate::json;

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct Area {
    id: String,
    name: String,
    description: Option<String>,
    is_active: bool,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    /// The legacy response also carries Prisma's `_count` object.
    #[sqlx(skip)]
    #[serde(rename = "_count")]
    count: UserCount,
    user_count: i64,
}

#[derive(Serialize, Default)]
struct UserCount {
    users: i64,
}

pub async fn areas(pool: &MySqlPool) -> Result<Vec<Area>, sqlx::Error> {
    let mut areas: Vec<Area> = sqlx::query_as(
        "SELECT a.id, a.name, a.description, a.isActive, a.createdAt, a.updatedAt,
                (SELECT COUNT(*) FROM pppoe_users u WHERE u.areaId = a.id) AS userCount
         FROM pppoe_areas a ORDER BY a.name ASC",
    )
    .fetch_all(pool)
    .await?;
    for area in &mut areas {
        area.count.users = area.user_count;
    }
    Ok(areas)
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct PppoeProfile {
    id: String,
    name: String,
    price: i32,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    description: Option<String>,
    download_speed: i32,
    upload_speed: i32,
    rate_limit: Option<String>,
    group_name: String,
    mikrotik_profile_name: Option<String>,
    ip_pool_name: Option<String>,
    ip_pool_range: Option<String>,
    local_address: Option<String>,
    radius_pool_name: Option<String>,
    last_router_id: Option<String>,
    hpp: Option<i32>,
    ppn_active: bool,
    ppn_rate: i32,
    is_active: bool,
    hidden_from_public: bool,
    #[serde(serialize_with = "json::utc_option")]
    last_sync_at: Option<NaiveDateTime>,
    synced_to_radius: bool,
    validity_unit: String,
    validity_value: i32,
    shared_user: bool,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct PppoeProfileUsage {
    #[serde(flatten)]
    #[sqlx(flatten)]
    profile: PppoeProfile,
    user_count: i64,
}

pub(crate) const PROFILE_COLUMNS: &str = "p.id, p.name, p.price, p.createdAt, p.updatedAt,
    p.description, p.downloadSpeed, p.uploadSpeed, p.rateLimit, p.groupName,
    p.mikrotikProfileName, p.ipPoolName, p.ipPoolRange, p.localAddress, p.radiusPoolName,
    p.lastRouterId, p.hpp, p.ppnActive, p.ppnRate, p.isActive, p.hiddenFromPublic,
    p.lastSyncAt, p.syncedToRadius, p.validityUnit, p.validityValue, p.sharedUser";

pub async fn pppoe_profiles(pool: &MySqlPool) -> Result<Vec<PppoeProfileUsage>, sqlx::Error> {
    let mut query = QueryBuilder::new("SELECT ");
    query.push(PROFILE_COLUMNS).push(
        ", (SELECT COUNT(*) FROM pppoe_users u WHERE u.profileId = p.id) AS userCount
         FROM pppoe_profiles p ORDER BY p.createdAt DESC",
    );
    query.build_query_as().fetch_all(pool).await
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct HotspotProfile {
    id: String,
    name: String,
    shared_users: i32,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    agent_access: bool,
    cost_price: i32,
    e_voucher_access: bool,
    group_profile: Option<String>,
    is_active: bool,
    reseller_fee: i32,
    selling_price: i32,
    speed: String,
    validity_unit: String,
    validity_value: i32,
    usage_quota: Option<i64>,
    usage_duration: Option<i32>,
    usage_duration_unit: String,
}

pub async fn hotspot_profiles(pool: &MySqlPool) -> Result<Vec<HotspotProfile>, sqlx::Error> {
    let mut profiles: Vec<HotspotProfile> = sqlx::query_as(
        "SELECT id, name, sharedUsers, createdAt, updatedAt, agentAccess, costPrice,
                eVoucherAccess, groupProfile, isActive, resellerFee, sellingPrice, speed,
                validityUnit, validityValue, usageQuota, usageDuration, usageDurationUnit
         FROM hotspot_profiles ORDER BY createdAt DESC",
    )
    .fetch_all(pool)
    .await?;
    for profile in &mut profiles {
        // Legacy `usageQuota ? Number(usageQuota) : null`: zero reads as unlimited.
        profile.usage_quota = profile.usage_quota.filter(|q| *q != 0);
    }
    Ok(profiles)
}

/// What the public registration form lists.
#[derive(Serialize, FromRow)]
pub struct PublicArea {
    id: String,
    name: String,
}

/// Active areas by name, for `GET /api/public/areas`.
pub async fn public_areas(pool: &MySqlPool) -> Result<Vec<PublicArea>, sqlx::Error> {
    sqlx::query_as("SELECT id, name FROM pppoe_areas WHERE isActive = 1 ORDER BY name ASC")
        .fetch_all(pool)
        .await
}
