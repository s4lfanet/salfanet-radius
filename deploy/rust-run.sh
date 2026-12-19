#!/bin/bash
# Starts the Rust backend with the few settings it needs, taken from backend/.env (then frontend/.env, the same order
# the updater uses). Only the keys listed here are read, nothing is printed, and the values are not written to the PM2
# dump (they are read at start, not stored in the process definition).
#
# Used by PM2 (deploy/ecosystem.rust.config.js) and by the installer's trial run on a temporary port
# (deploy/update-lib.sh). It listens on 127.0.0.1 only: the binary refuses any other address.
#
#   RUST_API_BIND       default 127.0.0.1:<RUST_BACKEND_PORT or 3002>
#   RUST_BACKEND_BIN    default <RUST_BACKEND_DIR or $APP_DIR/backend-rust/bin>/salfanet-api

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
BIN="${RUST_BACKEND_BIN:-${RUST_BACKEND_DIR:-$APP_DIR/backend-rust/bin}/salfanet-api}"

for key in DATABASE_URL NEXTAUTH_SECRET NEXTAUTH_URL JWT_SECRET AGENT_JWT_SECRET REDIS_HOST REDIS_PORT \
           NEXT_PUBLIC_TIMEZONE RADIUS_SERVER_IP VPS_IP RUST_BACKEND_PORT; do
  [ -n "${!key:-}" ] && continue
  for f in backend/.env frontend/.env; do
    v=$(sed -n "s/^${key}=//p" "$APP_DIR/$f" 2>/dev/null | tail -1 | tr -d '"' | tr -d "'" | tr -d '\r')
    if [ -n "$v" ]; then export "$key=$v"; break; fi
  done
done

export RUST_API_BIND="${RUST_API_BIND:-127.0.0.1:${RUST_BACKEND_PORT:-3002}}"
[ -x "$BIN" ] || { echo "salfanet-rust: no executable at $BIN" >&2; exit 1; }
exec "$BIN"
