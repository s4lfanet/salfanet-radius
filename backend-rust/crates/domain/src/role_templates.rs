//! The permission keys each admin role starts with.

use serde_json::{Map, Value};
use sqlx::{MySqlPool, Row};
use std::collections::HashMap;

/// Same order as the `AdminRole` enum, which is the order the legacy route
/// builds its object in.
const ROLES: [&str; 7] = [
    "SUPER_ADMIN",
    "FINANCE",
    "CUSTOMER_SERVICE",
    "TECHNICIAN",
    "MARKETING",
    "VIEWER",
    "COLLECTOR",
];

/// Keys per role, in the order the rows come back.
///
/// Prisma reads every column of `role_permissions` without an ORDER BY, then
/// the permissions in a second query; this does the same, so the array order
/// follows the table scan. A narrower select could use the unique index and
/// change that order, so the column list stays complete on purpose.
pub async fn templates(pool: &MySqlPool) -> Result<Value, sqlx::Error> {
    let rows = sqlx::query("SELECT id, role, permissionId, createdAt FROM role_permissions")
        .fetch_all(pool)
        .await?;
    let keys: HashMap<String, String> = sqlx::query("SELECT id, `key` FROM permissions")
        .fetch_all(pool)
        .await?
        .into_iter()
        .map(|row| Ok((row.try_get("id")?, row.try_get("key")?)))
        .collect::<Result<_, sqlx::Error>>()?;
    let mut templates: Vec<(&str, Vec<Value>)> =
        ROLES.iter().map(|role| (*role, Vec::new())).collect();
    for row in rows {
        let role: String = row.try_get("role")?;
        let permission: String = row.try_get("permissionId")?;
        // The legacy route throws (and answers 500) on a role it does not know
        // or a permission that is gone.
        let key = keys.get(&permission).ok_or(sqlx::Error::RowNotFound)?;
        let list = templates
            .iter_mut()
            .find(|(name, _)| *name == role)
            .ok_or(sqlx::Error::RowNotFound)?;
        list.1.push(Value::String(key.clone()));
    }
    let mut map = Map::new();
    for (role, list) in templates {
        map.insert(role.to_owned(), Value::Array(list));
    }
    Ok(Value::Object(map))
}
