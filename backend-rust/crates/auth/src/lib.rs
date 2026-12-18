//! Verifies the credentials the legacy backend issues. Nothing here creates
//! or modifies a session: login stays with NextAuth and the Node API.

mod cookies;
mod jwe;
mod jwt;
mod permissions;
mod principal;

pub use permissions::Permissions;
pub use principal::{Admin, Agent, Authenticator, Collector, Customer, Technician};

#[derive(Debug, thiserror::Error)]
pub enum AuthError {
    /// Missing, malformed, expired, forged, or revoked credential. One variant
    /// on purpose: the caller must not learn which.
    #[error("unauthenticated")]
    Unauthenticated,
    /// The account could not be checked. Access is refused, never assumed.
    #[error("authentication backend unavailable")]
    Database(#[from] sqlx::Error),
}
