//! Same resolution order as `auth/permissions.ts`:
//! super admin has everything; otherwise a user's own permission rows replace
//! the role template entirely, and inactive permissions never count.
//!
//! Syncing new permission definitions into the database remains the job of
//! the Node backend.

use std::collections::BTreeSet;

use sqlx::MySqlPool;

use crate::{Admin, AuthError};

const SUPER_ADMIN: &str = "SUPER_ADMIN";

#[derive(Debug)]
pub struct Permissions {
    super_admin: bool,
    keys: BTreeSet<String>,
}

impl Permissions {
    pub async fn load(pool: &MySqlPool, admin: &Admin) -> Result<Self, AuthError> {
        let super_admin = admin.role == SUPER_ADMIN;
        // Not cached: a revoked permission must take effect on the next request.
        if super_admin {
            // The legacy route reads only `permissions` for a super admin, so a
            // damaged `role_permissions` must not fail the request.
            let keys: Vec<(String,)> =
                sqlx::query_as("SELECT `key` FROM permissions WHERE isActive = 1")
                    .fetch_all(pool)
                    .await?;
            return Ok(Self {
                super_admin,
                keys: keys.into_iter().map(|(k,)| k).collect(),
            });
        }
        let keys: Vec<(String,)> = sqlx::query_as(
            "SELECT p.`key` FROM permissions p
             WHERE p.isActive = 1 AND (
               ?
               OR EXISTS (SELECT 1 FROM user_permissions up
                          WHERE up.userId = ? AND up.permissionId = p.id)
               OR (NOT EXISTS (SELECT 1 FROM user_permissions own WHERE own.userId = ?)
                   AND EXISTS (SELECT 1 FROM role_permissions rp
                               WHERE rp.role = ? AND rp.permissionId = p.id))
             )",
        )
        .bind(super_admin)
        .bind(&admin.id)
        .bind(&admin.id)
        .bind(&admin.role)
        .fetch_all(pool)
        .await?;

        Ok(Self {
            super_admin,
            keys: keys.into_iter().map(|(k,)| k).collect(),
        })
    }

    /// Permissions of any admin account, active or not; `None` if there is no
    /// such account.
    pub async fn of_user(pool: &MySqlPool, id: &str) -> Result<Option<Self>, AuthError> {
        let row: Option<(String, String, String)> =
            sqlx::query_as("SELECT id, username, role FROM admin_users WHERE id = ?")
                .bind(id)
                .fetch_optional(pool)
                .await?;
        match row {
            Some((id, username, role)) => Ok(Some(
                Self::load(
                    pool,
                    &Admin {
                        id,
                        username,
                        role,
                        name: None,
                    },
                )
                .await?,
            )),
            None => Ok(None),
        }
    }

    /// Super admin passes even for a key that has no row yet.
    pub fn allows(&self, key: &str) -> bool {
        self.super_admin || self.keys.contains(key)
    }

    pub fn keys(&self) -> impl Iterator<Item = &str> {
        self.keys.iter().map(String::as_str)
    }
}
