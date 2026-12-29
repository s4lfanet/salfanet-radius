#!/bin/bash
# ============================================================================
# SALFANET RADIUS - VPS Updater
# ============================================================================
# Update existing installation to the latest GitHub release.
#
# Usage:
#   bash updater.sh                         # Update to latest release
#   bash updater.sh --version v2.12.0       # Update to specific version
#   bash updater.sh --branch master         # Update from git branch (no build)
#   bash updater.sh --with-backup           # Keep a source copy before updating (off by default)
# ============================================================================

set -e
set -o pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# ─── Colors ────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; WHITE='\033[1;37m'; NC='\033[0m'

print_step()    { echo -e "\n${CYAN}▶ $1${NC}"; }
print_success() { echo -e "${GREEN}✓ $1${NC}"; }
print_info()    { echo -e "${YELLOW}  $1${NC}"; }
print_error()   { echo -e "${RED}✗ $1${NC}" >&2; }

# ─── Config ────────────────────────────────────────────────────────────────
APP_DIR="${APP_DIR:-/var/www/salfanet-radius}"
GITHUB_REPO="s4lfanet/salfanet-radius"
PM2_FRONTEND_NAME="salfanet-frontend"
PM2_BACKEND_NAME="salfanet-backend"
PM2_CRON_NAME="salfanet-cron"
PM2_WA_NAME="salfanet-wa"
BACKUP_BASE="/root/salfanet-backups"
TARGET_VERSION=""
USE_BRANCH=""
# No source backup by default: the code is in git and the database has its own
# backups. A copy per update is what filled the VPS disk.
SKIP_BACKUP=true
ARCH="amd64"
GENIEACS_BACKUP_SQL="/tmp/genieacs-data-backup-$$.sql"

# ─── GenieACS data backup/restore helpers ──────────────────────────────────
# Backup tabel genieacs_provisions, genieacs_presets, genieacs_vp_scripts
# ke file SQL sementara sebelum prisma db push. Ini mencegah data terhapus
# ketika prisma db push --accept-data-loss melakukan DROP TABLE akibat perubahan schema.
_parse_db_parts() {
    local db_url=""
    if [ -f "$APP_DIR/.env" ]; then
        db_url=$(grep '^DATABASE_URL=' "$APP_DIR/.env" | cut -d= -f2- | tr -d '"' | head -1)
    fi
    [ -z "$db_url" ] && return 1
    [[ "$db_url" != mysql* ]] && return 1

    local without_scheme="${db_url#mysql://}"
    local userpass="${without_scheme%%@*}"
    _DB_USER="${userpass%%:*}"
    _DB_PASS="${userpass#*:}"
    local hostport_db="${without_scheme#*@}"
    local hostport="${hostport_db%%/*}"
    _DB_NAME="${hostport_db#*/}"
    _DB_NAME="${_DB_NAME%%\?*}"
    _DB_HOST="${hostport%%:*}"
    _DB_PORT="${hostport##*:}"
    [[ "$_DB_PORT" == "$_DB_HOST" ]] && _DB_PORT="3306"
    return 0
}

# ─── Amankan sesi WhatsApp native (Baileys) sebelum file aplikasi diganti ─────
# Instalasi lama menyimpan sesi di backend/.baileys_auth (di dalam folder aplikasi);
# git clean / rsync --delete menghapusnya sehingga WA logout tiap update.
WA_AUTH_PERSIST=/var/data/salfanet/baileys_auth
preserve_wa_session() {
    mkdir -p "$WA_AUTH_PERSIST" 2>/dev/null || return 0
    for legacy in "$APP_DIR/backend/.baileys_auth" "$APP_DIR/.baileys_auth"; do
        if [ -f "$legacy/creds.json" ] && [ ! -f "$WA_AUTH_PERSIST/creds.json" ]; then
            cp -a "$legacy/." "$WA_AUTH_PERSIST/" 2>/dev/null && print_info "Sesi WhatsApp diamankan ke $WA_AUTH_PERSIST"
        fi
    done
}

backup_genieacs_data() {
    command -v mysqldump &>/dev/null || return 0
    _parse_db_parts || return 0

    mysqldump -h"$_DB_HOST" -P"$_DB_PORT" -u"$_DB_USER" -p"$_DB_PASS" \
        --no-create-info --replace --single-transaction \
        "$_DB_NAME" genieacs_provisions genieacs_presets genieacs_vp_scripts \
        > "$GENIEACS_BACKUP_SQL" 2>/dev/null \
        && print_success "GenieACS data backed up ($(wc -l < "$GENIEACS_BACKUP_SQL" 2>/dev/null || echo 0) lines)" \
        || { print_info "GenieACS backup skipped (tables may not exist yet)"; rm -f "$GENIEACS_BACKUP_SQL"; }
}

restore_genieacs_data() {
    [ -f "$GENIEACS_BACKUP_SQL" ] && [ -s "$GENIEACS_BACKUP_SQL" ] || return 0
    command -v mysql &>/dev/null || return 0
    _parse_db_parts || return 0

    mysql -h"$_DB_HOST" -P"$_DB_PORT" -u"$_DB_USER" -p"$_DB_PASS" "$_DB_NAME" \
        < "$GENIEACS_BACKUP_SQL" 2>/dev/null \
        && print_success "GenieACS data restored from backup" \
        || print_info "GenieACS restore: check manually if data is missing"
    rm -f "$GENIEACS_BACKUP_SQL"
}

# Apply flat SQL migration files from prisma/migrations/*.sql
# Tracks applied files in /var/lib/salfanet-applied-migrations.txt
# Safe to run multiple times — already-applied files are skipped.
apply_sql_migrations() {
    command -v mysql &>/dev/null || return 0
    _parse_db_parts || return 0
    local APPLIED_LOG="/var/lib/salfanet-applied-migrations.txt"
    local MIGRATIONS_DIR="$APP_DIR/backend/prisma/migrations"
    [ -d "$MIGRATIONS_DIR" ] || MIGRATIONS_DIR="$APP_DIR/prisma/migrations"
    [ -d "$MIGRATIONS_DIR" ] || return 0

    touch "$APPLIED_LOG" 2>/dev/null || true

    local applied=0
    local skipped=0
    # Find all *.sql files directly under prisma/migrations/ (not in sub-folders used by prisma migrate)
    while IFS= read -r -d '' sql_file; do
        local filename
        filename=$(basename "$sql_file")
        if grep -qxF "$filename" "$APPLIED_LOG" 2>/dev/null; then
            skipped=$((skipped + 1))
            continue
        fi
        # Run with --force so multi-statement files don't abort on first error.
        # Schema state is authoritative via prisma db push; SQL files are best-effort
        # (e.g. ADD COLUMN for things outside Prisma, or index creation).
        # Errors 1060 (duplicate column) and 1061 (duplicate index) are harmless —
        # they mean the column/index was already created by a previous db push.
        mysql --force -h"$_DB_HOST" -P"$_DB_PORT" -u"$_DB_USER" -p"$_DB_PASS" "$_DB_NAME" \
            < "$sql_file" 2>/tmp/salfanet-migration-err.log || true
        # Always mark as applied (prisma db push is the source of truth for schema)
        echo "$filename" >> "$APPLIED_LOG"
        applied=$((applied + 1))
        # Show only non-trivial errors (ignore duplicate column/index, which are expected)
        local real_errors
        real_errors=$(grep -v "ERROR 1060\|ERROR 1061\|Duplicate column\|Duplicate key" \
            /tmp/salfanet-migration-err.log 2>/dev/null | grep "ERROR" | head -3)
        if [ -n "$real_errors" ]; then
            print_info "Migration note ($filename): $real_errors"
        else
            print_success "Migration applied: $filename"
        fi
    done < <(find "$MIGRATIONS_DIR" -maxdepth 1 -name "*.sql" -print0 | sort -z)

    [ $applied -gt 0 ] && print_success "Applied $applied SQL migration(s), skipped $skipped" || \
        print_info "SQL migrations: $skipped already applied, nothing new"
}

# Ensure VAPID keys exist in .env for web push notifications.
# Generates new keys via web-push if missing. Idempotent — skips if already present.
ensure_vapid_keys() {
    local ENV_FILE="$APP_DIR/.env"
    [ -f "$ENV_FILE" ] || return 0

    # Check if both keys already exist
    if grep -q '^VAPID_PUBLIC_KEY=' "$ENV_FILE" 2>/dev/null && \
       grep -q '^VAPID_PRIVATE_KEY=' "$ENV_FILE" 2>/dev/null; then
        print_info "VAPID keys already configured — skipping generation"
        return 0
    fi

    print_step "Generating VAPID keys for web push notifications"

    # Try npx web-push generate-vapid-keys (outputs JSON with --json flag or text)
    local VAPID_OUT
    VAPID_OUT=$(cd "$APP_DIR/backend" && npx web-push generate-vapid-keys --json 2>/dev/null) || true

    local PUB_KEY=""
    local PRIV_KEY=""

    if [ -n "$VAPID_OUT" ]; then
        # Parse JSON output: {"publicKey":"...","privateKey":"..."}
        PUB_KEY=$(echo "$VAPID_OUT" | grep -o '"publicKey"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*: *"//;s/"$//')
        PRIV_KEY=$(echo "$VAPID_OUT" | grep -o '"privateKey"[[:space:]]*:[[:space:]]*"[^"]*"' | head -1 | sed 's/.*: *"//;s/"$//')
    fi

    # Fallback: parse text output (legacy format)
    if [ -z "$PUB_KEY" ] || [ -z "$PRIV_KEY" ]; then
        VAPID_OUT=$(cd "$APP_DIR/backend" && npx web-push generate-vapid-keys 2>&1) || true
        PUB_KEY=$(echo "$VAPID_OUT" | grep -i 'Public Key' | head -1 | sed 's/.*:[[:space:]]*//' | tr -d '[:space:]')
        PRIV_KEY=$(echo "$VAPID_OUT" | grep -i 'Private Key' | head -1 | sed 's/.*:[[:space:]]*//' | tr -d '[:space:]')
    fi

    if [ -z "$PUB_KEY" ] || [ -z "$PRIV_KEY" ]; then
        print_info "Could not generate VAPID keys automatically — web-push not available"
        print_info "Run manually: cd backend && npx web-push generate-vapid-keys"
        return 0
    fi

    # Append to .env (don't overwrite existing lines)
    echo "" >> "$ENV_FILE"
    echo "# Web Push VAPID keys (auto-generated)" >> "$ENV_FILE"
    echo "VAPID_PUBLIC_KEY=$PUB_KEY" >> "$ENV_FILE"
    echo "VAPID_PRIVATE_KEY=$PRIV_KEY" >> "$ENV_FILE"

    # Also set contact email if missing
    if ! grep -q '^VAPID_CONTACT_EMAIL=' "$ENV_FILE" 2>/dev/null; then
        echo "VAPID_CONTACT_EMAIL=admin@salfa.my.id" >> "$ENV_FILE"
    fi

    print_success "VAPID keys generated and added to .env"

    # Copy .env to backend standalone if it exists (for runtime)
    if [ -f "$APP_DIR/backend/.next/standalone/backend/.env" ]; then
        cp "$ENV_FILE" "$APP_DIR/backend/.next/standalone/backend/.env"
    fi
}

# Detect architecture
if [ "$(uname -m)" = "aarch64" ] || [ "$(uname -m)" = "arm64" ]; then
    ARCH="arm64"
fi

# ─── Parse args ────────────────────────────────────────────────────────────
while [[ "$#" -gt 0 ]]; do
    case $1 in
        --version)     TARGET_VERSION="$2"; shift ;;
        --branch)      USE_BRANCH="$2"; shift ;;
        --skip-backup) SKIP_BACKUP=true ;;
        --with-backup) SKIP_BACKUP=false ;;
        --app-dir)     APP_DIR="$2"; shift ;;
        --help|-h)
            echo "Usage: bash updater.sh [--version vX.Y.Z] [--branch master] [--with-backup]"
            exit 0 ;;
    esac
    shift
done

# Default to git branch mode (no GitHub Releases used)
if [ -z "$USE_BRANCH" ] && [ -z "$TARGET_VERSION" ]; then
    USE_BRANCH="master"
fi

# ─── Sanity checks ─────────────────────────────────────────────────────────
if [ "$EUID" -ne 0 ]; then
    print_error "Run as root: sudo bash updater.sh"
    exit 1
fi

if [ ! -d "$APP_DIR" ]; then
    print_error "App not found at $APP_DIR. Run the installer first."
    exit 1
fi

# ─── Show current version ──────────────────────────────────────────────────
CURRENT_VERSION="unknown"
if [ -f "$APP_DIR/VERSION" ]; then
    CURRENT_VERSION=$(cat "$APP_DIR/VERSION")
elif [ -f "$APP_DIR/frontend/package.json" ]; then
    CURRENT_VERSION=$(node -p "require('$APP_DIR/frontend/package.json').version" 2>/dev/null || echo "unknown")
elif [ -f "$APP_DIR/package.json" ]; then
    CURRENT_VERSION=$(node -p "require('$APP_DIR/package.json').version" 2>/dev/null || echo "unknown")
fi

echo ""
echo -e "${WHITE}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${WHITE}║      SALFANET RADIUS — VPS Updater               ║${NC}"
echo -e "${WHITE}╚══════════════════════════════════════════════════╝${NC}"
echo ""
print_info "App dir      : $APP_DIR"
print_info "Current ver  : $CURRENT_VERSION"
print_info "Architecture : $ARCH"
echo ""

# ──────────────────────────────────────────────────────────────────────────
# MODE A: Update via git pull (branch mode, no build download)
# ──────────────────────────────────────────────────────────────────────────
if [ -n "$USE_BRANCH" ]; then
    print_step "Updating via git branch: $USE_BRANCH"

    if [ ! -d "$APP_DIR/.git" ]; then
        print_error "Not a git repo at $APP_DIR. Use release mode instead."
        exit 1
    fi

    cd "$APP_DIR"

    # Backup
    if [ "$SKIP_BACKUP" = false ]; then
        print_step "Creating backup"
        BACKUP_DIR="$BACKUP_BASE/$(date +%Y%m%d-%H%M%S)-git"
        mkdir -p "$BACKUP_DIR"
        # Exclude node_modules and .next — they can be rebuilt (each ~2GB).
        # No `cp -r` fallback: without excludes it copies ~4GB per backup and
        # filled the disk. tar handles the same excludes when rsync is absent.
        rsync -a --exclude='node_modules' --exclude='.next' --exclude='.git' \
            "$APP_DIR/" "$BACKUP_DIR/app/" 2>/dev/null || \
            tar -C "$APP_DIR" --exclude='./node_modules' --exclude='./.next' --exclude='./.git' -cf - . | tar -C "$BACKUP_DIR/app" -xf - || \
            print_info "Backup skipped (rsync and tar unavailable)"
        print_success "Backup saved to $BACKUP_DIR ($(du -sh "$BACKUP_DIR" 2>/dev/null | cut -f1))"

        # Prune old backups — keep only 2 most recent
        BACKUP_COUNT=$(ls -1t "$BACKUP_BASE" 2>/dev/null | wc -l)
        if [ "$BACKUP_COUNT" -gt 2 ]; then
            ls -1t "$BACKUP_BASE" | tail -n +3 | while read -r OLD; do
                rm -rf "${BACKUP_BASE:?}/$OLD"
                print_info "Removed old backup: $OLD"
            done
        fi
    fi

    # ─── Migrate uploads to persistent directory ───────────────────────
    # Uploads now live in /var/data/salfanet/uploads/ (outside git/build).
    # Migrate any remaining files from legacy public/uploads/ location.
    UPLOAD_DIR="${UPLOAD_DIR:-/var/data/salfanet/uploads}"
    mkdir -p "$UPLOAD_DIR"

    # Add UPLOAD_DIR to .env if not present
    if [ -f "$APP_DIR/.env" ] && ! grep -q '^UPLOAD_DIR=' "$APP_DIR/.env"; then
        echo "" >> "$APP_DIR/.env"
        echo "# Persistent upload directory (survives rebuilds)" >> "$APP_DIR/.env"
        echo "UPLOAD_DIR=$UPLOAD_DIR" >> "$APP_DIR/.env"
        print_success "UPLOAD_DIR added to .env"
    fi

    # One-time migration from public/uploads/ to persistent dir
    if [ -d "$APP_DIR/public/uploads" ] && [ "$(ls -A "$APP_DIR/public/uploads" 2>/dev/null)" ]; then
        for subdir in "$APP_DIR/public/uploads"/*/; do
            [ -d "$subdir" ] || continue
            dirname=$(basename "$subdir")
            if [ "$(ls -A "$subdir" 2>/dev/null)" ]; then
                mkdir -p "$UPLOAD_DIR/$dirname"
                cp -rn "$subdir"* "$UPLOAD_DIR/$dirname/" 2>/dev/null || true
            fi
        done
        print_success "Uploads migrated to $UPLOAD_DIR (safe from rebuilds)"
    fi

    preserve_wa_session
    git fetch origin
    git reset --hard "origin/$USE_BRANCH"
    # -e: exclude file/direktori penting yang mungkin ada secara lokal (tidak di-gitignore)
    # File .env dan yang ada di .gitignore sudah aman (git clean tanpa -x tidak menyentuhnya)
    git clean -fd \
        -e 'ecosystem.config.js' \
        -e 'freeradius-config/' \
        -e '*.local' \
        -e '.env.production'

    # ── Update ecosystem.config.js (untracked by git) ─────────────────────
    # ecosystem.config.js is untracked — git clean removes it, must be restored.
    ECOSYSTEM_CHANGED=false
    if [ -f "$APP_DIR/production/ecosystem.config.js" ]; then
        OLD_SCRIPT=$(grep -o "script:.*'[^']*'" "$APP_DIR/ecosystem.config.js" 2>/dev/null | grep -i cron | head -1 || echo "")
        cp "$APP_DIR/production/ecosystem.config.js" "$APP_DIR/ecosystem.config.js"
        NEW_SCRIPT=$(grep -o "script:.*'[^']*'" "$APP_DIR/ecosystem.config.js" 2>/dev/null | grep -i cron | head -1 || echo "")
        if [ "$OLD_SCRIPT" != "$NEW_SCRIPT" ]; then
            ECOSYSTEM_CHANGED=true
        fi
        print_success "ecosystem.config.js updated from production/"
    fi

    # ── Cleanup stale files from refactor phases ────────────────────────
    print_step "Cleaning up stale files from refactor"
    for stale in \
        "src/server/push.service.ts" \
        "src/server/push.service.js" \
        "firebase-service-account.json" \
        "src/lib/cron" \
        "src/app/coordinator" \
        "src/app/admin/coordinators" \
        "src/app/api/billing" \
        "src/app/api/cron/history" \
        "src/app/api/settings/telegram-backup" \
        "src/components/dashboard" \
        "chk-pg.js" "deploy.sh" "bad-files.txt" "start-dev.ps1" "kill-ports.ps1"; do
        if [ -e "$APP_DIR/$stale" ]; then
            rm -rf "${APP_DIR:?}/$stale"
            print_info "Removed stale: $stale"
        fi
    done
    print_success "Stale file cleanup done"

    print_step "Installing dependencies"
    # Monorepo with two Next.js apps (frontend/ + backend/).
    # Prefer pnpm at the workspace root; fall back to npm install in each app.
    # Use --no-frozen-lockfile to avoid interactive prompts and allow lockfile updates.
    if command -v pnpm &>/dev/null; then
        pnpm install --no-frozen-lockfile 2>&1 | tail -10
    else
        print_info "pnpm not found — installing in frontend/ and backend/ separately..."
        (cd "$APP_DIR/frontend" && npm install --production=false 2>&1 | tail -10)
        (cd "$APP_DIR/backend"  && npm install --production=false 2>&1 | tail -10)
    fi

    print_step "Generating Prisma client"
    # Use locally installed prisma (not npx which may download v7+ with breaking changes)
    PRISMA_BIN="$APP_DIR/backend/node_modules/.bin/prisma"
    if [ ! -x "$PRISMA_BIN" ]; then
        PRISMA_BIN="$APP_DIR/node_modules/.bin/prisma"
    fi
    if [ -x "$PRISMA_BIN" ]; then
        (cd "$APP_DIR/backend" && "$PRISMA_BIN" generate)
    else
        print_info "Local prisma not found, falling back to npx prisma@6"
        (cd "$APP_DIR/backend" && npx prisma@6 generate)
    fi

    print_step "Running database migrations"
    backup_genieacs_data
    if [ -x "$PRISMA_BIN" ]; then
        (cd "$APP_DIR/backend" && "$PRISMA_BIN" db push --accept-data-loss 2>/dev/null || "$PRISMA_BIN" db push)
    else
        (cd "$APP_DIR/backend" && npx prisma@6 db push --accept-data-loss 2>/dev/null || npx prisma@6 db push)
    fi
    # Add any permission keys that are new in this release (never removes or resets).
    (cd "$APP_DIR/backend" && npx --yes tsx prisma/seeds/sync-permissions.ts) || echo "Permission sync failed (continuing)"
    # Add/upgrade the built-in isolation templates (admin-edited ones are kept).
    (cd "$APP_DIR/backend" && npx --yes tsx prisma/seeds/sync-isolation-templates.ts) || echo "Isolation template sync failed (continuing)"
    # Urutan rate limit upload/download dan Shared User pada paket lama.
    (cd "$APP_DIR/backend" && npx --yes tsx prisma/seeds/fix-profile-limits.ts) || echo "Profile limit migration failed (continuing)"
    restore_genieacs_data
    apply_sql_migrations || true
    # Migrate legacy admin_user -> admin_users if needed and ensure
    # at least one active SUPER_ADMIN exists.
    if [ -f "$APP_DIR/frontend/vps-install/fix-auth-after-update.sh" ]; then
        print_step "Running auth self-heal checks"
        APP_DIR="$APP_DIR" bash "$APP_DIR/frontend/vps-install/fix-auth-after-update.sh" 2>&1 | tail -10 || true
    fi

    # Ensure VAPID keys for web push notifications
    ensure_vapid_keys

    print_step "Building application"
    print_info "Removing previous .next build caches for clean build..."
    rm -rf "$APP_DIR/backend/.next" 2>/dev/null || true
    rm -rf "$APP_DIR/frontend/.next" 2>/dev/null || true

    # ── Build backend (API routes + Prisma + services, port 3001) ──────────
    print_info "Building backend..."
    cd "$APP_DIR/backend"
    if [ -x "$PRISMA_BIN" ]; then
        "$PRISMA_BIN" generate
    else
        npx prisma@6 generate
    fi
    NODE_OPTIONS="--max-old-space-size=1536" NEXT_TELEMETRY_DISABLED=1 npx next build
    if [ -d ".next/standalone" ]; then
        mkdir -p .next/standalone/backend/public
        cp -r public/. .next/standalone/backend/public/ 2>/dev/null || true
        mkdir -p .next/standalone/backend/.next
        cp -r .next/static .next/standalone/backend/.next/static/ 2>/dev/null || true
        cp .env .next/standalone/backend/.env 2>/dev/null || true
        print_success "Backend static assets copied to standalone"
    fi

    # ── Build frontend (UI + NextAuth routes, port 3000) ───────────────────
    print_info "Building frontend..."
    cd "$APP_DIR/frontend"
    NODE_OPTIONS="--max-old-space-size=1536" NEXT_TELEMETRY_DISABLED=1 npx next build
    if [ -d ".next/standalone" ]; then
        mkdir -p .next/standalone/frontend/public
        cp -r public/. .next/standalone/frontend/public/ 2>/dev/null || true
        mkdir -p .next/standalone/frontend/.next
        cp -r .next/static .next/standalone/frontend/.next/static/ 2>/dev/null || true
        cp .env .next/standalone/frontend/.env 2>/dev/null || true
        print_success "Frontend static assets copied to standalone"
    fi

    print_step "Restarting services"
    # Two Next.js apps: salfanet-frontend (port 3000) + salfanet-backend (port 3001).
    # Self-heal old PM2 app definitions that still use "npm start / next start"
    # or the legacy single-app "salfanet-radius" name.
    APP_NEEDS_MIGRATION=false
    CURRENT_FE_SCRIPT=$(pm2 describe "$PM2_FRONTEND_NAME" 2>/dev/null | grep -i "script path" | head -1 | sed 's/.*: //')
    if [ -n "$CURRENT_FE_SCRIPT" ] && [[ "$CURRENT_FE_SCRIPT" != *"frontend/.next/standalone"* ]]; then
        APP_NEEDS_MIGRATION=true
        print_info "PM2 frontend script is legacy ($CURRENT_FE_SCRIPT) — migrating to standalone"
    fi
    # Legacy single-app process may still be named salfanet-radius
    if pm2 describe "salfanet-radius" &>/dev/null; then
        APP_NEEDS_MIGRATION=true
        print_info "Legacy salfanet-radius process detected — migrating to split apps"
        pm2 delete "salfanet-radius" 2>/dev/null || true
    fi

    if [ "$APP_NEEDS_MIGRATION" = true ] && [ -f "$APP_DIR/ecosystem.config.js" ]; then
        pm2 start "$APP_DIR/ecosystem.config.js" --only "$PM2_FRONTEND_NAME" 2>&1 | tail -3
        pm2 start "$APP_DIR/ecosystem.config.js" --only "$PM2_BACKEND_NAME" 2>&1 | tail -3
        print_success "salfanet-frontend + salfanet-backend started from ecosystem config"
    else
        pm2 reload "$PM2_FRONTEND_NAME" --update-env 2>/dev/null || pm2 restart "$PM2_FRONTEND_NAME" 2>/dev/null || true
        pm2 reload "$PM2_BACKEND_NAME" --update-env 2>/dev/null || pm2 restart "$PM2_BACKEND_NAME" 2>/dev/null || true
    fi

    # Jika ecosystem.config.js berubah (migrasi cron-service.js → tsx runner),
    # harus delete + start ulang agar PM2 pakai script/args baru.
    if [ "${ECOSYSTEM_CHANGED:-false}" = true ]; then
        print_info "Ecosystem config changed — migrating salfanet-cron ke tsx runner..."
        pm2 delete "$PM2_CRON_NAME" 2>/dev/null || true
        pm2 start "$APP_DIR/ecosystem.config.js" --only "$PM2_CRON_NAME" 2>&1 | tail -3
        print_success "salfanet-cron migrated to tsx runner"
    else
        pm2 restart "$PM2_CRON_NAME" --update-env 2>/dev/null || true
    fi

    # ── Baileys WhatsApp Service ───────────────────────────────────────────
    mkdir -p /var/data/salfanet/baileys_auth
    # Folder milik root tidak bisa ditulis layanan yang berjalan sebagai user aplikasi.
    chown -R "$(stat -c '%U:%G' "$APP_DIR")" /var/data/salfanet/baileys_auth 2>/dev/null || true
    CURRENT_WA_PROC=$(pm2 describe "$PM2_WA_NAME" 2>/dev/null | grep -i "status" | head -1 || true)
    if [ -z "$CURRENT_WA_PROC" ]; then
        print_info "Starting $PM2_WA_NAME (Baileys WhatsApp service)..."
        # ecosystem.config.js is generated at APP_DIR root by install-pm2.sh / create_pm2_config
        if [ -f "$APP_DIR/ecosystem.config.js" ]; then
            pm2 start "$APP_DIR/ecosystem.config.js" --only "$PM2_WA_NAME" 2>&1 | tail -3 || true
        elif [ -f "$APP_DIR/backend/wa-service.js" ]; then
            # Direct fallback if ecosystem config is missing
            WA_AUTH_DIR=/var/data/salfanet/baileys_auth \
            WA_SERVICE_PORT=4000 \
            pm2 start "$APP_DIR/backend/wa-service.js" --name "$PM2_WA_NAME" --max-memory-restart 200M 2>&1 | tail -3 || true
        fi
    else
        # --update-env memakai env shell ini: pastikan proses lama (tanpa WA_AUTH_DIR) pindah ke folder sesi tetap
        WA_AUTH_DIR=/var/data/salfanet/baileys_auth pm2 restart "$PM2_WA_NAME" --update-env 2>/dev/null || true
    fi
    print_success "salfanet-wa (Baileys) started/restarted"

    pm2 save

    # ─── Security: pastikan fail2ban + UFW + cleanup cron terpasang ──────
    if [ -f "$APP_DIR/frontend/vps-install/install-security.sh" ]; then
        source "$APP_DIR/frontend/vps-install/install-security.sh"
        # Hanya setup cleanup cron dan fail2ban (UFW sudah dikonfigurasi saat install)
        setup_cleanup_cron 2>/dev/null || true
        # Idempotent — re-check tiap update kalau GenieACS baru dipasang/dipindah
        # setelah install awal, atau NBI kebuka lagi karena config berubah.
        secure_genieacs_nbi 2>/dev/null || true
        # Pastikan fail2ban running jika sudah terinstall
        if command -v fail2ban-client &>/dev/null; then
            systemctl is-active --quiet fail2ban || systemctl restart fail2ban 2>/dev/null || true
            print_success "fail2ban status: $(systemctl is-active fail2ban 2>/dev/null)"
        fi
    fi

    # ─── VPN post-update (sama seperti mode release) ──────────────────────
    # VPN Client (CHR forwarding)
    if [ -f "/usr/local/bin/vpn-connect" ]; then
        REINSTALL_VPN=true bash "$APP_DIR/frontend/vps-install/install-vpn-client.sh" 2>/dev/null \
            && print_success "VPN client (CHR mode) helper diperbarui" || true
    fi
    # WireGuard Server
    if [ -f "/etc/wireguard/wg-server-info.json" ] && [ -f "$APP_DIR/frontend/vps-install/install-wg-server.sh" ]; then
        WG_IFACE=$(grep -o '"interface": *"[^"]*"' /etc/wireguard/wg-server-info.json 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "wg0")
        WG_PORT=$(grep -o '"listenPort": *[0-9]*' /etc/wireguard/wg-server-info.json 2>/dev/null | grep -o '[0-9]*$' || echo "51820")
        WG_SUBNET=$(grep -o '"subnet": *"[^"]*"' /etc/wireguard/wg-server-info.json 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "10.200.0.0/24")
        WG_IFACE="$WG_IFACE" WG_PORT="$WG_PORT" WG_SUBNET="$WG_SUBNET" \
            bash "$APP_DIR/frontend/vps-install/install-wg-server.sh" 2>/dev/null \
            && print_success "WireGuard server diperbarui" || true
    fi
    # L2TP/IPsec Server
    if [ -f "/etc/salfanet/l2tp/l2tp-server-info.json" ] && [ -f "$APP_DIR/frontend/vps-install/install-l2tp-server.sh" ]; then
        L2TP_PSK=$(grep -o '"ipsecPsk": *"[^"]*"' /etc/salfanet/l2tp/l2tp-server-info.json 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "")
        L2TP_SUBNET=$(grep -o '"subnet": *"[^"]*"' /etc/salfanet/l2tp/l2tp-server-info.json 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "10.201.0.0/24")
        L2TP_PSK="$L2TP_PSK" L2TP_SUBNET="$L2TP_SUBNET" \
            bash "$APP_DIR/frontend/vps-install/install-l2tp-server.sh" 2>/dev/null \
            && print_success "L2TP/IPsec server diperbarui" || true
    fi

    NEW_VERSION=$(node -p "require('$APP_DIR/frontend/package.json').version" 2>/dev/null || node -p "require('$APP_DIR/package.json').version" 2>/dev/null || echo "unknown")
    echo ""
    print_success "Update complete! ${CURRENT_VERSION} → ${NEW_VERSION}"
    # Source backups are not kept; remove any left by earlier updates, plus build caches.
    if [ "$SKIP_BACKUP" = true ] && [ -d "$BACKUP_BASE" ]; then
        rm -rf "$BACKUP_BASE"
        print_info "Backup source lama dihapus ($BACKUP_BASE)"
    fi
    rm -rf "$APP_DIR/backend/.next/cache" "$APP_DIR/frontend/.next/cache" 2>/dev/null || true
    exit 0
fi

# ──────────────────────────────────────────────────────────────────────────
# MODE B: Update via GitHub Release webupload ZIP
# ──────────────────────────────────────────────────────────────────────────
print_step "Fetching release information"

if [ -z "$TARGET_VERSION" ]; then
    # Get latest release tag from GitHub API
    LATEST=$(curl -sSf "https://api.github.com/repos/${GITHUB_REPO}/releases/latest" \
        | grep '"tag_name"' | head -1 | sed 's/.*"tag_name": *"\([^"]*\)".*/\1/')
    if [ -z "$LATEST" ]; then
        print_error "Could not fetch latest release from GitHub. Check internet connectivity."
        exit 1
    fi
    TARGET_VERSION="$LATEST"
fi

print_info "Target version : $TARGET_VERSION"

# Check if already on target version
if [ "$CURRENT_VERSION" = "$TARGET_VERSION" ] || [ "v$CURRENT_VERSION" = "$TARGET_VERSION" ]; then
    echo ""
    print_success "Already on version $TARGET_VERSION — nothing to update."
    echo "Use --version to force a specific version or --branch to update from git."
    exit 0
fi

# ─── Download webupload ZIP ────────────────────────────────────────────────
DOWNLOAD_URL="https://github.com/${GITHUB_REPO}/releases/download/${TARGET_VERSION}/webupload-${ARCH}.zip"
WORK_DIR=$(mktemp -d)
ZIP_PATH="$WORK_DIR/webupload.zip"

print_step "Downloading webupload-${ARCH}.zip (${TARGET_VERSION})"
print_info "URL: $DOWNLOAD_URL"

if ! curl -sSfL --progress-bar -o "$ZIP_PATH" "$DOWNLOAD_URL"; then
    print_error "Download failed. Check the version tag and network."
    rm -rf "$WORK_DIR"
    exit 1
fi

print_success "Downloaded $(du -sh "$ZIP_PATH" | cut -f1)"

# ─── Backup current app ────────────────────────────────────────────────────
if [ "$SKIP_BACKUP" = false ]; then
    print_step "Backing up current installation"
    BACKUP_DIR="$BACKUP_BASE/$(date +%Y%m%d-%H%M%S)-${CURRENT_VERSION}"
    mkdir -p "$BACKUP_DIR"

    # Only backup app code (skip uploads/ and node_modules/ — too large)
    rsync -a --exclude='node_modules' --exclude='uploads' \
        "$APP_DIR/" "$BACKUP_DIR/app/" 2>/dev/null || \
        cp -r "$APP_DIR" "$BACKUP_DIR/app"

    print_success "Backup saved to $BACKUP_DIR"
fi

# ─── Extract & stage ───────────────────────────────────────────────────────
print_step "Extracting new build"
EXTRACT_DIR="$WORK_DIR/extracted"
mkdir -p "$EXTRACT_DIR"
unzip -q "$ZIP_PATH" -d "$EXTRACT_DIR"

# The zip contains webupload-staging/ as root dir
STAGED_DIR=$(find "$EXTRACT_DIR" -maxdepth 1 -type d | grep -v "^$EXTRACT_DIR$" | head -1)
if [ -z "$STAGED_DIR" ]; then
    print_error "Unexpected zip structure."
    rm -rf "$WORK_DIR"
    exit 1
fi

# ─── Ensure required system packages ─────────────────────────────────────
print_step "Checking system dependencies"
MISSING_PKGS=""
# sshpass/xl2tpd: VPN client tooling. expect/snmp: required by the OLT
# monitoring feature (backend spawns `telnet`-via-expect and `snmpget`/
# `snmpwalk` as CLI subprocesses) — installs that predate this feature,
# or that never went through install-system.sh's full package list,
# would otherwise have Telnet connection tests succeed while every SNMP
# test silently fails with "command not found".
for pkg in sshpass xl2tpd expect snmp; do
    if ! dpkg -s "$pkg" &>/dev/null; then
        MISSING_PKGS="$MISSING_PKGS $pkg"
    fi
done
# Jika WireGuard server sudah terinstall, pastikan paket wg tersedia
if [ -f "/etc/wireguard/wg-server-info.json" ]; then
    for pkg in wireguard wireguard-tools; do
        if ! dpkg -s "$pkg" &>/dev/null; then
            MISSING_PKGS="$MISSING_PKGS $pkg"
        fi
    done
fi
# Jika L2TP server sudah terinstall, pastikan strongswan+xl2tpd tersedia
if [ -f "/etc/salfanet/l2tp/l2tp-server-info.json" ]; then
    for pkg in strongswan xl2tpd; do
        if ! dpkg -s "$pkg" &>/dev/null; then
            MISSING_PKGS="$MISSING_PKGS $pkg"
        fi
    done
fi
if [ -n "$MISSING_PKGS" ]; then
    print_info "Installing missing packages:$MISSING_PKGS"
    apt-get install -y $MISSING_PKGS || print_info "Warning: some packages could not be installed"
else
    print_success "System packages OK (sshpass, xl2tpd, expect, snmp, wg tools if applicable)"
fi

# ─── Stop services ────────────────────────────────────────────────────────
print_step "Stopping PM2 processes"
pm2 stop "$PM2_FRONTEND_NAME" 2>/dev/null || true
pm2 stop "$PM2_BACKEND_NAME" 2>/dev/null || true
pm2 stop "$PM2_CRON_NAME" 2>/dev/null || true
pm2 stop "salfanet-radius" 2>/dev/null || true
print_success "Services stopped"

# ─── Deploy new build ─────────────────────────────────────────────────────
print_step "Deploying new build"

# Preserve .env from current installation
ENV_FILE=""
if [ -f "$APP_DIR/.env" ]; then
    ENV_FILE=$(mktemp)
    cp "$APP_DIR/.env" "$ENV_FILE"
fi

# Migrate uploads to persistent directory before replacing files
UPLOAD_DIR="${UPLOAD_DIR:-/var/data/salfanet/uploads}"
mkdir -p "$UPLOAD_DIR"
if [ -d "$APP_DIR/public/uploads" ] && [ "$(ls -A "$APP_DIR/public/uploads" 2>/dev/null)" ]; then
    for subdir in "$APP_DIR/public/uploads"/*/; do
        [ -d "$subdir" ] || continue
        dirname=$(basename "$subdir")
        if [ "$(ls -A "$subdir" 2>/dev/null)" ]; then
            mkdir -p "$UPLOAD_DIR/$dirname"
            cp -rn "$subdir"* "$UPLOAD_DIR/$dirname/" 2>/dev/null || true
        fi
    done
    print_success "Uploads migrated to $UPLOAD_DIR"
fi

# Replace app files (keep a few runtime dirs)
preserve_wa_session
rsync -a --delete \
    --exclude='.env' \
    "$STAGED_DIR/" "$APP_DIR/"

# Restore .env
if [ -n "$ENV_FILE" ] && [ -f "$ENV_FILE" ]; then
    cp "$ENV_FILE" "$APP_DIR/.env"
    rm -f "$ENV_FILE"
    print_success ".env restored"
fi

# Ensure UPLOAD_DIR in .env
if [ -f "$APP_DIR/.env" ] && ! grep -q '^UPLOAD_DIR=' "$APP_DIR/.env"; then
    echo "" >> "$APP_DIR/.env"
    echo "# Persistent upload directory (survives rebuilds)" >> "$APP_DIR/.env"
    echo "UPLOAD_DIR=$UPLOAD_DIR" >> "$APP_DIR/.env"
    print_success "UPLOAD_DIR added to .env"
fi

# ─── Run DB migrations ────────────────────────────────────────────────────
print_step "Running database migrations (prisma db push)"
cd "$APP_DIR/backend"

if [ -f "$APP_DIR/.env" ]; then
    export $(grep -v '^#' "$APP_DIR/.env" | grep 'DATABASE_URL' | xargs) 2>/dev/null || true
fi

npx prisma@6 generate 2>/dev/null || true
backup_genieacs_data
PRISMA_BIN="$APP_DIR/backend/node_modules/.bin/prisma"
if [ ! -x "$PRISMA_BIN" ]; then
    PRISMA_BIN="$APP_DIR/node_modules/.bin/prisma"
fi
if [ -x "$PRISMA_BIN" ]; then
    "$PRISMA_BIN" db push --accept-data-loss 2>/dev/null || \
        "$PRISMA_BIN" db push || \
        print_info "DB push skipped (check manually)"
else
    npx prisma@6 db push --accept-data-loss 2>/dev/null || \
        npx prisma@6 db push || \
        print_info "DB push skipped (check manually)"
fi
restore_genieacs_data
apply_sql_migrations || true

print_step "Applying seed data (new templates & config)"
(cd "$APP_DIR/backend" && npm run db:seed 2>/dev/null) || print_info "Seed skipped (check manually)"

# Ensure VAPID keys for web push notifications
ensure_vapid_keys

# ─── Update VPN Client (SSTP/L2TP ke CHR) jika sudah terinstall ──────────
# Flow lama: VPS sebagai client → konek ke MikroTik CHR → FreeRADIUS
# Tetap dipertahankan untuk deployment VPS lokal lewat CHR
VPN_CLIENT_CONF="/etc/vpn/vpn.conf"
if [ -f "$VPN_CLIENT_CONF" ] || systemctl is-active --quiet vpn-tunnel 2>/dev/null || [ -f "/usr/local/bin/vpn-connect" ]; then
    print_step "Update VPN Client (CHR forwarding — SSTP/L2TP client)"
    if [ -f "$APP_DIR/frontend/vps-install/install-vpn-client.sh" ]; then
        # Re-install hanya update helper scripts + service file, tidak reset konfigurasi
        REINSTALL_VPN=true bash "$APP_DIR/frontend/vps-install/install-vpn-client.sh" 2>/dev/null \
            && print_success "VPN client (CHR mode) helper diperbarui" \
            || print_info "VPN client update skipped (tidak kritis)"
    fi
fi

# ─── Update WireGuard Server jika sudah terinstall ───────────────────────
# Flow baru: VPS sebagai WireGuard server, NAS konek langsung
WG_INFO="/etc/wireguard/wg-server-info.json"
if [ -f "$WG_INFO" ]; then
    print_step "Update WireGuard VPN Server"
    WG_IFACE=$(grep -o '"interface": *"[^"]*"' "$WG_INFO" 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "wg0")
    WG_SUBNET=$(grep -o '"subnet": *"[^"]*"' "$WG_INFO" 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "10.200.0.0/24")
    WG_PORT=$(grep -o '"listenPort": *[0-9]*' "$WG_INFO" 2>/dev/null | grep -o '[0-9]*$' || echo "51820")

    if [ -f "$APP_DIR/frontend/vps-install/install-wg-server.sh" ]; then
        print_info "Re-running WireGuard server installer (idempotent, peers tidak terputus)"
        # jalankan dengan subnet/port yang sama dari info file yang ada
        WG_IFACE="$WG_IFACE" WG_PORT="$WG_PORT" WG_SUBNET="$WG_SUBNET" \
            bash "$APP_DIR/frontend/vps-install/install-wg-server.sh" \
            && print_success "WireGuard server diperbarui (wg-server-info.json + wg syncconf)" \
            || print_info "WireGuard update gagal — cek: systemctl status wg-quick@${WG_IFACE}"
    else
        # Jika tidak ada script (versi lama), pastikan service jalan saja
        systemctl is-active --quiet "wg-quick@${WG_IFACE}" \
            && print_success "WireGuard service masih aktif" \
            || { systemctl start "wg-quick@${WG_IFACE}" 2>/dev/null && print_success "WireGuard service direstart"; }
    fi
fi

# ─── Update L2TP/IPsec Server jika sudah terinstall ──────────────────────
# Fallback untuk RouterOS 6 yang tidak support WireGuard
L2TP_INFO="/etc/salfanet/l2tp/l2tp-server-info.json"
if [ -f "$L2TP_INFO" ]; then
    print_step "Update L2TP/IPsec VPN Server"
    if [ -f "$APP_DIR/frontend/vps-install/install-l2tp-server.sh" ]; then
        # Preserve PSK agar NAS tidak perlu rekonfigurasi
        L2TP_PSK=$(grep -o '"ipsecPsk": *"[^"]*"' "$L2TP_INFO" 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "")
        L2TP_SUBNET=$(grep -o '"subnet": *"[^"]*"' "$L2TP_INFO" 2>/dev/null | sed 's/.*: *"//;s/"//' || echo "10.201.0.0/24")

        print_info "Re-running L2TP server installer (PSK dipertahankan)"
        L2TP_PSK="$L2TP_PSK" L2TP_SUBNET="$L2TP_SUBNET" \
            bash "$APP_DIR/frontend/vps-install/install-l2tp-server.sh" \
            && print_success "L2TP/IPsec server diperbarui" \
            || print_info "L2TP update gagal — cek: systemctl status xl2tpd"
    else
        # Pastikan service jalan
        systemctl is-active --quiet xl2tpd \
            && print_success "xl2tpd service masih aktif" \
            || { systemctl start xl2tpd 2>/dev/null && print_success "xl2tpd direstart"; }
    fi
fi

# ─── Restart services ─────────────────────────────────────────────────────
print_step "Starting PM2 processes"
# Delete legacy single-app process if present
pm2 delete "salfanet-radius" 2>/dev/null || true
if [ -f "$APP_DIR/ecosystem.config.js" ]; then
    pm2 start "$APP_DIR/ecosystem.config.js" --only "$PM2_FRONTEND_NAME" 2>/dev/null || \
        pm2 restart "$PM2_FRONTEND_NAME" 2>/dev/null || true
    pm2 start "$APP_DIR/ecosystem.config.js" --only "$PM2_BACKEND_NAME" 2>/dev/null || \
        pm2 restart "$PM2_BACKEND_NAME" 2>/dev/null || true
    pm2 start "$APP_DIR/ecosystem.config.js" --only "$PM2_CRON_NAME" 2>/dev/null || \
        pm2 restart "$PM2_CRON_NAME" 2>/dev/null || true
else
    pm2 start "$PM2_FRONTEND_NAME" 2>/dev/null || true
    pm2 start "$PM2_BACKEND_NAME" 2>/dev/null || true
    pm2 start "$PM2_CRON_NAME" 2>/dev/null || true
fi
pm2 save

# ─── Cleanup ──────────────────────────────────────────────────────────────
rm -rf "$WORK_DIR"

# ─── Done ─────────────────────────────────────────────────────────────────
NEW_VERSION=$(cat "$APP_DIR/VERSION" 2>/dev/null || echo "$TARGET_VERSION")
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║        Update berhasil!                          ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════╝${NC}"
echo ""
print_success "${CURRENT_VERSION}  →  ${NEW_VERSION}"
echo ""
print_info "Cek status   : pm2 status"
print_info "Cek log      : pm2 logs ${PM2_FRONTEND_NAME} / ${PM2_BACKEND_NAME}"
# Source backups are not kept; remove any left by earlier updates.
if [ "$SKIP_BACKUP" = true ] && [ -d "$BACKUP_BASE" ]; then
    rm -rf "$BACKUP_BASE"
    print_info "Backup source lama dihapus ($BACKUP_BASE)"
fi
# Tampilkan status VPN
[ -f "/usr/local/bin/vpn-connect" ]               && print_info "VPN Client (CHR) : vpn-connect status"
[ -f "/etc/wireguard/wg-server-info.json" ]        && print_info "WireGuard Server : wg show wg0"
[ -f "/etc/salfanet/l2tp/l2tp-server-info.json" ]  && print_info "L2TP/IPsec Server: systemctl status xl2tpd"
echo ""
