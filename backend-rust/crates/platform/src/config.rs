//! Environment configuration. Variable names and fallback order follow the
//! legacy backend's `.env`, so one file serves both. Unlike the legacy code
//! there are no built-in secrets: a missing value stops the process.

use std::net::SocketAddr;

use secrecy::SecretString;

const DEFAULT_BIND: &str = "127.0.0.1:3002";
const DEFAULT_REDIS_HOST: &str = "127.0.0.1";
const DEFAULT_REDIS_PORT: u16 = 6379;
const MIN_AGENT_SECRET_LEN: usize = 32;

#[derive(Debug, thiserror::Error, PartialEq, Eq)]
pub enum ConfigError {
    #[error("{0} is required")]
    Missing(&'static str),
    #[error("{name} is invalid: {reason}")]
    Invalid {
        name: &'static str,
        reason: &'static str,
    },
}

#[derive(Debug)]
pub struct Config {
    pub bind: SocketAddr,
    pub database_url: SecretString,
    pub auth: AuthSecrets,
    /// Address shown to admins for NAS setup.
    pub radius_server_ip: Option<String>,
    /// Used until the company record names a timezone.
    pub timezone: Option<String>,
    /// Where the legacy cache lives. Only `REDIS_HOST` and `REDIS_PORT` count: the legacy code never reads
    /// `REDIS_URL` (ADR 021), and this follows it so both talk to the same Redis.
    pub redis_host: String,
    pub redis_port: u16,
}

#[derive(Debug)]
pub struct AuthSecrets {
    /// Key material for NextAuth session tokens.
    pub nextauth: SecretString,
    /// Signs technician and collector portal tokens.
    pub portal: SecretString,
    /// Signs agent bearer tokens.
    pub agent: SecretString,
    /// NextAuth prefixes its cookie with `__Secure-` when served over https.
    pub secure_cookies: bool,
}

impl Config {
    pub fn from_env() -> Result<Self, ConfigError> {
        Self::from_lookup(|name| std::env::var(name).ok())
    }

    pub fn from_lookup(lookup: impl Fn(&str) -> Option<String>) -> Result<Self, ConfigError> {
        // The legacy code uses `a || b`, so an empty value counts as unset.
        let get = |name: &str| lookup(name).filter(|v| !v.is_empty());
        let require = |name: &'static str| get(name).ok_or(ConfigError::Missing(name));

        let bind: SocketAddr = get("RUST_API_BIND")
            .unwrap_or_else(|| DEFAULT_BIND.to_owned())
            .parse()
            .map_err(|_| ConfigError::Invalid {
                name: "RUST_API_BIND",
                reason: "expected ip:port",
            })?;
        if !bind.ip().is_loopback() {
            return Err(ConfigError::Invalid {
                name: "RUST_API_BIND",
                reason: "only loopback addresses are allowed; publish through nginx",
            });
        }

        let redis_port = match get("REDIS_PORT") {
            None => DEFAULT_REDIS_PORT,
            Some(text) => text.parse().map_err(|_| ConfigError::Invalid {
                name: "REDIS_PORT",
                reason: "expected a port number",
            })?,
        };
        let nextauth = require("NEXTAUTH_SECRET")?;
        let portal = get("JWT_SECRET").unwrap_or_else(|| nextauth.clone());
        let agent = get("AGENT_JWT_SECRET").unwrap_or_else(|| nextauth.clone());
        if agent.len() < MIN_AGENT_SECRET_LEN {
            return Err(ConfigError::Invalid {
                name: "AGENT_JWT_SECRET",
                reason: "must be at least 32 characters (falls back to NEXTAUTH_SECRET)",
            });
        }

        Ok(Self {
            radius_server_ip: get("RADIUS_SERVER_IP").or_else(|| get("VPS_IP")),
            timezone: get("NEXT_PUBLIC_TIMEZONE"),
            redis_host: get("REDIS_HOST").unwrap_or_else(|| DEFAULT_REDIS_HOST.to_owned()),
            redis_port,
            bind,
            database_url: require("DATABASE_URL")?.into(),
            auth: AuthSecrets {
                secure_cookies: require("NEXTAUTH_URL")?.starts_with("https://"),
                nextauth: nextauth.into(),
                portal: portal.into(),
                agent: agent.into(),
            },
        })
    }
}

#[cfg(test)]
mod tests {
    use std::collections::HashMap;

    use secrecy::ExposeSecret;

    use super::*;

    const SECRET: &str = "0123456789012345678901234567890123456789";

    fn load(extra: &[(&str, &str)]) -> Result<Config, ConfigError> {
        let mut env = HashMap::from([
            ("DATABASE_URL", "mysql://u:p@127.0.0.1/db"),
            ("NEXTAUTH_SECRET", SECRET),
            ("NEXTAUTH_URL", "https://billing.example"),
        ]);
        env.extend(extra.iter().copied());
        Config::from_lookup(|k| env.get(k).map(|v| (*v).to_owned()))
    }

    #[test]
    fn portal_and_agent_secrets_fall_back_to_nextauth() -> Result<(), ConfigError> {
        let config = load(&[("JWT_SECRET", "")])?;
        assert_eq!(config.auth.portal.expose_secret(), SECRET);
        assert_eq!(config.auth.agent.expose_secret(), SECRET);
        assert!(config.auth.secure_cookies);
        assert_eq!(config.bind.port(), 3002);
        Ok(())
    }

    #[test]
    fn missing_secret_stops_startup() {
        assert_eq!(
            load(&[("NEXTAUTH_SECRET", "")]).err(),
            Some(ConfigError::Missing("NEXTAUTH_SECRET"))
        );
    }

    #[test]
    fn redis_follows_the_legacy_variables_and_ignores_redis_url() -> Result<(), ConfigError> {
        let defaults = load(&[("REDIS_URL", "redis://elsewhere:7000")])?;
        assert_eq!(
            (defaults.redis_host.as_str(), defaults.redis_port),
            ("127.0.0.1", 6379)
        );
        let set = load(&[("REDIS_HOST", "cache.internal"), ("REDIS_PORT", "6390")])?;
        assert_eq!(
            (set.redis_host.as_str(), set.redis_port),
            ("cache.internal", 6390)
        );
        assert!(load(&[("REDIS_PORT", "abc")]).is_err());
        Ok(())
    }

    #[test]
    fn public_bind_address_is_refused() {
        assert!(load(&[("RUST_API_BIND", "0.0.0.0:3002")]).is_err());
    }

    #[test]
    fn debug_output_hides_secrets() -> Result<(), ConfigError> {
        let printed = format!("{:?}", load(&[])?);
        assert!(!printed.contains(SECRET));
        assert!(!printed.contains("u:p@"));
        Ok(())
    }
}
