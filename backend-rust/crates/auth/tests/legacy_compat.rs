//! Checks this crate against credentials and data produced by the legacy
//! stack (`backend-rust/compat/generate.mjs`). Needs a MariaDB/MySQL test
//! database, so it is ignored by default:
//!
//! ```text
//! node compat/generate.mjs
//! cargo test --workspace -- --ignored
//! ```

// Test code: a failed lookup should fail the test.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use salfanet_auth::{Admin, AuthError, Authenticator, Permissions};
use salfanet_platform::{config::AuthSecrets, db};
use secrecy::SecretString;
use serde_json::Value;
use sqlx::MySqlPool;

struct Fixtures {
    data: Value,
    pool: MySqlPool,
    auth: Authenticator,
}

impl Fixtures {
    fn load() -> Self {
        let path = std::env::var("COMPAT_FIXTURES").expect("COMPAT_FIXTURES");
        let url = std::env::var("DATABASE_URL").expect("DATABASE_URL");
        let data: Value =
            serde_json::from_str(&std::fs::read_to_string(path).expect("fixtures file")).unwrap();
        // Same server and login as DATABASE_URL, in the database just generated.
        let mut url = url::Url::parse(&url).unwrap();
        url.set_path(data["database"].as_str().unwrap());
        let pool = db::pool(&SecretString::from(String::from(url))).unwrap();
        let secret = |name: &str| SecretString::from(data["secrets"][name].as_str().unwrap());
        let secrets = AuthSecrets {
            nextauth: secret("nextauth"),
            portal: secret("portal"),
            agent: secret("agent"),
            secure_cookies: false,
        };
        let auth = Authenticator::new(&secrets, pool.clone()).unwrap();
        Self { data, pool, auth }
    }

    fn token(&self, name: &str) -> &str {
        self.data["tokens"][name].as_str().unwrap()
    }

    fn session_cookie(&self, user: &str) -> String {
        let token = self.data["tokens"]["admin"][user].as_str().unwrap();
        format!("theme=dark; next-auth.session-token={token}")
    }

    async fn admin(&self, user: &str) -> Result<Admin, AuthError> {
        self.auth.admin(&self.session_cookie(user)).await
    }
}

fn rejected<T: std::fmt::Debug>(result: Result<T, AuthError>) {
    assert!(
        matches!(result, Err(AuthError::Unauthenticated)),
        "expected rejection, got {result:?}"
    );
}

#[tokio::test]
#[ignore = "needs the compatibility database"]
async fn permissions_match_the_legacy_code() {
    let f = Fixtures::load();
    for (user, expected) in f.data["permissions"].as_object().unwrap() {
        let admin = f.admin(user).await.unwrap();
        assert_eq!(&admin.id, user);
        let permissions = Permissions::load(&f.pool, &admin).await.unwrap();
        let expected: Vec<&str> = expected
            .as_array()
            .unwrap()
            .iter()
            .filter_map(Value::as_str)
            .collect();
        assert_eq!(permissions.keys().collect::<Vec<_>>(), expected, "{user}");
        assert_eq!(
            permissions.allows("not.seeded"),
            admin.role == "SUPER_ADMIN"
        );
    }
}

#[tokio::test]
#[ignore = "needs the compatibility database"]
async fn admin_sessions() {
    let f = Fixtures::load();
    // The role comes from the database, not from the (SUPER_ADMIN) token claim.
    assert_eq!(f.admin("finance").await.unwrap().role, "FINANCE");

    rejected(f.admin("disabled").await);
    rejected(f.admin("ghost").await);
    for name in ["adminExpired", "adminWrongSecret"] {
        let cookie = format!("next-auth.session-token={}", f.token(name));
        rejected(f.auth.admin(&cookie).await);
    }

    let token = f.data["tokens"]["admin"]["super"].as_str().unwrap();
    let (head, tail) = token.split_at(token.len() / 2);
    let chunked = format!("next-auth.session-token.1={tail}; next-auth.session-token.0={head}");
    assert_eq!(f.auth.admin(&chunked).await.unwrap().id, "super");

    let mut tampered = token.to_owned();
    let last_dot = tampered.rfind('.').unwrap();
    let flipped = if tampered[last_dot + 1..].starts_with('A') {
        "B"
    } else {
        "A"
    };
    tampered.replace_range(last_dot + 1..=last_dot + 1, flipped);
    rejected(
        f.auth
            .admin(&format!("next-auth.session-token={tampered}"))
            .await,
    );
}

#[tokio::test]
#[ignore = "needs the compatibility database"]
async fn portal_tokens() {
    let f = Fixtures::load();
    let tech = |name: &str| format!("technician-token={}", f.token(name));
    let collector = |name: &str| format!("collector-token={}", f.token(name));

    let current = f.auth.technician(&tech("technician")).await.unwrap();
    assert!(!current.is_admin_user);
    let legacy = f.auth.technician(&tech("technicianLegacy")).await.unwrap();
    assert!(legacy.is_admin_user);
    rejected(f.auth.technician(&tech("technicianDisabled")).await);
    rejected(f.auth.technician(&tech("technicianExpired")).await);
    // Same signing key, different portal.
    rejected(f.auth.technician(&tech("collector")).await);

    assert_eq!(
        f.auth.collector(&collector("collector")).await.unwrap().id,
        "collector"
    );
    rejected(f.auth.collector(&collector("collectorRoleChanged")).await);
    rejected(f.auth.collector(&collector("technicianLegacy")).await);
}

#[tokio::test]
#[ignore = "needs the compatibility database"]
async fn agent_and_customer_tokens() {
    let f = Fixtures::load();
    let bearer = |token: &str| format!("Bearer {token}");

    let agent = f.auth.agent(&bearer(f.token("agent"))).await.unwrap();
    assert_eq!(agent.phone, "628200000001");
    rejected(f.auth.agent(&bearer(f.token("agentRevoked"))).await);
    rejected(f.auth.agent(&bearer(f.token("agentDisabled"))).await);
    // Signed with the portal key, not the agent key.
    rejected(f.auth.agent(&bearer(f.token("technician"))).await);

    assert_eq!(
        f.auth.customer("bearer  tok_valid").await.unwrap().user_id,
        "customer_ok"
    );
    rejected(f.auth.customer(&bearer("tok_expired")).await);
    rejected(f.auth.customer("").await);
}

#[tokio::test]
#[ignore = "needs the compatibility database"]
async fn session_and_time_behave_like_prisma() {
    let f = Fixtures::load();
    let (time_zone, sql_mode): (String, String) =
        sqlx::query_as("SELECT @@session.time_zone, @@session.sql_mode")
            .fetch_one(&f.pool)
            .await
            .unwrap();
    assert_eq!(time_zone, f.data["prismaSession"]["timeZone"]);
    assert_eq!(sql_mode, f.data["prismaSession"]["sqlMode"]);

    // A value Prisma wrote reads back as the same UTC wall clock.
    let (created,): (chrono::NaiveDateTime,) =
        sqlx::query_as("SELECT createdAt FROM companies LIMIT 1")
            .fetch_one(&f.pool)
            .await
            .unwrap();
    assert_eq!(
        format!("{}Z", created.format("%Y-%m-%dT%H:%M:%S%.3f")),
        f.data["prismaWrittenUtc"]
    );
}
