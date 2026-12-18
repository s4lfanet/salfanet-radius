use std::{net::SocketAddr, time::Instant};

use axum::{
    Json,
    extract::{ConnectInfo, MatchedPath, Request},
    http::{HeaderMap, StatusCode},
    middleware::Next,
    response::{IntoResponse, Response},
};
use serde_json::json;

/// True only for a direct call from this machine. A request relayed by nginx
/// also arrives from loopback, so any forwarded address must be loopback too.
fn is_local(peer: SocketAddr, headers: &HeaderMap) -> bool {
    peer.ip().is_loopback()
        && ["x-real-ip", "x-forwarded-for"]
            .iter()
            .flat_map(|name| headers.get_all(*name))
            .all(|value| {
                value.to_str().is_ok_and(|v| {
                    v.split(',').all(|part| {
                        part.trim()
                            .parse::<std::net::IpAddr>()
                            .is_ok_and(|ip| ip.to_canonical().is_loopback())
                    })
                })
            })
}

pub async fn local_only(
    ConnectInfo(peer): ConnectInfo<SocketAddr>,
    request: Request,
    next: Next,
) -> Response {
    if is_local(peer, request.headers()) {
        next.run(request).await
    } else {
        (StatusCode::FORBIDDEN, Json(json!({ "error": "Forbidden" }))).into_response()
    }
}

pub fn request_span<B>(request: &axum::http::Request<B>) -> tracing::Span {
    let request_id = request
        .headers()
        .get("x-request-id")
        .and_then(|v| v.to_str().ok())
        .unwrap_or_default();
    tracing::info_span!(
        "request",
        method = %request.method(),
        path = request.uri().path(),
        request_id,
    )
}

pub async fn record_metrics(request: Request, next: Next) -> Response {
    let method = request.method().to_string();
    // The route template, not the raw path, keeps label cardinality bounded.
    let route = request
        .extensions()
        .get::<MatchedPath>()
        .map(|p| p.as_str().to_owned())
        .unwrap_or_default();
    let started = Instant::now();
    let response = next.run(request).await;
    let labels = [
        ("method", method),
        ("route", route),
        ("status", response.status().as_u16().to_string()),
    ];
    metrics::histogram!("http_request_duration_seconds", &labels)
        .record(started.elapsed().as_secs_f64());
    response
}

#[cfg(test)]
mod tests {
    use axum::http::{HeaderName, HeaderValue};

    use super::*;

    fn headers(pairs: &[(&'static str, &'static str)]) -> HeaderMap {
        pairs
            .iter()
            .map(|(k, v)| (HeaderName::from_static(k), HeaderValue::from_static(v)))
            .collect()
    }

    #[test]
    fn refuses_proxied_and_remote_callers() {
        let local = SocketAddr::from(([127, 0, 0, 1], 5000));
        let remote = SocketAddr::from(([10, 0, 0, 5], 5000));

        assert!(is_local(local, &HeaderMap::new()));
        assert!(is_local(local, &headers(&[("x-real-ip", "::1")])));
        assert!(!is_local(local, &headers(&[("x-real-ip", "203.0.113.9")])));
        assert!(!is_local(
            local,
            &headers(&[("x-forwarded-for", "127.0.0.1, 203.0.113.9")])
        ));
        assert!(!is_local(remote, &headers(&[("x-real-ip", "127.0.0.1")])));
    }
}
