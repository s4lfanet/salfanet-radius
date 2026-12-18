//! "Is this customer online", as in `radius/online-status.service.ts`:
//! an open `radacct` row, otherwise a live PPP session on the customer's
//! router (every active router for customers without one).

use std::collections::HashSet;

use salfanet_integrations::mikrotik::{self, Endpoint};
use secrecy::SecretString;
use sqlx::{MySqlPool, QueryBuilder, Row, mysql::MySqlRow};

const DEFAULT_API_PORT: i32 = 8728;

pub(crate) struct Subject<'a> {
    pub username: &'a str,
    pub router_id: Option<&'a str>,
}

pub(crate) async fn usernames(
    pool: &MySqlPool,
    subjects: &[Subject<'_>],
) -> Result<HashSet<String>, sqlx::Error> {
    if subjects.is_empty() {
        return Ok(HashSet::new());
    }
    let wanted: HashSet<&str> = subjects.iter().map(|s| s.username).collect();

    let mut query = QueryBuilder::new(
        "SELECT username FROM radacct WHERE acctstoptime IS NULL AND username IN (",
    );
    let mut list = query.separated(", ");
    for username in &wanted {
        list.push_bind((*username).to_owned());
    }
    list.push_unseparated(")");
    let open: Vec<String> = query.build_query_scalar().fetch_all(pool).await?;
    let mut online: HashSet<String> = open.into_iter().collect();

    let mut router_ids = HashSet::new();
    let mut unassigned = false;
    for subject in subjects.iter().filter(|s| !online.contains(s.username)) {
        match subject.router_id {
            Some(id) => {
                router_ids.insert(id.to_owned());
            }
            None => unassigned = true,
        }
    }
    if unassigned {
        let active: Vec<String> = sqlx::query_scalar("SELECT id FROM nas WHERE isActive = 1")
            .fetch_all(pool)
            .await?;
        router_ids.extend(active);
    }

    let routers = endpoints(pool, router_ids).await?;
    let live = mikrotik::active_ppp_users(routers.into_iter().map(|(_, e)| e).collect()).await;
    online.extend(
        live.into_iter()
            .filter(|name| wanted.contains(name.as_str())),
    );
    Ok(online)
}

/// The routers among `router_ids` that have an address and a login.
pub(crate) async fn endpoints(
    pool: &MySqlPool,
    router_ids: impl IntoIterator<Item = String>,
) -> Result<Vec<(String, Endpoint)>, sqlx::Error> {
    let router_ids: Vec<String> = router_ids.into_iter().collect();
    if router_ids.is_empty() {
        return Ok(Vec::new());
    }
    let mut query = QueryBuilder::new(
        "SELECT id, nasname, ipAddress, username, password, port FROM nas WHERE id IN (",
    );
    let mut list = query.separated(", ");
    for id in router_ids {
        list.push_bind(id);
    }
    list.push_unseparated(")");
    let rows = query.build().fetch_all(pool).await?;
    rows.iter()
        .filter_map(|row| endpoint(row).transpose())
        .collect()
}

/// `None` for a router without an address or login, which cannot be asked.
fn endpoint(row: &MySqlRow) -> Result<Option<(String, Endpoint)>, sqlx::Error> {
    let filled = |column: &str| -> Result<Option<String>, sqlx::Error> {
        Ok(row
            .try_get::<Option<String>, _>(column)?
            .filter(|v| !v.is_empty()))
    };
    let host = filled("ipAddress")?.or(filled("nasname")?);
    let port: i32 = row.try_get("port")?;
    let port = u16::try_from(if port == 0 { DEFAULT_API_PORT } else { port }).ok();
    Ok(
        match (host, filled("username")?, filled("password")?, port) {
            (Some(host), Some(username), Some(password), Some(port)) => Some((
                row.try_get("id")?,
                Endpoint {
                    host,
                    port,
                    username,
                    password: SecretString::from(password),
                },
            )),
            _ => None,
        },
    )
}
