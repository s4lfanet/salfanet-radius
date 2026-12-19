#!/bin/bash
# Manual control of the optional Rust backend (docs/rust-migration/26).
#
#   bash deploy/rust-backend.sh status     version installed, version pinned in git, PM2 state, health
#   bash deploy/rust-backend.sh rollback   put the previous binary back and reload the service
#
# Run as the user that runs PM2 for the application (normally root). Changes nothing else.

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
export APP_DIR
source "$APP_DIR/deploy/update-lib.sh"

case "${1:-}" in
  status)
    dir=$(rust_dir)
    echo "enabled:   $(rust_enabled && echo yes || echo no)"
    if rust_pinned; then echo "pinned:    $RUST_TAG"; else echo "pinned:    (none)"; fi
    if [ -x "$dir/salfanet-api" ]; then echo "installed: $("$dir/salfanet-api" --version 2>/dev/null) $(sed -n 's/^tag=//p' "$dir/VERSION" 2>/dev/null)"; else echo "installed: (none)"; fi
    [ -f "$dir/salfanet-api.prev" ] && echo "previous:  present" || echo "previous:  (none)"
    command -v pm2 >/dev/null 2>&1 && pm2 describe salfanet-rust >/dev/null 2>&1 && echo "pm2:       registered" || echo "pm2:       not registered"
    WAIT_HEALTHY_TIMEOUT=3 wait_healthy "http://127.0.0.1:$(rust_port)/health" && echo "health:    ok" || echo "health:    no answer"
    ;;
  rollback)
    rollback_rust_binary
    ;;
  *)
    echo "usage: $0 status|rollback" >&2
    exit 2
    ;;
esac
