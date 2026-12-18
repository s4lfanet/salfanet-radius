//! One method per actor type. Each one checks the credential and then the
//! account itself, so a deactivated account is refused immediately.

use chrono::Utc;
use jsonwebtoken::DecodingKey;
use salfanet_platform::config::AuthSecrets;
use secrecy::ExposeSecret;
use sqlx::MySqlPool;

use crate::{
    AuthError, cookies,
    jwe::SessionKey,
    jwt::{self, AgentClaims, PortalClaims},
};

#[derive(Debug, PartialEq, Eq)]
pub struct Admin {
    pub id: String,
    pub username: String,
    pub role: String,
    /// Display name from the session token.
    pub name: Option<String>,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Technician {
    pub id: String,
    pub name: String,
    /// Older technician accounts live in `admin_users`.
    pub is_admin_user: bool,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Collector {
    pub id: String,
    pub name: String,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Agent {
    pub id: String,
    pub phone: String,
}

#[derive(Debug, PartialEq, Eq)]
pub struct Customer {
    pub user_id: String,
}

pub struct Authenticator {
    pool: MySqlPool,
    session_key: SessionKey,
    session_cookie: &'static str,
    portal_key: DecodingKey,
    agent_key: DecodingKey,
}

impl Authenticator {
    /// `None` only if the session key cannot be derived.
    pub fn new(secrets: &AuthSecrets, pool: MySqlPool) -> Option<Self> {
        Some(Self {
            pool,
            session_key: SessionKey::derive(secrets.nextauth.expose_secret().as_bytes())?,
            session_cookie: if secrets.secure_cookies {
                "__Secure-next-auth.session-token"
            } else {
                "next-auth.session-token"
            },
            portal_key: DecodingKey::from_secret(secrets.portal.expose_secret().as_bytes()).ok()?,
            agent_key: DecodingKey::from_secret(secrets.agent.expose_secret().as_bytes()).ok()?,
        })
    }

    /// Admin and staff, from the NextAuth session cookie.
    ///
    /// Stricter than the legacy `requirePermission`, which trusts the token
    /// and never looks at `isActive`.
    pub async fn admin(&self, cookie_header: &str) -> Result<Admin, AuthError> {
        let claims = cookies::get_chunked(cookie_header, self.session_cookie)
            .and_then(|t| self.session_key.open(&t, Utc::now().timestamp()))
            .ok_or(AuthError::Unauthenticated)?;

        let row: Option<(String, String, String)> = sqlx::query_as(
            "SELECT id, username, role FROM admin_users WHERE id = ? AND isActive = 1",
        )
        .bind(&claims.id)
        .fetch_optional(&self.pool)
        .await?;
        row.map(|(id, username, role)| Admin {
            id,
            username,
            role,
            name: claims.name,
        })
        .ok_or(AuthError::Unauthenticated)
    }

    fn portal_claims(&self, cookie_header: &str, cookie: &str) -> Result<PortalClaims, AuthError> {
        cookies::get(cookie_header, cookie)
            .and_then(|t| jwt::verify(&t, &self.portal_key))
            .ok_or(AuthError::Unauthenticated)
    }

    pub async fn technician(&self, cookie_header: &str) -> Result<Technician, AuthError> {
        let claims = self.portal_claims(cookie_header, "technician-token")?;
        let is_admin_user = claims.kind.as_deref() == Some("admin_user");
        let sql = if is_admin_user {
            "SELECT id, name FROM admin_users WHERE id = ? AND isActive = 1 AND role = 'TECHNICIAN'"
        } else {
            "SELECT id, name FROM technicians WHERE id = ? AND isActive = 1"
        };
        let row: Option<(String, String)> = sqlx::query_as(sql)
            .bind(&claims.id)
            .fetch_optional(&self.pool)
            .await?;
        row.map(|(id, name)| Technician {
            id,
            name,
            is_admin_user,
        })
        .ok_or(AuthError::Unauthenticated)
    }

    pub async fn collector(&self, cookie_header: &str) -> Result<Collector, AuthError> {
        let claims = self.portal_claims(cookie_header, "collector-token")?;
        if claims.kind.as_deref() != Some("admin_user")
            || claims.role.as_deref() != Some("collector")
        {
            return Err(AuthError::Unauthenticated);
        }
        let row: Option<(String, String)> = sqlx::query_as(
            "SELECT id, name FROM admin_users WHERE id = ? AND isActive = 1 AND role = 'COLLECTOR'",
        )
        .bind(&claims.id)
        .fetch_optional(&self.pool)
        .await?;
        row.map(|(id, name)| Collector { id, name })
            .ok_or(AuthError::Unauthenticated)
    }

    /// Agent bearer token. A database failure refuses access; the legacy code
    /// accepts the token on signature alone in that case.
    pub async fn agent(&self, authorization: &str) -> Result<Agent, AuthError> {
        let claims: AgentClaims = authorization
            .strip_prefix("Bearer ")
            .and_then(|t| jwt::verify(t, &self.agent_key))
            .ok_or(AuthError::Unauthenticated)?;

        let row: Option<(i32,)> =
            sqlx::query_as("SELECT sessionVersion FROM agents WHERE id = ? AND isActive = 1")
                .bind(&claims.agent_id)
                .fetch_optional(&self.pool)
                .await?;
        match row {
            Some((version,)) if i64::from(version) == claims.session_version => Ok(Agent {
                id: claims.agent_id,
                phone: claims.phone,
            }),
            _ => Err(AuthError::Unauthenticated),
        }
    }

    /// Customer opaque token, same rule as `auth/customer-session.ts`.
    pub async fn customer(&self, authorization: &str) -> Result<Customer, AuthError> {
        let token = bearer_any_case(authorization).ok_or(AuthError::Unauthenticated)?;
        // The expiry was written by Prisma in UTC, so compare with a UTC
        // value from here rather than SQL NOW(), which is server local time.
        let row: Option<(String,)> = sqlx::query_as(
            "SELECT userId FROM customer_sessions WHERE token = ? AND expiresAt > ? LIMIT 1",
        )
        .bind(token)
        .bind(Utc::now().naive_utc())
        .fetch_optional(&self.pool)
        .await?;
        row.map(|(user_id,)| Customer { user_id })
            .ok_or(AuthError::Unauthenticated)
    }
}

/// `authorization.replace(/^Bearer\s+/i, '').trim()`
fn bearer_any_case(authorization: &str) -> Option<&str> {
    let value = match authorization.split_at_checked(6) {
        Some((scheme, rest))
            if scheme.eq_ignore_ascii_case("bearer") && rest.starts_with(char::is_whitespace) =>
        {
            rest
        }
        _ => authorization,
    };
    Some(value.trim()).filter(|v| !v.is_empty())
}
