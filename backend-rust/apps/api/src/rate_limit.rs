//! The legacy `middleware/rate-limit.ts`: a fixed window per `ip:path`.
//!
//! Counting is in memory and bounded. The legacy code counts in Redis when it
//! can and falls back to memory; this is the memory half, so with Node and
//! Rust both serving, each keeps its own counts (a client can reach up to
//! twice the limit while both run). A shared Redis counter is not done here.
//!
//! Deliberately the same as the legacy code, odd parts included:
//! - the first request of a window is never refused, the `max + 1`-th is,
//! - requests from `127.0.0.1` or `::1` are never counted (nginx forwards the
//!   real address, so only a request that names none is exempt),
//! - an address passes `isValidIp` if it is dotted-quad IPv4 or any string of
//!   hex digits and colons (so `abc` is "valid IPv6" and `::ffff:1.2.3.4` is not).

use std::{collections::HashMap, net::IpAddr, sync::Mutex};

use axum::http::HeaderMap;

/// Requests allowed per window.
#[derive(Clone, Copy)]
pub struct Preset {
    pub max: u32,
    pub window_ms: u64,
}

/// `RateLimitPresets.veryRelaxed`.
pub const VERY_RELAXED: Preset = Preset {
    max: 500,
    window_ms: 60_000,
};

/// Now, in milliseconds since the epoch.
pub fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |d| u64::try_from(d.as_millis()).unwrap_or(u64::MAX))
}

/// Distinct `ip:path` keys kept before the oldest windows are dropped.
const CAPACITY: usize = 20_000;

struct Window {
    count: u32,
    reset_at: u64,
}

pub struct RateLimiter {
    windows: Mutex<HashMap<String, Window>>,
    capacity: usize,
}

impl Default for RateLimiter {
    fn default() -> Self {
        Self::with_capacity(CAPACITY)
    }
}

impl RateLimiter {
    pub fn with_capacity(capacity: usize) -> Self {
        Self {
            windows: Mutex::new(HashMap::new()),
            capacity: capacity.max(1),
        }
    }

    /// True when this request is over the limit.
    pub fn limited(
        &self,
        headers: &HeaderMap,
        peer: Option<IpAddr>,
        path: &str,
        preset: Preset,
        now_ms: u64,
    ) -> bool {
        let ip = client_ip(headers, peer);
        if ip == "127.0.0.1" || ip == "::1" || ip == "localhost" {
            return false;
        }
        self.count(&format!("{ip}:{path}"), preset, now_ms)
    }

    fn count(&self, key: &str, preset: Preset, now_ms: u64) -> bool {
        let mut windows = self
            .windows
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner);
        if let Some(window) = windows.get_mut(key)
            && window.reset_at >= now_ms
        {
            window.count = window.count.saturating_add(1);
            return window.count > preset.max;
        }
        if windows.len() >= self.capacity && !windows.contains_key(key) {
            Self::make_room(&mut windows, self.capacity, now_ms);
        }
        windows.insert(
            key.to_owned(),
            Window {
                count: 1,
                reset_at: now_ms + preset.window_ms,
            },
        );
        false
    }

    /// Drops finished windows; if all are live, the sixteenth that end first.
    fn make_room(windows: &mut HashMap<String, Window>, capacity: usize, now_ms: u64) {
        windows.retain(|_, w| w.reset_at >= now_ms);
        if windows.len() < capacity {
            return;
        }
        let mut ends: Vec<u64> = windows.values().map(|w| w.reset_at).collect();
        ends.sort_unstable();
        let cutoff = ends[(capacity / 16).min(ends.len() - 1)];
        windows.retain(|_, w| w.reset_at > cutoff);
    }

    #[cfg(test)]
    fn len(&self) -> usize {
        self.windows
            .lock()
            .unwrap_or_else(std::sync::PoisonError::into_inner)
            .len()
    }
}

/// A header as Node's `Headers.get` gives it: repeated headers joined by ", ",
/// bytes read as Latin-1.
fn header(headers: &HeaderMap, name: &str) -> Option<String> {
    let values: Vec<String> = headers
        .get_all(name)
        .iter()
        .map(|v| v.as_bytes().iter().map(|&b| char::from(b)).collect())
        .collect();
    (!values.is_empty()).then(|| values.join(", "))
}

/// JavaScript's `String.prototype.trim`.
fn trim(text: &str) -> &str {
    text.trim_matches(|c: char| {
        matches!(
            c,
            '\u{9}'..='\u{d}'
                | ' '
                | '\u{a0}'
                | '\u{1680}'
                | '\u{2000}'..='\u{200a}'
                | '\u{2028}'
                | '\u{2029}'
                | '\u{202f}'
                | '\u{205f}'
                | '\u{3000}'
                | '\u{feff}'
        )
    })
}

fn is_valid_ip(text: &str) -> bool {
    let text = trim(text);
    if text.is_empty() || text.chars().count() > 45 {
        return false;
    }
    let parts: Vec<&str> = text.split('.').collect();
    if parts.len() == 4
        && parts
            .iter()
            .all(|p| (1..=3).contains(&p.len()) && p.bytes().all(|b| b.is_ascii_digit()))
    {
        return parts
            .iter()
            .all(|p| p.parse::<u16>().is_ok_and(|n| n <= 255));
    }
    text.bytes().all(|b| b.is_ascii_hexdigit() || b == b':')
}

/// Cloudflare's address, then `x-real-ip`, then the first `x-forwarded-for`,
/// else the address of the connection (nginx always sets the headers, so this
/// is only reached by a caller that reaches the server directly, and Rust
/// listens on loopback only), else `unknown`.
pub fn client_ip(headers: &HeaderMap, peer: Option<IpAddr>) -> String {
    for name in ["cf-connecting-ip", "x-real-ip"] {
        if let Some(value) = header(headers, name)
            && is_valid_ip(&value)
        {
            return trim(&value).to_owned();
        }
    }
    if let Some(value) = header(headers, "x-forwarded-for") {
        let first = trim(value.split(',').next().unwrap_or_default());
        if is_valid_ip(first) {
            return first.to_owned();
        }
    }
    peer.map(|ip| ip.to_string())
        .filter(|ip| is_valid_ip(ip))
        .unwrap_or_else(|| "unknown".to_owned())
}

#[cfg(test)]
mod tests {
    use axum::http::{HeaderMap, HeaderValue};

    use super::*;

    fn headers(pairs: &[(&'static str, &str)]) -> HeaderMap {
        let mut map = HeaderMap::new();
        for (name, value) in pairs {
            map.append(
                *name,
                HeaderValue::from_str(value).unwrap_or_else(|_| HeaderValue::from_static("")),
            );
        }
        map
    }

    const P: Preset = Preset {
        max: 3,
        window_ms: 1000,
    };

    #[test]
    fn refuses_the_request_after_max() {
        let limiter = RateLimiter::default();
        let h = headers(&[("x-real-ip", "203.0.113.7")]);
        let outcome: Vec<bool> = (0..5)
            .map(|i| limiter.limited(&h, None, "/a", P, 100 + i))
            .collect();
        assert_eq!(outcome, [false, false, false, true, true]);
    }

    #[test]
    fn a_new_window_starts_after_the_old_one_ends() {
        let limiter = RateLimiter::default();
        let h = headers(&[("x-real-ip", "203.0.113.7")]);
        for i in 0..5 {
            limiter.limited(&h, None, "/a", P, 100 + i);
        }
        // reset_at is 1100: still inside at 1100, outside at 1101.
        assert!(limiter.limited(&h, None, "/a", P, 1100));
        assert!(!limiter.limited(&h, None, "/a", P, 1101));
    }

    #[test]
    fn each_address_and_path_counts_alone() {
        let limiter = RateLimiter::default();
        let a = headers(&[("x-real-ip", "203.0.113.7")]);
        let b = headers(&[("x-real-ip", "203.0.113.8")]);
        for _ in 0..4 {
            limiter.limited(&a, None, "/a", P, 0);
        }
        assert!(limiter.limited(&a, None, "/a", P, 0));
        assert!(!limiter.limited(&b, None, "/a", P, 0));
        assert!(!limiter.limited(&a, None, "/b", P, 0));
    }

    #[test]
    fn loopback_is_never_counted() {
        let limiter = RateLimiter::default();
        for ip in ["127.0.0.1", "::1"] {
            let h = headers(&[("x-real-ip", ip)]);
            assert!((0..50).all(|_| !limiter.limited(&h, None, "/a", P, 0)));
        }
        assert_eq!(limiter.len(), 0);
    }

    #[test]
    fn picks_the_address_like_the_legacy_code() {
        let ip = |pairs: &[(&'static str, &str)]| client_ip(&headers(pairs), None);
        assert_eq!(
            ip(&[
                ("cf-connecting-ip", " 198.51.100.1 "),
                ("x-real-ip", "1.1.1.1")
            ]),
            "198.51.100.1"
        );
        assert_eq!(
            ip(&[("cf-connecting-ip", "nonsense!"), ("x-real-ip", "1.1.1.1")]),
            "1.1.1.1"
        );
        assert_eq!(
            ip(&[("x-forwarded-for", "203.0.113.9, 10.0.0.1")]),
            "203.0.113.9"
        );
        assert_eq!(ip(&[("x-forwarded-for", "999.1.1.1")]), "unknown");
        assert_eq!(ip(&[("x-real-ip", "::ffff:1.2.3.4")]), "unknown");
        assert_eq!(ip(&[("x-real-ip", "abc")]), "abc");
        assert_eq!(ip(&[("x-real-ip", "2001:db8::1")]), "2001:db8::1");
        assert_eq!(ip(&[]), "unknown");
        // Without a usable header the connection address is used.
        let peer = Some("127.0.0.1".parse().unwrap_or(IpAddr::from([0, 0, 0, 0])));
        assert_eq!(
            client_ip(&headers(&[("x-real-ip", "999.1.1.1")]), peer),
            "127.0.0.1"
        );
        // Repeated headers are joined, so the first value leads.
        assert_eq!(
            ip(&[
                ("x-forwarded-for", "203.0.113.9"),
                ("x-forwarded-for", "10.0.0.1")
            ]),
            "203.0.113.9"
        );
    }

    #[test]
    fn memory_stays_bounded() {
        let limiter = RateLimiter::with_capacity(64);
        for i in 0..10_000u64 {
            let h = headers(&[(
                "x-real-ip",
                &format!("10.{}.{}.{}", i / 65_536 % 256, i / 256 % 256, i % 256),
            )]);
            limiter.limited(
                &h,
                None,
                "/a",
                Preset {
                    max: 3,
                    window_ms: 60_000,
                },
                i,
            );
            assert!(limiter.len() <= 64);
        }
    }
}
