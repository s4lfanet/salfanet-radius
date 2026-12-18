//! NAS routers. Two views: the full one carries API passwords, RADIUS secrets
//! and VPN logins; the summary carries none of them.

use std::collections::HashMap;

use chrono::NaiveDateTime;
use serde::Serialize;
use sqlx::{FromRow, MySqlPool, QueryBuilder, Row, mysql::MySqlRow};

use crate::json;

const DEFAULT_RADIUS_PORT: i32 = 1812;

/// What roles without `routers.view` may see.
#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct RouterSummary {
    id: String,
    name: String,
    shortname: String,
    nasname: String,
    ip_address: String,
    is_active: bool,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct RouterRecord {
    id: String,
    name: String,
    nasname: String,
    shortname: String,
    #[serde(rename = "type")]
    #[sqlx(rename = "type")]
    kind: String,
    auth_mode: String,
    ip_address: String,
    username: Option<String>,
    password: Option<String>,
    port: i32,
    secret: String,
    ports: i32,
    server: Option<String>,
    community: Option<String>,
    description: Option<String>,
    #[serde(serialize_with = "json::number_option")]
    latitude: Option<f64>,
    #[serde(serialize_with = "json::number_option")]
    longitude: Option<f64>,
    vpn_client_id: Option<String>,
    is_active: bool,
    #[serde(serialize_with = "json::utc")]
    created_at: NaiveDateTime,
    #[serde(serialize_with = "json::utc")]
    updated_at: NaiveDateTime,
}

pub(crate) const ROUTER_COLUMNS: &str = "id, name, shortname, nasname, ipAddress, isActive,
    `type`, authMode, username, password, port, secret, ports, server, community, description,
    latitude, longitude, vpnClientId, createdAt, updatedAt";

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Router {
    #[serde(flatten)]
    record: RouterRecord,
    vpn_client: Option<VpnLink>,
    radius_server_ip: String,
}

#[derive(Serialize, Clone)]
#[serde(rename_all = "camelCase")]
struct VpnLink {
    id: String,
    name: String,
    vpn_ip: String,
}

#[derive(Serialize, FromRow)]
#[serde(rename_all = "camelCase")]
#[sqlx(rename_all = "camelCase")]
pub struct VpnClient {
    id: String,
    name: String,
    vpn_ip: String,
    is_radius_server: bool,
    api_username: Option<String>,
    api_password: Option<String>,
    #[sqlx(skip)]
    nas_secret: Option<String>,
    #[sqlx(skip)]
    resolved_username: Option<String>,
    #[sqlx(skip)]
    resolved_password: Option<String>,
}

pub async fn summaries(pool: &MySqlPool) -> Result<Vec<RouterSummary>, sqlx::Error> {
    sqlx::query_as(
        "SELECT id, name, shortname, nasname, ipAddress, isActive
         FROM nas ORDER BY createdAt DESC",
    )
    .fetch_all(pool)
    .await
}

/// Credentials a VPN client inherits from the NAS entry that uses it.
struct NasLogin {
    secret: String,
    username: Option<String>,
    password: Option<String>,
}

fn nas_login(row: &MySqlRow) -> Result<(String, NasLogin), sqlx::Error> {
    Ok((
        row.try_get("vpnClientId")?,
        NasLogin {
            secret: row.try_get("secret")?,
            username: row.try_get("username")?,
            password: row.try_get("password")?,
        },
    ))
}

pub async fn full(
    pool: &MySqlPool,
    radius_server_ip: &str,
) -> Result<(Vec<Router>, Vec<VpnClient>), sqlx::Error> {
    let mut query = QueryBuilder::new("SELECT ");
    query
        .push(ROUTER_COLUMNS)
        .push(" FROM nas ORDER BY createdAt DESC");
    let records: Vec<RouterRecord> = query.build_query_as().fetch_all(pool).await?;

    let mut vpn_clients: Vec<VpnClient> = sqlx::query_as(
        "SELECT id, name, vpnIp, isRadiusServer, apiUsername, apiPassword
         FROM vpn_clients ORDER BY name ASC",
    )
    .fetch_all(pool)
    .await?;

    let links: HashMap<&str, VpnLink> = vpn_clients
        .iter()
        .map(|c| {
            let link = VpnLink {
                id: c.id.clone(),
                name: c.name.clone(),
                vpn_ip: c.vpn_ip.clone(),
            };
            (c.id.as_str(), link)
        })
        .collect();
    let routers = records
        .into_iter()
        .map(|mut record| {
            let vpn_client = record
                .vpn_client_id
                .as_deref()
                .and_then(|id| links.get(id).cloned());
            if record.ports == 0 {
                record.ports = DEFAULT_RADIUS_PORT;
            }
            Router {
                record,
                vpn_client,
                radius_server_ip: radius_server_ip.to_owned(),
            }
        })
        .collect();

    // Several NAS entries may share a VPN client; the last row wins, as in the
    // legacy `new Map(...)`.
    let logins: HashMap<String, NasLogin> = sqlx::query(
        "SELECT vpnClientId, secret, username, password FROM nas WHERE vpnClientId IS NOT NULL",
    )
    .fetch_all(pool)
    .await?
    .iter()
    .map(nas_login)
    .collect::<Result<_, _>>()?;
    for client in &mut vpn_clients {
        let nas = logins.get(&client.id);
        client.nas_secret = nas.map(|n| n.secret.clone());
        client.resolved_username = client
            .api_username
            .clone()
            .or_else(|| nas.and_then(|n| n.username.clone()));
        client.resolved_password = client
            .api_password
            .clone()
            .or_else(|| nas.and_then(|n| n.password.clone()));
    }

    Ok((routers, vpn_clients))
}
