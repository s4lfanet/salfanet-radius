//! Minimal RouterOS API client (plain TCP, port 8728).
//!
//! Written here because the maintained Rust crates are GPL or AGPL, which this
//! MIT project cannot link. The legacy backend also uses the unencrypted API
//! for the calls ported so far.

mod wire;

use std::{
    collections::{HashMap, HashSet},
    future::Future,
    sync::Arc,
    time::Duration,
};

use md5::{Digest, Md5};
use secrecy::{ExposeSecret, SecretString};
use tokio::{
    io::{AsyncRead, AsyncWrite},
    net::TcpStream,
    sync::Semaphore,
    task::JoinSet,
};

/// Connect, login and one command together; the legacy limit.
const ROUTER_DEADLINE: Duration = Duration::from_secs(20);
/// One listing command, as in the legacy `PRINT_TIMEOUT_MS`.
const PRINT_DEADLINE: Duration = Duration::from_secs(12);
/// Routers contacted at the same time by one request.
const MAX_CONCURRENT: usize = 16;
const MAX_ROWS: usize = 100_000;

#[derive(Debug, thiserror::Error)]
pub enum Error {
    #[error(transparent)]
    Io(#[from] std::io::Error),
    #[error("timed out")]
    Timeout,
    /// The router refused the command (wrong password, missing policy, …).
    #[error("router replied: {0}")]
    Refused(String),
    #[error("protocol error: {0}")]
    Protocol(&'static str),
}

#[derive(Debug, Clone)]
pub struct Endpoint {
    pub host: String,
    pub port: u16,
    pub username: String,
    pub password: SecretString,
}

pub type Record = HashMap<String, String>;

pub struct Session<S> {
    stream: S,
}

struct Reply {
    rows: Vec<Record>,
    /// Attributes of the closing `!done`.
    done: Record,
}

fn attributes(words: &[String]) -> Record {
    words
        .iter()
        .filter_map(|w| w.strip_prefix('=')?.split_once('='))
        .map(|(k, v)| (k.to_owned(), v.to_owned()))
        .collect()
}

impl<S: AsyncRead + AsyncWrite + Unpin> Session<S> {
    pub async fn login(stream: S, username: &str, password: &SecretString) -> Result<Self, Error> {
        let mut session = Self { stream };
        let name = format!("=name={username}");
        let plain = format!("=password={}", password.expose_secret());
        let reply = session.run(&["/login", &name, &plain]).await?;
        // RouterOS before 6.43 answers with a challenge instead.
        if let Some(challenge) = reply.done.get("ret") {
            let response = format!("=response={}", challenge_response(password, challenge)?);
            session.run(&["/login", &name, &response]).await?;
        }
        Ok(session)
    }

    async fn run(&mut self, words: &[&str]) -> Result<Reply, Error> {
        wire::write_sentence(&mut self.stream, words).await?;
        let mut rows = Vec::new();
        let mut refusal = None;
        loop {
            let sentence = wire::read_sentence(&mut self.stream).await?;
            let Some((kind, rest)) = sentence.split_first() else {
                continue;
            };
            match kind.as_str() {
                "!re" if rows.len() < MAX_ROWS => rows.push(attributes(rest)),
                "!re" => return Err(Error::Protocol("too many rows")),
                // RouterOS 7.18+ announces an empty result before `!done`.
                "!empty" => {}
                // `!done` still follows a trap.
                "!trap" => {
                    let message = attributes(rest).remove("message");
                    refusal = Some(message.unwrap_or_default());
                }
                "!done" => {
                    return match refusal {
                        Some(message) => Err(Error::Refused(message)),
                        None => Ok(Reply {
                            rows,
                            done: attributes(rest),
                        }),
                    };
                }
                "!fatal" => return Err(Error::Refused(rest.join(" "))),
                _ => return Err(Error::Protocol("unknown reply")),
            }
        }
    }

    /// Rows returned by a command such as `/ppp/active/print`.
    pub async fn print(&mut self, command: &str) -> Result<Vec<Record>, Error> {
        Ok(self.run(&[command]).await?.rows)
    }
}

/// `00` + MD5(0x00, password, challenge).
fn challenge_response(password: &SecretString, challenge: &str) -> Result<String, Error> {
    let bytes = (0..challenge.len())
        .step_by(2)
        .map(|i| {
            challenge
                .get(i..i + 2)
                .and_then(|pair| u8::from_str_radix(pair, 16).ok())
        })
        .collect::<Option<Vec<u8>>>()
        .ok_or(Error::Protocol("bad login challenge"))?;
    let mut hash = Md5::new();
    hash.update([0]);
    hash.update(password.expose_secret().as_bytes());
    hash.update(bytes);
    Ok(hash
        .finalize()
        .iter()
        .fold("00".to_owned(), |mut text, byte| {
            text.push_str(&format!("{byte:02x}"));
            text
        }))
}

async fn connect(endpoint: &Endpoint) -> Result<Session<TcpStream>, Error> {
    let stream = TcpStream::connect((endpoint.host.as_str(), endpoint.port)).await?;
    Session::login(stream, &endpoint.username, &endpoint.password).await
}

/// `name`, else `user`; rows with neither are skipped.
fn first_of(mut row: Record, preferred: &str, other: &str) -> Option<String> {
    row.remove(preferred)
        .filter(|v| !v.is_empty())
        .or_else(|| row.remove(other))
        .filter(|v| !v.is_empty())
}

async fn active_ppp_names(endpoint: &Endpoint) -> Result<HashSet<String>, Error> {
    let work = async {
        let rows = connect(endpoint).await?.print("/ppp/active/print").await?;
        Ok(rows
            .into_iter()
            .filter_map(|row| first_of(row, "name", "user"))
            .collect())
    };
    tokio::time::timeout(ROUTER_DEADLINE, work)
        .await
        .map_err(|_| Error::Timeout)?
}

/// Runs `work` against every router at most `MAX_CONCURRENT` at a time and
/// returns the answers keyed by router. Dropping the future (client gone,
/// request timeout) aborts the tasks.
async fn fan_out<T, F, Fut>(routers: Vec<(String, Endpoint)>, work: F) -> Vec<(String, T)>
where
    T: Send + 'static,
    F: Fn(Endpoint) -> Fut,
    Fut: Future<Output = T> + Send + 'static,
{
    let permits = Arc::new(Semaphore::new(MAX_CONCURRENT));
    let mut tasks = JoinSet::new();
    for (router, endpoint) in routers {
        let permits = Arc::clone(&permits);
        let job = work(endpoint);
        tasks.spawn(async move {
            // The semaphore is never closed.
            let _permit = permits.acquire_owned().await;
            (router, job.await)
        });
    }
    let mut answers = Vec::new();
    while let Some(result) = tasks.join_next().await {
        if let Ok(answer) = result {
            answers.push(answer);
        }
    }
    answers
}

/// Usernames with a live PPP session on any of the routers. A router that
/// cannot be asked contributes nothing; the others are unaffected.
pub async fn active_ppp_users(endpoints: Vec<Endpoint>) -> HashSet<String> {
    let routers = endpoints
        .into_iter()
        .map(|endpoint| (endpoint.host.clone(), endpoint))
        .collect();
    fan_out(routers, |endpoint| async move {
        active_ppp_names(&endpoint)
            .await
            .inspect_err(|error| {
                tracing::warn!(host = %endpoint.host, %error, "cannot list PPP sessions");
            })
            .unwrap_or_default()
    })
    .await
    .into_iter()
    .flat_map(|(_, names)| names)
    .collect()
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Kind {
    Ppp,
    Hotspot,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct LiveSession {
    pub router: String,
    pub kind: Kind,
    pub username: String,
}

/// A command that fails (for instance no hotspot package) only loses its own
/// rows.
async fn rows_or_empty<S: AsyncRead + AsyncWrite + Unpin>(
    session: &mut Session<S>,
    command: &str,
    host: &str,
) -> Vec<Record> {
    match tokio::time::timeout(PRINT_DEADLINE, session.print(command)).await {
        Ok(Ok(rows)) => rows,
        Ok(Err(error)) => {
            tracing::warn!(%host, %error, command, "router command failed");
            Vec::new()
        }
        Err(_) => {
            tracing::warn!(%host, command, "router command timed out");
            Vec::new()
        }
    }
}

async fn router_sessions(endpoint: Endpoint) -> Vec<(Kind, String)> {
    let work = async {
        let mut session = connect(&endpoint).await?;
        let ppp = rows_or_empty(&mut session, "/ppp/active/print", &endpoint.host).await;
        let hotspot = rows_or_empty(&mut session, "/ip/hotspot/active/print", &endpoint.host).await;
        Ok::<_, Error>(
            ppp.into_iter()
                .filter_map(|row| first_of(row, "name", "user").map(|n| (Kind::Ppp, n)))
                .chain(
                    hotspot.into_iter().filter_map(|row| {
                        first_of(row, "user", "name").map(|n| (Kind::Hotspot, n))
                    }),
                )
                .collect(),
        )
    };
    match tokio::time::timeout(ROUTER_DEADLINE, work).await {
        Ok(Ok(found)) => found,
        Ok(Err(error)) => {
            tracing::warn!(host = %endpoint.host, %error, "cannot list sessions");
            Vec::new()
        }
        Err(_) => {
            tracing::warn!(host = %endpoint.host, "listing sessions timed out");
            Vec::new()
        }
    }
}

/// Every PPP and hotspot session on the given routers, duplicates included.
/// A router that cannot be asked contributes nothing.
pub async fn live_sessions(routers: Vec<(String, Endpoint)>) -> Vec<LiveSession> {
    fan_out(routers, router_sessions)
        .await
        .into_iter()
        .flat_map(|(router, found)| {
            found.into_iter().map(move |(kind, username)| LiveSession {
                router: router.clone(),
                kind,
                username,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use tokio::io::DuplexStream;

    use super::*;

    /// Plays the router: for each expected command word, sends the replies.
    async fn router(mut stream: DuplexStream, script: Vec<(&str, Vec<Vec<&str>>)>) {
        for (command, replies) in script {
            let Ok(sentence) = wire::read_sentence(&mut stream).await else {
                return;
            };
            assert!(
                sentence.iter().any(|w| w == command),
                "{command} not in {sentence:?}"
            );
            for reply in replies {
                if wire::write_sentence(&mut stream, &reply).await.is_err() {
                    return;
                }
            }
        }
    }

    fn password() -> SecretString {
        SecretString::from("secret")
    }

    #[tokio::test]
    async fn collects_rows_after_a_plain_login() -> Result<(), Error> {
        let (client, server) = tokio::io::duplex(4096);
        tokio::spawn(router(
            server,
            vec![
                ("=password=secret", vec![vec!["!done"]]),
                (
                    "/ppp/active/print",
                    vec![vec!["!re", "=name=a=b", "=.id=*1"], vec!["!done"]],
                ),
                ("/ppp/active/print", vec![vec!["!empty"], vec!["!done"]]),
            ],
        ));
        let mut session = Session::login(client, "admin", &password()).await?;
        let rows = session.print("/ppp/active/print").await?;
        assert_eq!(rows[0].get("name").map(String::as_str), Some("a=b"));
        assert!(session.print("/ppp/active/print").await?.is_empty());
        Ok(())
    }

    #[tokio::test]
    async fn wrong_password_is_a_refusal() {
        let (client, server) = tokio::io::duplex(4096);
        tokio::spawn(router(
            server,
            vec![(
                "/login",
                vec![
                    vec!["!trap", "=message=invalid user name or password"],
                    vec!["!done"],
                ],
            )],
        ));
        let result = Session::login(client, "admin", &password()).await;
        assert!(matches!(result, Err(Error::Refused(m)) if m.starts_with("invalid")));
    }

    #[tokio::test]
    async fn answers_the_pre_643_challenge() -> Result<(), Error> {
        // MD5(00 ++ "secret" ++ 00112233445566778899aabbccddeeff)
        let expected = challenge_response(&password(), "00112233445566778899aabbccddeeff")?;
        let line = format!("=response={expected}");
        let (client, server) = tokio::io::duplex(4096);
        let script = tokio::spawn(async move {
            router(
                server,
                vec![
                    (
                        "/login",
                        vec![vec!["!done", "=ret=00112233445566778899aabbccddeeff"]],
                    ),
                    (line.as_str(), vec![vec!["!done"]]),
                ],
            )
            .await;
        });
        Session::login(client, "admin", &password()).await?;
        assert!(script.await.is_ok());
        assert_eq!(expected.len(), 34);
        Ok(())
    }
}
