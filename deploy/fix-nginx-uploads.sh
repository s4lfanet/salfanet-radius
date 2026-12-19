#!/bin/bash
# Adds the /uploads/ location to an installed nginx site, and keeps the backups of that site where nginx does not read.
#
# Uploaded files (payment proofs, KTP and installation photos, ticket
# photos, registration documents) are written to the persistent upload dir
# (/var/data/salfanet/uploads unless UPLOAD_DIR says otherwise) and linked as
# /uploads/... . The installer's nginx site had no /uploads/ location, so
# those links went to the frontend and answered 404 on every install made
# with it. Older installs were set up by hand and already have the block.
#
# Only images are served; script and page files are refused. The site file
# is generated at install time and not tracked by git, so updates never
# changed it. Safe to run again: it does nothing when the block is there,
# and puts the old file back if nginx rejects the new one.
#
# Backups. An earlier version left `<site>.bak-uploads` next to the site. When the site lives in a folder nginx
# includes (sites-enabled/*, conf.d/*), that copy is loaded as a SECOND server with the same name: harmless while it is
# identical, but it breaks `nginx -t` (and so every reload and restart) as soon as anything it refers to disappears.
# Now: (1) backups go to $NGINX_BACKUP_DIR (default /var/backups/salfanet-nginx), outside every nginx folder, and
# only the newest 5 are kept; (2) the leftovers of earlier versions and of the cutover script of the separate Rust repo (.bak-4c-*)
# (`<site>.bak-uploads`, `<site>.bak-4c-*`, `<site>.bak-4a`) are moved there too, and put back if nginx then rejects
# the configuration. Other files named `<site>.bak-*` are never touched. Run by Update Sekarang on every update
# (backend/src/app/api/admin/system/changelog/route.ts) and by hand: `bash deploy/fix-nginx-uploads.sh`.
#
# Settings (environment; the defaults are for a real server):
#   NGINX_SITE        /etc/nginx/sites-available/salfanet
#   NGINX_BACKUP_DIR  /var/backups/salfanet-nginx
#   NGINX_CMD         nginx   (tests: a stand-in)   When set, reload uses `$NGINX_CMD -s reload`, not systemctl.

CONF="${NGINX_SITE:-/etc/nginx/sites-available/salfanet}"
APP_DIR="${APP_DIR:-/var/www/salfanet-radius}"
BACKUP_DIR="${NGINX_BACKUP_DIR:-/var/backups/salfanet-nginx}"
NGX="${NGINX_CMD:-nginx}"

[ -f "$CONF" ] || exit 0
command -v "${NGX%% *}" >/dev/null 2>&1 || exit 0

reload_nginx() {
    if [ -z "${NGINX_CMD:-}" ] && command -v systemctl >/dev/null 2>&1 && systemctl reload nginx 2>/dev/null; then
        return 0
    fi
    $NGX -s reload
}

make_backup_dir() {
    mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR"
}

# (2) Leftover backups next to the site: only the names this project has ever produced.
move_stray_backups() {
    local f dest moved="" n=0
    for f in "$CONF".bak-uploads "$CONF".bak-4c-* "$CONF".bak-4a; do
        [ -f "$f" ] || continue
        make_backup_dir || { echo "[nginx] cannot create $BACKUP_DIR; leftover backups not moved"; return 0; }
        dest="$BACKUP_DIR/$(basename "$f")"
        [ -e "$dest" ] && dest="$dest.$(date +%s).$n"
        if mv "$f" "$dest"; then moved="$moved$f|$dest\n"; n=$((n + 1)); fi
    done
    [ "$n" -gt 0 ] || return 0
    if $NGX -t >/dev/null 2>&1; then
        echo "[nginx] moved $n leftover backup(s) of the site out of the nginx folder to $BACKUP_DIR"
    else
        # nginx does not accept the configuration without them: put everything back exactly as it was.
        printf '%b' "$moved" | while IFS='|' read -r from to; do [ -n "$from" ] && mv "$to" "$from"; done
        echo "[nginx] nginx -t fails after moving leftover backups; they were put back (nothing changed)"
    fi
    return 0
}

move_stray_backups

if grep -q 'location /uploads/' "$CONF"; then
    echo "[nginx] /uploads/ already served"
    exit 0
fi

UPLOAD_DIR=$(grep -E '^UPLOAD_DIR=' "$APP_DIR/backend/.env" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"'"'")
UPLOAD_DIR="${UPLOAD_DIR:-/var/data/salfanet/uploads}"
mkdir -p "$UPLOAD_DIR"

make_backup_dir || { echo "[nginx] cannot create $BACKUP_DIR; /uploads/ not added"; exit 1; }
BACKUP="$BACKUP_DIR/salfanet.uploads.$(date +%Y%m%d-%H%M%S)"
cp -p "$CONF" "$BACKUP"
# Keep the newest 5 backups of this script only.
ls -1t "$BACKUP_DIR"/salfanet.uploads.* 2>/dev/null | tail -n +6 | while read -r old; do rm -f "$old"; done

# One block in front of each server's catch-all "location / {".
awk -v dir="${UPLOAD_DIR%/}/" '
  /^[[:space:]]*location \/ \{/ {
    match($0, /^[[:space:]]*/); pad = substr($0, 1, RLENGTH)
    print pad "# Uploaded files: images only, straight from the upload dir"
    print pad "location /uploads/ {"
    print pad "    alias " dir ";"
    print pad "    access_log off;"
    print pad "    try_files $uri =404;"
    print pad "    location ~* \\.(php|js|mjs|html|htm|xhtml|svg|exe|sh|css)$ { deny all; }"
    print pad "    expires 30d;"
    print pad "    add_header X-Content-Type-Options \"nosniff\" always;"
    print pad "}"
    print ""
  }
  { print }
' "$BACKUP" > "$CONF"

if $NGX -t >/dev/null 2>&1; then
    reload_nginx
    echo "[nginx] /uploads/ now served from $UPLOAD_DIR"
else
    cp -p "$BACKUP" "$CONF"
    echo "[nginx] new site config rejected by nginx -t; old one restored"
    exit 1
fi
