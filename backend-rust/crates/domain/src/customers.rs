//! PPPoE customer list and detail (`services/pppoe.service.ts`). Relations are
//! loaded once per list, not once per row.

use std::collections::HashMap;

use chrono::NaiveDateTime;
use serde::Serialize;
use serde_json::{Map, Value, json};
use sqlx::{FromRow, MySql, MySqlPool, QueryBuilder, Row, mysql::MySqlRow};

use crate::{
    catalog::{PROFILE_COLUMNS, PppoeProfile},
    installers::InstallerFilter,
    json,
    online::{self, Subject},
    routers::{ROUTER_COLUMNS, RouterRecord},
};

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
struct Record {
    id: String,
    username: String,
    customer_id: Option<String>,
    pppoe_customer_id: Option<String>,
    password: String,
    profile_id: Option<String>,
    area_id: Option<String>,
    status: String,
    ip_address: Option<String>,
    mac_address: Option<String>,
    comment: Option<String>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc_option")]
    expired_at: Option<NaiveDateTime>,
    address: Option<String>,
    #[serde(serialize_with = "json::number_option")]
    latitude: Option<f64>,
    #[serde(serialize_with = "json::number_option")]
    longitude: Option<f64>,
    email: Option<String>,
    #[serde(serialize_with = "json::utc_option")]
    last_sync_at: Option<NaiveDateTime>,
    name: String,
    phone: String,
    synced_to_radius: bool,
    router_id: Option<String>,
    subscription_type: String,
    #[serde(serialize_with = "json::utc_option")]
    last_payment_date: Option<NaiveDateTime>,
    billing_day: Option<i32>,
    auto_isolation_enabled: bool,
    postpaid_isolir_mode: String,
    balance: i32,
    auto_renewal: bool,
    connection_type: String,
    fcm_tokens: Option<String>,
    id_card_number: Option<String>,
    id_card_photo: Option<String>,
    #[sqlx(skip)]
    installation_photos: Option<Value>,
    follow_road: bool,
    odp: Option<String>,
    discount: Option<i32>,
    discount_note: Option<String>,
    #[serde(serialize_with = "json::utc_option")]
    install_date: Option<NaiveDateTime>,
    referral_code: Option<String>,
    referred_by_id: Option<String>,
    registered_by_technician_id: Option<String>,
    installer_id: Option<String>,
    approval_status: Option<String>,
    approved_by: Option<String>,
    #[serde(serialize_with = "json::utc_option")]
    approved_at: Option<NaiveDateTime>,
}

const COLUMNS: &str = "id, username, customer_id AS customerId,
    pppoe_customer_id AS pppoeCustomerId, password, profileId, areaId, status, ipAddress,
    macAddress, comment, createdAt, updatedAt, expiredAt, address, latitude, longitude, email,
    lastSyncAt, name, phone, syncedToRadius, routerId, subscriptionType, lastPaymentDate,
    billingDay, autoIsolationEnabled, postpaidIsolirMode, balance, autoRenewal, connectionType,
    fcmTokens, idCardNumber, idCardPhoto, CAST(installationPhotos AS CHAR) AS installationPhotos,
    followRoad, odp, discount, discountNote, installDate, referralCode,
    referred_by_id AS referredById, registered_by_technician_id AS registeredByTechnicianId,
    installer_id AS installerId, approvalStatus, approved_by AS approvedBy, approvedAt";

fn record(row: &MySqlRow) -> Result<Record, sqlx::Error> {
    let mut record = Record::from_row(row)?;
    record.installation_photos = json::column(row.try_get("installationPhotos")?)?;
    Ok(record)
}

pub struct Filter {
    /// `None` hides stopped, pending and rejected customers.
    pub status: Option<String>,
    pub search: Option<String>,
    pub profile_id: Option<String>,
    pub router_id: Option<String>,
    pub area_id: Option<String>,
    pub installer: InstallerFilter,
}

impl Filter {
    fn push_where(&self, query: &mut QueryBuilder<MySql>) {
        match &self.status {
            Some(status) => {
                query.push(" WHERE status = ").push_bind(status.clone());
            }
            None => {
                query.push(" WHERE status NOT IN ('stop', 'pending_approval', 'rejected')");
            }
        }
        if let Some(search) = &self.search {
            let pattern = format!("%{search}%");
            query.push(" AND (");
            for (n, column) in ["username", "name", "phone", "customer_id"]
                .into_iter()
                .enumerate()
            {
                query
                    .push(if n == 0 { "" } else { " OR " })
                    .push(column)
                    .push(" LIKE ")
                    .push_bind(pattern.clone());
            }
            query.push(")");
        }
        for (column, value) in [
            (" AND profileId = ", &self.profile_id),
            (" AND routerId = ", &self.router_id),
            (" AND areaId = ", &self.area_id),
        ] {
            if let Some(value) = value {
                query.push(column).push_bind(value.clone());
            }
        }
        match &self.installer {
            InstallerFilter::All => {}
            InstallerFilter::Unassigned => {
                query.push(" AND installer_id IS NULL");
            }
            InstallerFilter::One(id) => {
                query.push(" AND installer_id = ").push_bind(id.clone());
            }
        }
    }
}

/// Columns a list may be sorted by.
#[derive(Clone, Copy)]
pub struct Sort {
    column: &'static str,
    ascending: bool,
}

impl Sort {
    pub fn parse(by: Option<&str>, order: Option<&str>) -> Self {
        let column = match by {
            Some("username") => "username",
            Some("name") => "name",
            Some("phone") => "phone",
            Some("customerId") => "customer_id",
            Some("status") => "status",
            Some("updatedAt") => "updatedAt",
            Some("expiredAt") => "expiredAt",
            _ => "createdAt",
        };
        Self {
            column,
            ascending: order == Some("asc"),
        }
    }
}

#[derive(Serialize)]
pub struct Summary {
    active: i64,
    isolated: i64,
    blocked: i64,
    stop: i64,
    total: i64,
}

/// Counts over all customers, unaffected by the list's filters.
pub async fn summary(pool: &MySqlPool) -> Result<Summary, sqlx::Error> {
    let groups: Vec<(String, i64)> = sqlx::query_as(
        "SELECT status, COUNT(*) FROM pppoe_users
         WHERE status NOT IN ('pending_approval', 'rejected') GROUP BY status",
    )
    .fetch_all(pool)
    .await?;
    // Exact comparison, like the legacy `find`.
    let of = |status: &str| {
        groups
            .iter()
            .find(|(s, _)| s == status)
            .map_or(0, |(_, n)| *n)
    };
    Ok(Summary {
        active: of("active"),
        isolated: of("isolated"),
        blocked: of("blocked"),
        stop: of("stop"),
        total: groups.iter().map(|(_, n)| n).sum(),
    })
}

pub async fn count(pool: &MySqlPool, filter: &Filter) -> Result<i64, sqlx::Error> {
    let mut query = QueryBuilder::new("SELECT COUNT(*) FROM pppoe_users");
    filter.push_where(&mut query);
    query.build_query_scalar().fetch_one(pool).await
}

/// Related rows as JSON, keyed by one of their columns.
type Related = HashMap<String, Value>;

/// `SELECT {columns} FROM {source} IN (ids)`, keyed by the column `key`.
async fn related<T: Serialize>(
    pool: &MySqlPool,
    columns: &'static str,
    source: &'static str,
    ids: Vec<String>,
    key: &'static str,
    read: impl Fn(&MySqlRow) -> Result<T, sqlx::Error>,
) -> Result<Related, sqlx::Error> {
    if ids.is_empty() {
        return Ok(Related::new());
    }
    let mut query = QueryBuilder::new("SELECT ");
    query
        .push(columns)
        .push(" FROM ")
        .push(source)
        .push(" IN (");
    let mut list = query.separated(", ");
    for id in ids {
        list.push_bind(id);
    }
    list.push_unseparated(")");
    let rows = query.build().fetch_all(pool).await?;
    rows.iter()
        .map(|row| {
            let value =
                serde_json::to_value(read(row)?).map_err(|e| sqlx::Error::Encode(Box::new(e)))?;
            Ok((row.try_get(key)?, value))
        })
        .collect()
}

/// The distinct foreign keys present on the records.
fn ids(records: &[Record], of: impl Fn(&Record) -> Option<&String>) -> Vec<String> {
    let mut ids: Vec<String> = records.iter().filter_map(|r| of(r).cloned()).collect();
    ids.sort_unstable();
    ids.dedup();
    ids
}

async fn profiles(pool: &MySqlPool, records: &[Record]) -> Result<Related, sqlx::Error> {
    let wanted = ids(records, |r| r.profile_id.as_ref());
    related(
        pool,
        PROFILE_COLUMNS,
        "pppoe_profiles p WHERE p.id",
        wanted,
        "id",
        |row| PppoeProfile::from_row(row),
    )
    .await
}

async fn routers(pool: &MySqlPool, records: &[Record]) -> Result<Related, sqlx::Error> {
    let wanted = ids(records, |r| r.router_id.as_ref());
    related(pool, ROUTER_COLUMNS, "nas WHERE id", wanted, "id", |row| {
        RouterRecord::from_row(row)
    })
    .await
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
struct InstallerRef {
    id: String,
    name: String,
    is_active: bool,
}

async fn installers(pool: &MySqlPool, records: &[Record]) -> Result<Related, sqlx::Error> {
    let wanted = ids(records, |r| r.installer_id.as_ref());
    related(
        pool,
        "id, name, isActive",
        "installers WHERE id",
        wanted,
        "id",
        |row| InstallerRef::from_row(row),
    )
    .await
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
struct Area {
    id: String,
    name: String,
    description: Option<String>,
    is_active: bool,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
}

#[derive(Serialize, FromRow)]
struct Named {
    id: String,
    name: String,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
struct Contact {
    id: String,
    customer_id: String,
    name: String,
    phone: String,
    email: Option<String>,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
struct Odp {
    id: String,
    name: String,
    #[serde(serialize_with = "json::number")]
    latitude: f64,
    #[serde(serialize_with = "json::number")]
    longitude: f64,
    status: String,
    follow_road: bool,
    port_count: i32,
    olt_id: Option<String>,
    pon_port: Option<i32>,
    odc_id: Option<String>,
    parent_odp_id: Option<String>,
    child_type: String,
    #[sqlx(skip)]
    custom_route_waypoints: Option<Value>,
    parent_connection_core: Option<i32>,
    #[sqlx(skip)]
    splitter_diagram: Option<Value>,
    splitter_ratio: String,
    splitter_type: String,
    hierarchy_level: i32,
    upstream_type: Option<String>,
    upstream_id: Option<String>,
    max_child_level: i32,
    fbt_ratio_type: String,
    #[serde(serialize_with = "json::decimal_option")]
    fbt_tap_loss: Option<String>,
    #[serde(serialize_with = "json::decimal_option")]
    fbt_through_loss: Option<String>,
    incoming_cable_id: Option<String>,
    incoming_core_id: Option<String>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
}

const ODP_COLUMNS: &str = "id, name, latitude, longitude, status, followRoad, portCount, oltId,
    ponPort, odcId, parentOdpId, childType,
    CAST(customRouteWaypoints AS CHAR) AS customRouteWaypoints, parentConnectionCore,
    CAST(splitterDiagram AS CHAR) AS splitterDiagram, splitterRatio, splitterType,
    hierarchyLevel, upstreamType, upstreamId, maxChildLevel, fbtRatioType,
    CAST(fbtTapLoss AS CHAR) AS fbtTapLoss, CAST(fbtThroughLoss AS CHAR) AS fbtThroughLoss,
    incomingCableId, incomingCoreId, createdAt, updatedAt";

fn odp(row: &MySqlRow) -> Result<Odp, sqlx::Error> {
    let mut odp = Odp::from_row(row)?;
    odp.custom_route_waypoints = json::column(row.try_get("customRouteWaypoints")?)?;
    odp.splitter_diagram = json::column(row.try_get("splitterDiagram")?)?;
    Ok(odp)
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
struct Assignment {
    id: String,
    customer_id: String,
    odp_id: String,
    port_number: i32,
    #[serde(serialize_with = "json::number_option")]
    distance: Option<f64>,
    notes: Option<String>,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
}

/// ODP assignments keyed by customer, each with its ODP.
async fn assignments(pool: &MySqlPool, records: &[Record]) -> Result<Related, sqlx::Error> {
    let mut assignments = related(
        pool,
        "id, customerId, odpId, portNumber, distance, notes, createdAt, updatedAt",
        "odp_customer_assignments WHERE customerId",
        records.iter().map(|r| r.id.clone()).collect(),
        "customerId",
        |row| Assignment::from_row(row),
    )
    .await?;

    let wanted = assignments
        .values()
        .filter_map(|a| a["odpId"].as_str().map(str::to_owned))
        .collect();
    let odps = related(
        pool,
        ODP_COLUMNS,
        "network_odps WHERE id",
        wanted,
        "id",
        odp,
    )
    .await?;
    for assignment in assignments.values_mut() {
        let found = assignment["odpId"].as_str().and_then(|id| odps.get(id));
        assignment["odp"] = found.cloned().unwrap_or(Value::Null);
    }
    Ok(assignments)
}

fn object(record: &Record) -> Result<Map<String, Value>, sqlx::Error> {
    match serde_json::to_value(record) {
        Ok(Value::Object(map)) => Ok(map),
        Ok(_) => Err(sqlx::Error::Protocol("customer is not an object".into())),
        Err(e) => Err(sqlx::Error::Encode(Box::new(e))),
    }
}

fn attach(user: &mut Map<String, Value>, name: &str, from: &Related, key: Option<&String>) {
    let value = key.and_then(|k| from.get(k)).cloned();
    user.insert(name.to_owned(), value.unwrap_or(Value::Null));
}

fn subject(record: &Record) -> Subject<'_> {
    Subject {
        username: &record.username,
        router_id: record.router_id.as_deref(),
    }
}

/// One page of customers with their relations and online flag.
pub async fn list(
    pool: &MySqlPool,
    filter: &Filter,
    sort: Sort,
    offset: u64,
    limit: u64,
) -> Result<Vec<Value>, sqlx::Error> {
    let mut query = QueryBuilder::new("SELECT ");
    query.push(COLUMNS).push(" FROM pppoe_users");
    filter.push_where(&mut query);
    query
        .push(" ORDER BY ")
        .push(sort.column)
        .push(if sort.ascending { " ASC" } else { " DESC" })
        .push(" LIMIT ")
        .push_bind(limit)
        .push(" OFFSET ")
        .push_bind(offset);
    let rows = query.build().fetch_all(pool).await?;
    let records = rows.iter().map(record).collect::<Result<Vec<_>, _>>()?;

    let areas = related(
        pool,
        "id, name, description, isActive, createdAt, updatedAt",
        "pppoe_areas WHERE id",
        ids(&records, |r| r.area_id.as_ref()),
        "id",
        |row| Area::from_row(row),
    );
    let contacts = related(
        pool,
        "id, customerId, name, phone, email",
        "pppoe_customers WHERE id",
        ids(&records, |r| r.pppoe_customer_id.as_ref()),
        "id",
        |row| Contact::from_row(row),
    );
    let technicians = related(
        pool,
        "id, name",
        "technicians WHERE id",
        ids(&records, |r| r.registered_by_technician_id.as_ref()),
        "id",
        |row| Named::from_row(row),
    );
    let (profiles, routers, installers, assignments, areas, contacts, technicians) = tokio::try_join!(
        profiles(pool, &records),
        routers(pool, &records),
        installers(pool, &records),
        assignments(pool, &records),
        areas,
        contacts,
        technicians,
    )?;

    // Stopped customers cannot be online, so they are not polled for.
    let subjects: Vec<Subject<'_>> = records
        .iter()
        .filter(|r| r.status != "stop")
        .map(subject)
        .collect();
    let online = online::usernames(pool, &subjects).await?;

    records
        .iter()
        .map(|r| {
            let mut user = object(r)?;
            attach(&mut user, "profile", &profiles, r.profile_id.as_ref());
            attach(&mut user, "router", &routers, r.router_id.as_ref());
            attach(&mut user, "area", &areas, r.area_id.as_ref());
            attach(&mut user, "odpAssignment", &assignments, Some(&r.id));
            attach(
                &mut user,
                "pppoeCustomer",
                &contacts,
                r.pppoe_customer_id.as_ref(),
            );
            attach(
                &mut user,
                "registeredByTechnician",
                &technicians,
                r.registered_by_technician_id.as_ref(),
            );
            attach(&mut user, "installer", &installers, r.installer_id.as_ref());
            user.insert("isOnline".to_owned(), online.contains(&r.username).into());
            Ok(Value::Object(user))
        })
        .collect()
}

/// The open accounting session. Times are FreeRADIUS local time, passed
/// through unchanged as the legacy response does.
#[derive(Serialize, FromRow)]
struct ActiveSession {
    radacctid: String,
    #[serde(serialize_with = "json::utc_option")]
    acctstarttime: Option<NaiveDateTime>,
    framedipaddress: String,
    nasipaddress: String,
    callingstationid: String,
    acctinputoctets: i64,
    acctoutputoctets: i64,
    acctsessiontime: Option<u32>,
}

/// `{ user, activeSession }`, or `None` if there is no such customer.
pub async fn detail(pool: &MySqlPool, id: &str) -> Result<Option<Value>, sqlx::Error> {
    let mut query = QueryBuilder::new("SELECT ");
    query
        .push(COLUMNS)
        .push(" FROM pppoe_users WHERE id = ")
        .push_bind(id.to_owned());
    let Some(row) = query.build().fetch_optional(pool).await? else {
        return Ok(None);
    };
    let records = [record(&row)?];
    let [found] = &records;

    let (profiles, routers, installers) = tokio::try_join!(
        profiles(pool, &records),
        routers(pool, &records),
        installers(pool, &records),
    )?;
    let area: Option<Named> = sqlx::query_as("SELECT id, name FROM pppoe_areas WHERE id = ?")
        .bind(&found.area_id)
        .fetch_optional(pool)
        .await?;
    let session: Option<ActiveSession> = sqlx::query_as(
        "SELECT CAST(radacctid AS CHAR) AS radacctid, acctstarttime, framedipaddress,
                nasipaddress, callingstationid,
                CAST(COALESCE(acctinputoctets, 0) AS SIGNED) AS acctinputoctets,
                CAST(COALESCE(acctoutputoctets, 0) AS SIGNED) AS acctoutputoctets,
                acctsessiontime
         FROM radacct WHERE username = ? AND acctstoptime IS NULL
         ORDER BY acctstarttime DESC LIMIT 1",
    )
    .bind(&found.username)
    .fetch_optional(pool)
    .await?;

    let is_online = found.status != "stop"
        && (session.is_some()
            || online::usernames(pool, &[subject(found)])
                .await?
                .contains(&found.username));

    let mut user = object(found)?;
    attach(&mut user, "profile", &profiles, found.profile_id.as_ref());
    attach(&mut user, "router", &routers, found.router_id.as_ref());
    user.insert("area".to_owned(), json!(area));
    attach(
        &mut user,
        "installer",
        &installers,
        found.installer_id.as_ref(),
    );
    user.insert("isOnline".to_owned(), is_online.into());
    Ok(Some(json!({ "user": user, "activeSession": session })))
}

pub struct OnlineStatus {
    pub online: Vec<String>,
    /// Account status by username, stopped customers included.
    pub statuses: serde_json::Map<String, Value>,
}

/// For the given usernames, or everyone when the list is empty.
pub async fn online_status(
    pool: &MySqlPool,
    usernames: Vec<String>,
) -> Result<OnlineStatus, sqlx::Error> {
    let usernames_given = !usernames.is_empty();
    let mut query =
        QueryBuilder::new("SELECT username, status, routerId FROM pppoe_users WHERE 1 = 1");
    if !usernames.is_empty() {
        query.push(" AND username IN (");
        let mut list = query.separated(", ");
        for username in usernames {
            list.push_bind(username);
        }
        list.push_unseparated(")");
    }
    // The legacy query has no order. Without a list the table is read in primary
    // key order; with one, MySQL reads the username index, so rows come by name.
    query.push(if usernames_given {
        " ORDER BY username"
    } else {
        " ORDER BY id"
    });
    let rows: Vec<(String, String, Option<String>)> =
        query.build_query_as().fetch_all(pool).await?;

    // Stopped customers cannot be online, so they are not polled for.
    let subjects: Vec<Subject<'_>> = rows
        .iter()
        .filter(|(_, status, _)| status != "stop")
        .map(|(username, _, router_id)| Subject {
            username,
            router_id: router_id.as_deref(),
        })
        .collect();
    let mut online: Vec<String> = online::usernames(pool, &subjects)
        .await?
        .into_iter()
        .collect();
    online.sort_unstable();
    Ok(OnlineStatus {
        online,
        statuses: json::object_in_javascript_order(
            rows.into_iter()
                .map(|(username, status, _)| (username, status)),
        ),
    })
}
