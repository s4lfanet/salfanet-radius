#!/bin/bash
# Test of deploy/fix-nginx-uploads.sh with a stand-in `nginx` (no real Nginx needed):
#   bash backend/tests/nginx/fix-nginx-uploads.test.sh
# The stand-in imitates the hazard that motivated the fix: when a leftover copy of the site that this project made
# sits beside the site (`<site>.bak-uploads`, `.bak-4c-*`, `.bak-4a`), `nginx -t` fails, as it does on a server whose
# site folder is included by nginx and where the copy refers to a file that is gone.
# The real-Nginx proof is done on the dev VM (docs/rust-migration/29).
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
SCRIPT="$HERE/../../../deploy/fix-nginx-uploads.sh"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
PASS=0; FAIL=0
ok()  { PASS=$((PASS+1)); echo "ok   $*"; }
bad() { FAIL=$((FAIL+1)); echo "FAIL $*"; }
check() { local l=$1; shift; if "$@"; then ok "$l"; else bad "$l"; fi; }
sha() { sha256sum "$1" | cut -d' ' -f1; }

mkdir -p "$T/bin" "$T/app/backend"
cat > "$T/bin/nginx" <<'EOF'
#!/bin/bash
echo "nginx $*" >> "$FAKE_LOG"
case "$1" in
  -t)
    [ "${FAKE_FAIL_ALWAYS:-0}" = 1 ] && exit 1
    if [ "${FAKE_STRAY_BREAKS:-0}" = 1 ]; then
      for f in "$NGINX_SITE".bak-uploads "$NGINX_SITE".bak-4c-* "$NGINX_SITE".bak-4a; do [ -f "$f" ] && exit 1; done
    fi
    if [ "${FAKE_REJECT_UPLOADS:-0}" = 1 ] && grep -q 'location /uploads/' "$NGINX_SITE"; then exit 1; fi
    exit 0 ;;
  -s) exit 0 ;;
esac
EOF
chmod +x "$T/bin/nginx"

SITE="$T/etc/sites-available/salfanet"
BK="$T/backups"
export FAKE_LOG="$T/calls.log" NGINX_SITE="$SITE" NGINX_BACKUP_DIR="$BK" NGINX_CMD="$T/bin/nginx" APP_DIR="$T/app"
export PATH="$T/bin:$PATH"
fresh_site() {
  mkdir -p "$T/etc/sites-available"; rm -f "$T"/etc/sites-available/salfanet*; rm -rf "$BK"
  cat > "$SITE" <<'EOF'
server {
    listen 8080;
    location /api/ { proxy_pass http://127.0.0.1:3001; }
    location / {
        proxy_pass http://127.0.0.1:3000;
    }
}
EOF
  : > "$FAKE_LOG"; unset FAKE_FAIL_ALWAYS FAKE_STRAY_BREAKS FAKE_REJECT_UPLOADS
}
run() { bash "$SCRIPT" 2>&1; }
beside() { ls "$T"/etc/sites-available | grep -c 'bak-'; }

echo "== A. site without /uploads/: block added, backup outside the nginx folder"
fresh_site; ORIG=$(sha "$SITE")
out=$(run); rc=$?
check "A. exit 0" test "$rc" = 0
check "A. location /uploads/ added" grep -q 'location /uploads/' "$SITE"
check "A. the new config was tested and reloaded" bash -c "grep -q 'nginx -t' '$FAKE_LOG' && grep -q 'nginx -s reload' '$FAKE_LOG'"
check "A. one backup in the backup folder, equal to the original" bash -c "test \$(ls $BK | wc -l) = 1 && test '$ORIG' = \$(sha256sum $BK/salfanet.uploads.* | cut -d' ' -f1)"
check "A. nothing named bak-* left beside the site" test "$(beside)" = 0

echo "== B. run again: nothing changes"
H=$(sha "$SITE"); : > "$FAKE_LOG"
out=$(run); rc=$?
check "B. exit 0, says already served" bash -c "test $rc = 0 && echo '$out' | grep -q 'already served'"
check "B. site unchanged, no new backup, no reload" bash -c "test '$H' = \$(sha256sum $SITE | cut -d' ' -f1) && test \$(ls $BK | wc -l) = 1 && ! grep -q 'reload' '$FAKE_LOG'"

echo "== C. leftovers of earlier versions are moved out; unrelated files are not touched"
fresh_site; run >/dev/null; : > "$FAKE_LOG"
for s in bak-uploads bak-4c-20261219-101010 bak-4c-rollback-20261219-101011 bak-4a bak-old; do echo "copy $s" > "$SITE.$s"; done
export FAKE_STRAY_BREAKS=1
check "C. precondition: the stand-in fails nginx -t with the leftovers present" bash -c "! $T/bin/nginx -t"
out=$(run); rc=$?
check "C. exit 0" test "$rc" = 0
check "C. the four of this project are gone from beside the site" bash -c "! ls $T/etc/sites-available | grep -qE 'bak-(uploads|4c-|4a)'"
check "C. the unrelated file bak-old is untouched" test -f "$SITE.bak-old"
check "C. all four are in the backup folder with their content" bash -c "test -f $BK/salfanet.bak-uploads && test -f $BK/salfanet.bak-4c-20261219-101010 && test -f $BK/salfanet.bak-4c-rollback-20261219-101011 && test -f $BK/salfanet.bak-4a && grep -q 'copy bak-4a' $BK/salfanet.bak-4a"
check "C. nginx -t passes now" bash -c "$T/bin/nginx -t"
check "C. it says what it did" bash -c "echo '$out' | grep -q 'moved 4 leftover'"

echo "== D. nginx still rejects after the move: everything is put back"
fresh_site; run >/dev/null
for s in bak-uploads bak-4c-1; do echo "copy $s" > "$SITE.$s"; done
export FAKE_FAIL_ALWAYS=1
out=$(run); rc=$?
check "D. exit 0 (not fatal)" test "$rc" = 0
check "D. both files are back beside the site with their content" bash -c "grep -q 'copy bak-uploads' $SITE.bak-uploads && grep -q 'copy bak-4c-1' $SITE.bak-4c-1"
check "D. the message says nothing changed" bash -c "echo '$out' | grep -q 'put back'"
unset FAKE_FAIL_ALWAYS

echo "== E. nginx rejects the new /uploads/ block: the old site is restored, exit 1"
fresh_site; ORIG=$(sha "$SITE"); export FAKE_REJECT_UPLOADS=1
out=$(run); rc=$?
check "E. exit 1" test "$rc" = 1
check "E. the site is byte-equal to the original" test "$(sha "$SITE")" = "$ORIG"
check "E. the backup is in the backup folder, none beside the site" bash -c "test \$(ls $BK | wc -l) = 1 && test $(beside) = 0"
unset FAKE_REJECT_UPLOADS

echo "== F. only the newest 5 backups are kept"
fresh_site; mkdir -p "$BK"
for i in 1 2 3 4 5 6 7; do touch -d "2026-12-0$i" "$BK/salfanet.uploads.2026120$i-000000"; done
run >/dev/null
check "F. 5 left (4 old and the new one) and the oldest are the ones removed" bash -c "test \$(ls $BK | wc -l) = 5 && ! ls $BK | grep -q '20261201\|20261202\|20261203'"

echo "== G. nothing to do without a site or without nginx"
rm -f "$SITE"; : > "$FAKE_LOG"
run >/dev/null; rc=$?
check "G. no site: exit 0, nginx not called" bash -c "test $rc = 0 && test ! -s '$FAKE_LOG'"
fresh_site
out=$(NGINX_CMD=/nonexistent/nginx bash "$SCRIPT" 2>&1); rc=$?
check "G. no nginx: exit 0, site unchanged" bash -c "test $rc = 0 && ! grep -q uploads $SITE"

echo "== H. the backup folder is private"
fresh_site; run >/dev/null
if [ "$(uname)" = Linux ]; then check "H. mode 700" test "$(stat -c %a "$BK")" = 700; else echo "skip H (not Linux)"; fi

echo "passed: $PASS  failed: $FAIL"
[ "$FAIL" -eq 0 ]
