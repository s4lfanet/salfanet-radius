//! HS256 tokens signed with `jose` by the technician, collector and agent
//! login routes.

use jsonwebtoken::{Algorithm, DecodingKey, Validation, decode};
use serde::{Deserialize, de::DeserializeOwned};

#[derive(Deserialize)]
pub(crate) struct PortalClaims {
    pub id: String,
    #[serde(rename = "type")]
    pub kind: Option<String>,
    pub role: Option<String>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
pub(crate) struct AgentClaims {
    pub agent_id: String,
    pub phone: String,
    /// Tokens issued before revocation existed carry no version.
    #[serde(default)]
    pub session_version: i64,
}

pub(crate) fn verify<T: DeserializeOwned>(token: &str, key: &DecodingKey) -> Option<T> {
    // `jose` applies no leeway; `exp` is required by default.
    let mut validation = Validation::new(Algorithm::HS256);
    validation.leeway = 0;
    validation.validate_aud = false;
    decode::<T>(token, key, &validation).ok().map(|d| d.claims)
}
