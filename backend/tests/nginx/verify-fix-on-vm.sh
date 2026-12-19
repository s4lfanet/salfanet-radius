#!/bin/bash
# Verifies deploy/fix-nginx-uploads.sh (branch feature/rust-fix-nginx-backup) with a REAL Nginx and through the REAL
# update script of the web updater. Run as root on the dev VM (never on production):
#
#   cd /opt/rust-staging/src && git fetch -q origin feature/rust-fix-nginx-backup \
#     && git show FETCH_HEAD:backend/tests/nginx/verify-fix-on-vm.sh > /var/tmp/verify-fix.sh \
#     && bash /var/tmp/verify-fix.sh 2>&1 | tee /var/tmp/verify-fix.out
#
# What it touches: only /var/tmp/salfanet-fixtest, its own Nginx instance (127.0.0.1:8095, its own prefix and pid file),
# its own PM2 daemon (PM2_HOME inside that folder; dummy apps on 127.0.0.1:3910/3911). It only READS the application's
# PM2 counters, /etc/nginx and the application's Nginx pid. It never reloads the application's Nginx, never touches
# Redis, FreeRADIUS, the application database or /var/www/salfanet-radius (a `node` stand-in skips the updater's prisma
# calls that point there). It refuses to start if /root/salfanet-backups exists (the updater's cleanup step removes it).
# Result: "passed: N  failed: M" at the end; exit code 0 only when nothing failed.
set -u
BR=feature/rust-fix-nginx-backup
SRC=/opt/rust-staging/src
ROOT=/var/tmp/salfanet-fixtest
PORT=8095
NGXBIN=$(command -v nginx || true)
NODEBIN=$(command -v node || true)
PM2BIN=$(command -v pm2 || true)
PASS=0; FAIL=0
ok()    { PASS=$((PASS+1)); echo "ok   $*"; }
bad()   { FAIL=$((FAIL+1)); echo "FAIL $*"; }
check() { local l=$1; shift; if "$@"; then ok "$l"; else bad "$l"; fi; }
say()   { echo "$*"; }
sha()   { sha256sum "$1" | cut -d' ' -f1; }
die()   { echo "STOP: $*"; exit 2; }

[ "$(id -u)" = 0 ] || die "run as root"
[ -n "$NGXBIN" ] && [ -n "$NODEBIN" ] && [ -n "$PM2BIN" ] || die "nginx, node and pm2 must be installed"
[ -d "$SRC/.git" ] || die "$SRC is not a git checkout"
[ ! -e /root/salfanet-backups ] || die "/root/salfanet-backups exists; the updater's cleanup step would remove it. Move it first."
ss -ltn 2>/dev/null | grep -qE ":($PORT|3910|3911) " && die "port $PORT, 3910 or 3911 is already in use"

real_pm2()  { PM2_HOME=/root/.pm2 "$PM2BIN" jlist 2>/dev/null | "$NODEBIN" -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).map(p=>p.name+":"+p.pm2_env.restart_time).join(" ")))'; }
etc_sum()   { find /etc/nginx -type f -exec sha256sum {} + 2>/dev/null | sort | sha256sum | cut -d' ' -f1; }
REAL_PM2=$(real_pm2); REAL_ETC=$(etc_sum); REAL_PID=$(cat /run/nginx.pid 2>/dev/null)
say "application PM2 before: $REAL_PM2 | application nginx pid: $REAL_PID | swap used: $(free -m | awk 'NR==3{print $3" MB"}')"

# ── fetch the code under test (nothing is checked out in $SRC) ───────────────────────────────────────────────
git -C "$SRC" fetch -q origin "+refs/heads/$BR:refs/remotes/origin/$BR" "+refs/heads/master:refs/remotes/origin/master" || die "git fetch failed"
NEW_SHA=$(git -C "$SRC" rev-parse "origin/$BR"); OLD_SHA=$(git -C "$SRC" rev-parse origin/master)
say "under test: $BR @ ${NEW_SHA:0:8}  (old behaviour = master @ ${OLD_SHA:0:8})"
cleanup_old() {
  [ -f "$ROOT/nginx/logs/nginx.pid" ] && kill -QUIT "$(cat "$ROOT/nginx/logs/nginx.pid")" 2>/dev/null
  PM2_HOME="$ROOT/pm2home" "$PM2BIN" kill >/dev/null 2>&1
  sleep 1
}
[ -d "$ROOT" ] && { cleanup_old; rm -rf "$ROOT"; }
mkdir -p "$ROOT"/{files,nginx/{conf,sites,logs,temp},uploads,envapp/backend,stubs,pm2home}
chmod 755 "$ROOT" "$ROOT/uploads"
git -C "$SRC" show "origin/$BR:deploy/fix-nginx-uploads.sh" > "$ROOT/files/new-fix.sh"
git -C "$SRC" show "origin/master:deploy/fix-nginx-uploads.sh" > "$ROOT/files/old-fix.sh"
git -C "$SRC" show "origin/master:backend/src/app/api/admin/system/changelog/route.ts" > "$ROOT/files/route.ts"
git -C "$SRC" show "origin/master:backend/tests/updater/render-updater.mjs" > "$ROOT/files/render-updater.mjs"
sed -i 's/\r$//' "$ROOT"/files/*.sh
grep -q 'move_stray_backups' "$ROOT/files/new-fix.sh" || die "the branch does not contain the new script"
grep -q 'move_stray_backups' "$ROOT/files/old-fix.sh" && die "master already contains the new script (already merged?)"
echo "UPLOAD_DIR=$ROOT/uploads" > "$ROOT/envapp/backend/.env"
printf 'PNGDATA-%s\n' "$$" > "$ROOT/uploads/t.png"; chmod 644 "$ROOT/uploads/t.png"

# ── a real Nginx of our own ────────────────────────────────────────────────────────────────────────────────────
SITE="$ROOT/nginx/sites/salfanet"; BK="$ROOT/backups"
NGX="$NGXBIN -p $ROOT/nginx -c $ROOT/nginx/conf/nginx.conf"
cat > "$ROOT/nginx/conf/nginx.conf" <<CONF
worker_processes 1;
pid logs/nginx.pid;
error_log logs/error.log warn;
events { worker_connections 64; }
http {
    access_log off;
    client_body_temp_path temp/body; proxy_temp_path temp/proxy; fastcgi_temp_path temp/fastcgi; uwsgi_temp_path temp/uwsgi; scgi_temp_path temp/scgi;
    include $ROOT/nginx/sites/*;
}
CONF
write_site() {
  cat > "$SITE" <<CONF
server {
    listen 127.0.0.1:$PORT;
    location /api/ { proxy_pass http://127.0.0.1:9; }
    location / {
        proxy_pass http://127.0.0.1:9;
    }
}
CONF
}
# a leftover copy that nginx would load and cannot: it includes a file that does not exist
write_broken() { printf 'server {\n    listen 127.0.0.1:%s;\n    include %s/missing-%s.conf;\n}\n' "$((PORT+1))" "$ROOT" "$1" > "$2"; }
nginx_t()   { $NGX -t >/dev/null 2>&1; }
reset_site() {
  rm -f "$ROOT"/nginx/sites/*; rm -rf "$BK"; write_site
  $NGX -s reload 2>/dev/null; sleep 1
}
code()  { curl -s -o /dev/null -m 5 -w '%{http_code}' "http://127.0.0.1:$PORT$1"; }
body()  { curl -s -m 5 "http://127.0.0.1:$PORT$1"; }
# `nginx -s reload` only signals the master and returns at once; the OLD worker keeps taking connections until the new
# one has started (measured on the dev VM: a curl ~1 ms after the reload hit the old worker in 9 of 20 trials, and the
# new config answered 35-60 ms after the reload). So a check that depends on a reload waits for the EXPECTED answer:
# GET every 0.2 s for up to 5 s. Anything else after 5 s is a real failure and is reported with what was seen last.
now_ms() { echo $(( $(date +%s%N) / 1000000 )); }
wait_get() { # path expected_code [expected_body]
  local p=$1 want=$2 last="" got="" end=$(( $(now_ms) + 5000 ))
  while :; do
    last=$(curl -s -o /dev/null -m 1 -w '%{http_code}' "http://127.0.0.1:$PORT$p")
    if [ "$last" = "$want" ]; then
      [ $# -lt 3 ] && return 0
      got=$(curl -s -m 1 "http://127.0.0.1:$PORT$p"); [ "$got" = "$3" ] && return 0
    fi
    [ "$(now_ms)" -ge "$end" ] && break
    sleep 0.2
  done
  echo "     timed out after 5 s: GET $p last answered $last${got:+ (body differs from the file)}, wanted $want"
  return 1
}
beside() { ls "$ROOT/nginx/sites" | grep -c 'bak-'; }
run_new() { env -i HOME=/root PATH=/usr/local/bin:/usr/bin:/bin NGINX_SITE="$SITE" NGINX_CMD="$NGX" NGINX_BACKUP_DIR="$BK" APP_DIR="$ROOT/envapp" bash "$ROOT/files/new-fix.sh" 2>&1; }
# The old script has no NGINX_CMD hook and calls plain `nginx` and `systemctl reload nginx`. These two wrappers make it
# talk to OUR instance only: `nginx` -> our prefix and config; `systemctl` -> fails, so it falls back to `nginx -s reload`.
mkdir -p "$ROOT/oldbin"
printf '#!/bin/bash\nexec %s -p %s -c %s "$@"\n' "$NGXBIN" "$ROOT/nginx" "$ROOT/nginx/conf/nginx.conf" > "$ROOT/oldbin/nginx"
printf '#!/bin/bash\nexit 1\n' > "$ROOT/oldbin/systemctl"
chmod 755 "$ROOT/oldbin/nginx" "$ROOT/oldbin/systemctl"
run_old() { env -i HOME=/root PATH="$ROOT/oldbin:/usr/bin:/bin" NGINX_SITE="$SITE" APP_DIR="$ROOT/envapp" bash "$ROOT/files/old-fix.sh" 2>&1; }

write_site; $NGX 2>&1 | grep -v 'could not open error log' ; sleep 1
check "0. our own Nginx is up on 127.0.0.1:$PORT (pid file under $ROOT)" bash -c "test -s $ROOT/nginx/logs/nginx.pid && ss -ltn | grep -q '127.0.0.1:$PORT '"
say "nginx: $($NGXBIN -v 2>&1)"

say "== R1. real Nginx: a site without /uploads/ gets it, is tested and reloaded"
reset_site
c0=$(code /uploads/t.png); say "     before: GET /uploads/t.png -> $c0 (the catch-all proxies to a dead port)"
ORIG=$(sha "$SITE")
out=$(run_new); rc=$?; echo "$out" | sed 's/^/     /'
check "R1. exit 0" test "$rc" = 0
check "R1. GET /uploads/t.png now answers 200 with the file's content (reload really happened)" wait_get /uploads/t.png 200 "$(cat "$ROOT/uploads/t.png")"
check "R1. the nginx -t is clean" nginx_t
check "R1. the one backup is in the backup folder, equal to the original; nothing named bak-* beside the site" bash -c "test \$(ls $BK | wc -l) = 1 && test '$ORIG' = \$(sha256sum $BK/salfanet.uploads.* | cut -d' ' -f1) && test $(beside) = 0"
check "R1. the backup folder is mode 700" test "$(stat -c %a "$BK")" = 700
echo x > "$ROOT/uploads/x.sh"; chmod 644 "$ROOT/uploads/x.sh"
check "R1. a script file in uploads is refused (deny rule is in place)" wait_get /uploads/x.sh 403

say "== R2. again: nothing changes"
H=$(sha "$SITE"); out=$(run_new); rc=$?; echo "$out" | sed 's/^/     /'
check "R2. says already served, site unchanged, still one backup" bash -c "test $rc = 0 && echo '$out' | grep -q 'already served' && test '$H' = \$(sha256sum $SITE | cut -d' ' -f1) && test \$(ls $BK | wc -l) = 1"

say "== R3. THE HAZARD with real Nginx: leftover copies of the site beside it break nginx -t"
reset_site
write_broken a "$SITE.bak-uploads"; write_broken b "$SITE.bak-4c-rollback-20261219-101010"
check "R3. control: real nginx -t FAILS with the leftovers present" bash -c "! $NGX -t >/dev/null 2>&1"
say "     real error: $($NGX -t 2>&1 | grep -m1 emerg | cut -c1-150)"
H=$(sha "$SITE")
out=$(run_old); rc=$?; echo "$out" | sed 's/^/     old: /'
check "R3. OLD script (master) cannot add /uploads/: exit 1, rejected by nginx -t" bash -c "test $rc = 1 && echo '$out' | grep -q 'rejected'"
write_broken a "$SITE.bak-uploads"; write_broken b "$SITE.bak-4c-rollback-20261219-101010"; rm -f "$SITE.bak-uploads.tmp"
cp -p "$SITE" "$ROOT/site.before"
out=$(run_new); rc=$?; echo "$out" | sed 's/^/     new: /'
check "R3. NEW script: exit 0" test "$rc" = 0
check "R3. leftovers are gone from beside the site and are in the backup folder" bash -c "test $(beside) = 0 && ls $BK | grep -q 'bak-uploads' && ls $BK | grep -q 'bak-4c-rollback'"
check "R3. nginx -t is clean again" nginx_t
check "R3. /uploads/ works (200)" wait_get /uploads/t.png 200
check "R3. the new script says it moved them" bash -c "echo '$out' | grep -q 'moved 2 leftover'"

say "== R4. an unrelated broken file named bak-old is not ours: untouched, and the change is refused"
reset_site; write_broken c "$SITE.bak-old"; H=$(sha "$SITE")
out=$(run_new); rc=$?; echo "$out" | sed 's/^/     /'
check "R4. exit 1 (nginx -t rejects: the problem is not ours), site restored byte-equal, bak-old still there" bash -c "test $rc = 1 && test '$H' = \$(sha256sum $SITE | cut -d' ' -f1) && test -f $SITE.bak-old"

say "== R5. ours moved, but nginx still rejects because of an unrelated file: ours are put back"
reset_site; cp -p "$SITE" "$SITE.bak-uploads"; write_broken d "$SITE.bak-old"; H=$(sha "$SITE"); HB=$(sha "$SITE.bak-uploads")
out=$(run_new); rc=$?; echo "$out" | sed 's/^/     /'
check "R5. our leftover is back beside the site with identical content, site unchanged, bak-old untouched" bash -c "test '$HB' = \$(sha256sum $SITE.bak-uploads | cut -d' ' -f1) && test '$H' = \$(sha256sum $SITE | cut -d' ' -f1) && test -f $SITE.bak-old && echo '$out' | grep -q 'put back'"
rm -f "$SITE".bak-*; $NGX -s reload 2>/dev/null; sleep 1

# ── through the REAL update script of the web updater ────────────────────────────────────────────────────────
say "== U. the real updater script (rendered from route.ts of master) runs the new fix"
reset_site
for n in npm journalctl; do printf '#!/bin/bash\necho "%s $*" >> "%s/calls.log"\nexit 0\n' $n "$ROOT" > "$ROOT/stubs/$n"; done
printf '#!/bin/bash\necho "pnpm $*" >> "%s/calls.log"\nexit 0\n' "$ROOT" > "$ROOT/stubs/pnpm"
printf '#!/bin/bash\ncase "$1" in /var/www/salfanet-radius/*) echo "node-guard skipped $1" >> "%s/calls.log"; exit 0;; esac\nexec %s "$@"\n' "$ROOT" "$NODEBIN" > "$ROOT/stubs/node"
chmod 755 "$ROOT"/stubs/*
git clone -q --bare "$SRC" "$ROOT/bare.git"
git -C "$ROOT/bare.git" update-ref refs/heads/master "$NEW_SHA"
git clone -q -b master "$ROOT/bare.git" "$ROOT/wc" 2>/dev/null
( cd "$ROOT/wc" && git rm -q deploy/fix-pm2-limits.sh deploy/freeradius/fix-runtime-config.sh 2>/dev/null; git -c user.email=t@t -c user.name=t commit -qm "fixture: other host-editing scripts removed" && git push -q origin master ) >/dev/null 2>&1
git clone -q -b master "$ROOT/bare.git" "$ROOT/app" 2>/dev/null
mkdir -p "$ROOT/app/backend/.next" "$ROOT/app/frontend/.next" "$ROOT/st"
echo built > "$ROOT/app/backend/.next/BUILD_ID"; echo built > "$ROOT/app/frontend/.next/BUILD_ID"
printf 'UPLOAD_DIR=%s\nDATABASE_URL="mysql://127.0.0.1:1/unused"\n' "$ROOT/uploads" > "$ROOT/app/backend/.env"
cat > "$ROOT/app/dummy.js" <<'JS'
const p = process.env.PORT;
if (p) require('http').createServer((q, r) => r.end('ok')).listen(Number(p), '127.0.0.1'); else setInterval(() => {}, 1e6);
JS
cat > "$ROOT/app/ecosystem.config.js" <<JS
const d = '$ROOT/app';
const app = (name, port) => ({ name, script: 'dummy.js', cwd: d, env: port ? { PORT: port } : {}, autorestart: true });
module.exports = { apps: [app('salfanet-frontend', 3910), app('salfanet-backend', 3911), app('salfanet-cron'), app('salfanet-wa')] };
JS
( cd "$ROOT/app" && PATH="$ROOT/stubs:$PATH" PM2_HOME="$ROOT/pm2home" "$PM2BIN" start ecosystem.config.js >/dev/null 2>&1 ); sleep 2
check "U0. the updater's dummy apps (own PM2 daemon) are online" bash -c "ss -ltn | grep -q '127.0.0.1:3910 ' && ss -ltn | grep -q '127.0.0.1:3911 '"
run_updater() {
  rm -rf "$ROOT/st"; mkdir -p "$ROOT/st"; : > "$ROOT/calls.log"
  "$NODEBIN" "$ROOT/files/render-updater.mjs" "$ROOT/files/route.ts" "$ROOT/app" "$ROOT/st" \
    | sed -e '/^source \/etc\/profile/d' -e 's#http://127.0.0.1:3001/#http://127.0.0.1:3911/#g' -e 's#http://127.0.0.1:3000/#http://127.0.0.1:3910/#g' > "$ROOT/run.sh"
  env -i HOME=/root PATH="$ROOT/stubs:$(dirname "$NGXBIN"):$(dirname "$PM2BIN"):$(dirname "$NODEBIN"):/usr/local/bin:/usr/bin:/bin" PM2_HOME="$ROOT/pm2home" \
    NGINX_SITE="$SITE" NGINX_CMD="$NGX" NGINX_BACKUP_DIR="$BK" bash "$ROOT/run.sh" >/dev/null 2>&1
}
phase() { sed -n 's/.*"phase":"\([a-z]*\)".*/\1/p' "$ROOT/st/status.json"; }
write_broken e "$SITE.bak-uploads"; write_broken f "$SITE.bak-4c-20261219-101010"; echo "x" > "$SITE.bak-4a"
check "U1. precondition: real nginx -t fails with those leftovers" bash -c "! $NGX -t >/dev/null 2>&1"
run_updater
grep -E '\[nginx\]' "$ROOT/st/update.log" | sed 's/^/     /'
check "U1. the update finished (phase done)" test "$(phase)" = done
check "U1. the update log shows the leftovers moved and /uploads/ served" bash -c "grep -q 'moved 3 leftover' $ROOT/st/update.log && grep -q 'now served' $ROOT/st/update.log"
check "U1. nothing named bak-* beside the site; the three are in the backup folder" bash -c "test $(beside) = 0 && ls $BK | grep -q 'bak-uploads' && ls $BK | grep -q 'bak-4c-' && ls $BK | grep -q 'bak-4a'"
u1_ready() { nginx_t || { echo "     nginx -t fails"; return 1; }; wait_get /uploads/t.png 200; }
check "U1. real nginx -t clean and GET /uploads/t.png is 200" u1_ready
H=$(sha "$SITE")
run_updater
grep -E '\[nginx\]' "$ROOT/st/update.log" | sed 's/^/     /'
check "U2. a second update: done, 'already served', site unchanged" bash -c "test '$(phase)' = done && grep -q 'already served' $ROOT/st/update.log && test '$H' = \$(sha256sum $SITE | cut -d' ' -f1)"

# ── the application is untouched ───────────────────────────────────────────────────────────────────────────────
say "== G. the application itself"
say "application PM2 after: $(real_pm2)"
check "G. the application's PM2 restart counters did not change" test "$(real_pm2)" = "$REAL_PM2"
check "G. /etc/nginx did not change" test "$(etc_sum)" = "$REAL_ETC"
check "G. the application's Nginx master is the same process" test "$(cat /run/nginx.pid 2>/dev/null)" = "$REAL_PID"

# ── clean up only what this script started ─────────────────────────────────────────────────────────────────────
cleanup_old
ss -ltn | grep -qE ":($PORT|3910|3911) " && say "WARNING: a test port is still listening" || say "test processes stopped (Nginx $PORT, dummy apps 3910/3911)"
[ "${KEEP:-0}" = 1 ] || rm -rf "$ROOT"
say "swap used at the end: $(free -m | awk 'NR==3{print $3" MB"}')"
say "passed: $PASS  failed: $FAIL"
[ "$FAIL" -eq 0 ]
