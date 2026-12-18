//! Against a real RouterOS prepared by `compat/chr-setup.mjs`:
//! `CHR_PASSWORD=… cargo test -p salfanet-integrations -- --ignored`

// Test code: a failed lookup should fail the test.
#![allow(clippy::unwrap_used, clippy::expect_used, clippy::panic)]

use std::time::{Duration, Instant};

use salfanet_integrations::mikrotik::{Endpoint, Error, Session, active_ppp_users};
use secrecy::SecretString;
use tokio::net::TcpStream;

fn endpoint(password: Option<&str>) -> Endpoint {
    let secret = password.map_or_else(
        || std::env::var("CHR_PASSWORD").expect("CHR_PASSWORD"),
        str::to_owned,
    );
    Endpoint {
        host: "127.0.0.1".to_owned(),
        port: std::env::var("CHR_PORT").map_or(18728, |p| p.parse().unwrap()),
        username: "admin".to_owned(),
        password: SecretString::from(secret),
    }
}

async fn session(e: &Endpoint) -> Result<Session<TcpStream>, Error> {
    let stream = TcpStream::connect((e.host.as_str(), e.port)).await?;
    Session::login(stream, &e.username, &e.password).await
}

#[tokio::test]
#[ignore = "needs a MikroTik CHR"]
async fn lists_live_sessions_and_empty_results() {
    let mut names: Vec<String> = active_ppp_users(vec![endpoint(None)])
        .await
        .into_iter()
        .collect();
    names.sort();
    assert_eq!(names, ["cust-online", "user1"]);

    // No hotspot is configured, so RouterOS answers `!empty`.
    let mut session = session(&endpoint(None)).await.unwrap();
    let empty = session.print("/ip/hotspot/active/print").await.unwrap();
    assert!(empty.is_empty());
    // The session stays usable afterwards.
    assert_eq!(session.print("/ppp/active/print").await.unwrap().len(), 2);
}

#[tokio::test]
#[ignore = "needs a MikroTik CHR"]
async fn wrong_password_and_unknown_command_are_refusals() {
    let wrong = session(&endpoint(Some("not-the-password"))).await;
    assert!(matches!(wrong.err(), Some(Error::Refused(_))));

    let mut good = session(&endpoint(None)).await.unwrap();
    let unknown = good.print("/tidak/ada/print").await;
    assert!(matches!(unknown, Err(Error::Refused(_))));
}

#[tokio::test]
#[ignore = "needs a MikroTik CHR"]
async fn an_unreachable_router_does_not_hide_the_others() {
    let mut dead = endpoint(None);
    dead.port = 1;
    let started = Instant::now();
    let names = active_ppp_users(vec![dead, endpoint(None)]).await;
    assert_eq!(names.len(), 2);
    assert!(started.elapsed() < Duration::from_secs(20));
}
