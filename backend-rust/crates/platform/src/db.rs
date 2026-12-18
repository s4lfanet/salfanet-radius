//! MySQL pool configured to behave like the legacy Prisma connection.
//!
//! The database holds two time conventions: rows written by Prisma are UTC,
//! while FreeRADIUS (`radacct`, `radpostauth`) and SQL `NOW()` use the
//! server's local time. Prisma leaves the session variables alone; SQLx by
//! default forces `time_zone = '+00:00'` and changes `sql_mode`, which would
//! silently shift every `NOW()`. All of that is switched off here.

use std::{str::FromStr, time::Duration};

use secrecy::{ExposeSecret, SecretString};
use sqlx::{
    MySqlPool,
    mysql::{MySqlConnectOptions, MySqlPoolOptions},
};
use url::Url;

const DEFAULT_CONNECTIONS: u32 = 10;
const DEFAULT_ACQUIRE_TIMEOUT_SECS: u64 = 10;

/// Pool limits as written in a Prisma `DATABASE_URL`.
#[derive(Debug, PartialEq, Eq)]
struct PoolLimits {
    max_connections: u32,
    acquire_timeout: Duration,
}

fn pool_limits(url: &str) -> PoolLimits {
    let param = |name: &str| {
        Url::parse(url).ok().and_then(|u| {
            u.query_pairs()
                .find(|(k, _)| k == name)
                .and_then(|(_, v)| v.parse::<u64>().ok())
        })
    };
    PoolLimits {
        max_connections: param("connection_limit")
            .and_then(|v| u32::try_from(v).ok())
            .filter(|v| *v > 0)
            .unwrap_or(DEFAULT_CONNECTIONS),
        acquire_timeout: Duration::from_secs(
            param("pool_timeout")
                .filter(|v| *v > 0)
                .unwrap_or(DEFAULT_ACQUIRE_TIMEOUT_SECS),
        ),
    }
}

/// Builds the pool without connecting, so the process can start (and report
/// "not ready") while the database is still coming up.
pub fn pool(database_url: &SecretString) -> Result<MySqlPool, sqlx::Error> {
    let url = database_url.expose_secret();
    let limits = pool_limits(url);
    let options = MySqlConnectOptions::from_str(url)?
        .timezone(None::<String>)
        .pipes_as_concat(false)
        .no_engine_substitution(false);

    Ok(MySqlPoolOptions::new()
        .max_connections(limits.max_connections)
        .acquire_timeout(limits.acquire_timeout)
        // The driver's handshake also turns on IGNORE_SPACE, which Prisma
        // does not; return to the server's own mode.
        .after_connect(|connection, _| {
            Box::pin(async move {
                sqlx::query("SET SESSION sql_mode = @@GLOBAL.sql_mode")
                    .execute(connection)
                    .await?;
                Ok(())
            })
        })
        .connect_lazy_with(options))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_prisma_pool_parameters() {
        assert_eq!(
            pool_limits("mysql://u:p@127.0.0.1:3306/db?connection_limit=4&pool_timeout=20"),
            PoolLimits {
                max_connections: 4,
                acquire_timeout: Duration::from_secs(20)
            }
        );
        assert_eq!(
            pool_limits("mysql://u:p@127.0.0.1/db").max_connections,
            DEFAULT_CONNECTIONS
        );
    }
}
