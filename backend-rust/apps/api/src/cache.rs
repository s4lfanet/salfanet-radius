//! Deleting keys from the legacy backend's Redis cache after a write (ADR 020).
//!
//! The legacy routes for areas, profiles and routers read through a Redis
//! cache (`cacheAside`, 300 s) and delete the key after every write. A write
//! made here has to delete the same key, or a legacy reader would keep serving
//! the old list until the TTL ends. Rust reads do not use the cache.
//!
//! This is `DEL <key>` over the RESP protocol, nothing else, so no Redis client
//! crate is needed. Like the legacy `invalidateKey` it fails open: a Redis that
//! is down, slow or refuses the command is logged and counted, and the write
//! still succeeds. The address comes from `REDIS_HOST` and `REDIS_PORT` only
//! (the legacy code never reads `REDIS_URL`; ADR 021).

use std::{io, time::Duration};

use tokio::{
    io::{AsyncReadExt, AsyncWriteExt},
    net::TcpStream,
    time::timeout,
};

/// `CACHE_KEYS.areas` in `backend/src/server/cache/redis.ts`.
pub const AREAS_KEY: &str = "pppoe:areas";

/// The legacy client uses `connectTimeout: 2000`.
const CONNECT_TIMEOUT: Duration = Duration::from_millis(2000);
const IO_TIMEOUT: Duration = Duration::from_millis(1000);

#[derive(Clone, Debug)]
pub struct Invalidator {
    host: String,
    port: u16,
}

impl Invalidator {
    pub fn new(host: impl Into<String>, port: u16) -> Self {
        Self {
            host: host.into(),
            port,
        }
    }

    /// Deletes `key`. `true` when Redis answered with a count (0 or 1).
    pub async fn delete(&self, key: &str) -> bool {
        match self.try_delete(key).await {
            Ok(removed) => {
                tracing::debug!(key, removed, "cache key deleted");
                true
            }
            Err(error) => {
                metrics::counter!("cache_invalidation_failures_total").increment(1);
                tracing::warn!(
                    key,
                    %error,
                    "cache invalidation failed; a legacy reader may serve stale data until the TTL ends"
                );
                false
            }
        }
    }

    async fn try_delete(&self, key: &str) -> io::Result<i64> {
        let mut stream = timeout(
            CONNECT_TIMEOUT,
            TcpStream::connect((self.host.as_str(), self.port)),
        )
        .await
        .map_err(|_| io::Error::new(io::ErrorKind::TimedOut, "connect timed out"))??;
        let command = format!("*2\r\n$3\r\nDEL\r\n${}\r\n{key}\r\n", key.len());
        timeout(IO_TIMEOUT, stream.write_all(command.as_bytes()))
            .await
            .map_err(|_| io::Error::new(io::ErrorKind::TimedOut, "write timed out"))??;

        // The reply is one short line: `:1\r\n`, or `-ERR …\r\n`.
        let mut reply = Vec::with_capacity(64);
        let mut byte = [0u8; 1];
        while !reply.ends_with(b"\r\n") {
            if reply.len() >= 256 {
                return Err(io::Error::other("reply too long"));
            }
            let read = timeout(IO_TIMEOUT, stream.read(&mut byte))
                .await
                .map_err(|_| io::Error::new(io::ErrorKind::TimedOut, "no reply"))??;
            if read == 0 {
                return Err(io::Error::new(
                    io::ErrorKind::UnexpectedEof,
                    "connection closed",
                ));
            }
            reply.push(byte[0]);
        }
        let line = String::from_utf8_lossy(&reply[..reply.len() - 2]);
        match line.strip_prefix(':') {
            Some(count) => count
                .parse()
                .map_err(|_| io::Error::other("unreadable integer reply")),
            None => Err(io::Error::other(format!("redis refused: {line}"))),
        }
    }
}

#[cfg(test)]
mod tests {
    use tokio::net::TcpListener;

    use super::*;

    type Test = Result<(), Box<dyn std::error::Error>>;

    /// A one-shot server: reads the command, answers with `reply`, and hands the bytes it received back.
    async fn server(
        reply: &'static [u8],
    ) -> io::Result<(u16, tokio::task::JoinHandle<io::Result<Vec<u8>>>)> {
        let listener = TcpListener::bind("127.0.0.1:0").await?;
        let port = listener.local_addr()?.port();
        let task = tokio::spawn(async move {
            let (mut stream, _) = listener.accept().await?;
            let mut received = vec![0u8; 128];
            let n = stream.read(&mut received).await?;
            received.truncate(n);
            stream.write_all(reply).await?;
            Ok(received)
        });
        Ok((port, task))
    }

    #[tokio::test]
    async fn sends_del_in_resp_and_accepts_a_count() -> Test {
        let (port, task) = server(b":1\r\n").await?;
        assert!(Invalidator::new("127.0.0.1", port).delete(AREAS_KEY).await);
        assert_eq!(
            task.await??,
            b"*2\r\n$3\r\nDEL\r\n$11\r\npppoe:areas\r\n".to_vec()
        );
        Ok(())
    }

    #[tokio::test]
    async fn a_missing_key_is_not_an_error() -> Test {
        let (port, _task) = server(b":0\r\n").await?;
        assert!(Invalidator::new("127.0.0.1", port).delete(AREAS_KEY).await);
        Ok(())
    }

    #[tokio::test]
    async fn a_refused_command_fails_open() -> Test {
        let (port, _task) = server(b"-NOAUTH Authentication required.\r\n").await?;
        assert!(!Invalidator::new("127.0.0.1", port).delete(AREAS_KEY).await);
        Ok(())
    }

    #[tokio::test]
    async fn a_closed_port_fails_open() -> Test {
        // Bind, note the port, close it again: nothing listens there.
        let port = TcpListener::bind("127.0.0.1:0").await?.local_addr()?.port();
        assert!(!Invalidator::new("127.0.0.1", port).delete(AREAS_KEY).await);
        Ok(())
    }

    #[tokio::test]
    async fn a_silent_server_times_out() -> Test {
        let listener = TcpListener::bind("127.0.0.1:0").await?;
        let port = listener.local_addr()?.port();
        let _hold = tokio::spawn(async move {
            let _connection = listener.accept().await;
            tokio::time::sleep(Duration::from_secs(5)).await;
        });
        let started = std::time::Instant::now();
        assert!(!Invalidator::new("127.0.0.1", port).delete(AREAS_KEY).await);
        assert!(started.elapsed() < Duration::from_secs(3));
        Ok(())
    }
}
