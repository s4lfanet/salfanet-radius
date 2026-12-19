#!/bin/bash
# Scenarios a-i of the optional Rust step, run through the REAL update script of the web updater (the text of
# backend/src/app/api/admin/system/changelog/route.ts), on the dev VM only. See docs/rust-migration/26.
#
#   bash updater-scenarios.sh <musl binary built by the release workflow> [only-scenario]
#
# Isolation (the application on the VM is never touched):
#   - its own PM2 daemon (PM2_HOME below) with dummy apps named like the real four; the application's PM2 is only READ
#     (restart counters before and after);
#   - its own git remotes (local bare repos), app folders, status folder and ports 3910-3920;
#   - stubs first in PATH for pnpm, npm, journalctl, and node (the script's hard-coded /var/www/salfanet-radius prisma
#     calls are skipped); curl, pm2 and uname are logged pass-throughs;
#   - the three scripts that edit the host (nginx uploads, FreeRADIUS, pm2 limits) are removed in a fixture commit,
#     on the old and the new side alike;
#   - three patches to the rendered script and nothing else: no `source /etc/profile` (it resets PATH and would drop
#     the stubs), and the two health URLs point at the dummy apps (3910, 3911) instead of the real 3000 and 3001.
set -u
BIN=${1:?path to the musl binary}
ONLY=${2:-}
ROOT=/opt/rust-staging/updtest
SRC=/opt/rust-staging/src
ROUTE_REL=backend/src/app/api/admin/system/changelog/route.ts
export PM2_HOME=$ROOT/pm2home
REAL_PM2_HOME=/root/.pm2
PASS=0; FAIL=0
say()  { echo "$*"; }
ok()   { PASS=$((PASS+1)); echo "ok   $*"; }
bad()  { FAIL=$((FAIL+1)); echo "FAIL $*"; }
check() { local label=$1; shift; if "$@"; then ok "$label"; else bad "$label"; fi; }

PM2LIST='let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).map(p=>p.name+":"+p.pm2_env.restart_time+":"+p.pm2_env.status).join(" ")))'
real_pm2()   { PM2_HOME=$REAL_PM2_HOME /usr/bin/pm2 jlist 2>/dev/null | /usr/bin/node -e "$PM2LIST"; }
test_pm2()   { PM2_HOME=$ROOT/pm2home /usr/bin/pm2 jlist 2>/dev/null | /usr/bin/node -e "$PM2LIST"; }
rust_online(){ test_pm2 | grep -q 'salfanet-rust:[0-9]*:online'; }
test_uptime(){ PM2_HOME=$ROOT/pm2home /usr/bin/pm2 jlist 2>/dev/null | /usr/bin/node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const p=JSON.parse(s).find(x=>x.name==="salfanet-rust");console.log(p?p.pm2_env.pm_uptime:"none")})'; }
http_code()  { /usr/bin/curl -s -o /dev/null -m 5 -w '%{http_code}' "$1"; }
phase()      { sed -n 's/.*"phase":"\([a-z]*\)".*/\1/p' "$ROOT/st_$1/status.json"; }
sha()        { sha256sum "$1" | cut -d' ' -f1; }
nginx_sum()  { find /etc/nginx -type f -exec sha256sum {} + 2>/dev/null | sort | sha256sum | cut -d' ' -f1; }
restarts()   { test_pm2 | tr ' ' '\n' | grep -v salfanet-rust | awk -F: '{n+=$2} END{print n+0}'; }
inlog()      { grep -q "$2" "$ROOT/st_$1/update.log"; }

# ── setup ─────────────────────────────────────────────────────────────────────
setup() {
  PM2_HOME=$ROOT/pm2home /usr/bin/pm2 kill >/dev/null 2>&1
  [ -f "$ROOT/relserver.pid" ] && kill "$(cat "$ROOT/relserver.pid")" 2>/dev/null
  rm -rf "$ROOT"; mkdir -p "$ROOT"/{stubs,bare,rel,pm2home}
  OLD_SHA=$(git -C "$SRC" rev-parse origin/master); NEW_SHA=$(git -C "$SRC" rev-parse HEAD)
  git -C "$SRC" show "$OLD_SHA:$ROUTE_REL" > "$ROOT/route_old.ts"
  cp "$SRC/$ROUTE_REL" "$ROOT/route_new.ts"
  for v in old new; do
    git clone -q --bare "$SRC" "$ROOT/bare/$v.git"
    git -C "$ROOT/bare/$v.git" update-ref refs/heads/master "$([ $v = old ] && echo $OLD_SHA || echo $NEW_SHA)"
    git clone -q -b master "$ROOT/bare/$v.git" "$ROOT/wc_$v"
    ( cd "$ROOT/wc_$v" && git rm -q deploy/fix-nginx-uploads.sh deploy/freeradius/fix-runtime-config.sh deploy/fix-pm2-limits.sh \
      && git -c user.email=t@t -c user.name=t commit -qm "fixture: scripts that edit the host are removed" && git push -q origin master )
    git clone -q -b master "$ROOT/bare/$v.git" "$ROOT/app_$v"
    mkdir -p "$ROOT/app_$v/backend/.next" "$ROOT/app_$v/frontend/.next" "$ROOT/st_$v"
    echo built > "$ROOT/app_$v/backend/.next/BUILD_ID"; echo built > "$ROOT/app_$v/frontend/.next/BUILD_ID"
    cat > "$ROOT/app_$v/dummy.js" <<'JS'
const p = process.env.PORT;
if (p) require('http').createServer((q, r) => r.end('ok')).listen(Number(p), '127.0.0.1'); else setInterval(() => {}, 1e6);
JS
    cat > "$ROOT/app_$v/ecosystem.config.js" <<JS
const d = '$ROOT/app_$v';
const app = (name, port) => ({ name, script: 'dummy.js', cwd: d, env: port ? { PORT: port } : {}, autorestart: true });
module.exports = { apps: [app('salfanet-frontend', 3910), app('salfanet-backend', 3911), app('salfanet-cron'), app('salfanet-wa')] };
JS
  done
  local s=$ROOT/stubs
  for n in pnpm npm journalctl; do printf '#!/bin/bash\necho "%s $*" >> "%s/calls.log"\nexit 0\n' $n "$ROOT" > $s/$n; done
  printf '#!/bin/bash\ncase "$1" in /var/www/salfanet-radius/*) echo "node-guard skipped $1" >> "%s/calls.log"; exit 0;; esac\nexec /usr/bin/node "$@"\n' "$ROOT" > $s/node
  printf '#!/bin/bash\necho "curl $*" >> "%s/calls.log"\nexec /usr/bin/curl "$@"\n' "$ROOT" > $s/curl
  printf '#!/bin/bash\necho "pm2 $*" >> "%s/calls.log"\nexec /usr/bin/pm2 "$@"\n' "$ROOT" > $s/pm2
  printf '#!/bin/bash\nif [ -n "${FAKE_ARCH:-}" ] && [ "$1" = "-m" ]; then echo "$FAKE_ARCH"; exit 0; fi\nexec /usr/bin/uname "$@"\n' > $s/uname
  chmod 755 $s/*
  cat > "$ROOT/relserver.js" <<JS
const fs = require('fs'), path = require('path');
require('http').createServer((q, r) => {
  fs.appendFileSync('$ROOT/rel.log', q.method + ' ' + q.url + '\n');
  const f = path.join('$ROOT/rel', path.normalize(q.url).replace(/^(\.\.[\/\\\\])+/, ''));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); }
  r.end(fs.readFileSync(f));
}).listen(3920, '127.0.0.1');
JS
  start_relserver
  mkdir -p "$ROOT"/rel/rust-v{1,2,3,4}
  cp "$BIN" "$ROOT/rel/rust-v1/salfanet-api-x86_64-linux-musl"
  cp "$BIN" "$ROOT/rel/rust-v2/salfanet-api-x86_64-linux-musl"; printf '\0' >> "$ROOT/rel/rust-v2/salfanet-api-x86_64-linux-musl"
  head -c 5000 "$BIN" > "$ROOT/rel/rust-v3/salfanet-api-x86_64-linux-musl"
  # v4: passes --version and the trial run on the temporary port, then crashes on the service port
  cat > "$ROOT/rel/rust-v4/salfanet-api-x86_64-linux-musl" <<FIXT
#!/bin/sh
[ "\$1" = "--version" ] && { echo "salfanet-api 0.0.0 (fixture)"; exit 0; }
case "\$RUST_API_BIND" in *:3913) exec "$ROOT/rel/rust-v1/salfanet-api-x86_64-linux-musl";; *) echo "fixture: crash on the service port" >&2; exit 1;; esac
FIXT
  chmod 755 "$ROOT"/rel/rust-v*/salfanet-api-x86_64-linux-musl
  ( cd "$ROOT/app_new" && PATH=$s:$PATH PM2_HOME=$ROOT/pm2home /usr/bin/pm2 start ecosystem.config.js >/dev/null 2>&1 )
  sleep 2
  say "setup: old=$OLD_SHA new=$NEW_SHA; test PM2: $(test_pm2)"
}
start_relserver() { ( setsid nohup /usr/bin/node "$ROOT/relserver.js" >/dev/null 2>&1 < /dev/null & echo $! > "$ROOT/relserver.pid" ); sleep 1; }
stop_relserver()  { kill "$(cat "$ROOT/relserver.pid")" 2>/dev/null; sleep 0.5; }

# backend/.env of a test app; the secrets come from the staging files and are never printed.
write_env() { # <old|new> <extra lines>
  ( set -a; . /opt/rust-staging/.env.k; set +a
    secret=$(/usr/bin/node -e 'console.log(JSON.parse(require("fs").readFileSync("/opt/rust-staging/fixtures_k.json")).secrets.nextauth)')
    umask 077
    { echo "DATABASE_URL=\"${DATABASE_URL_RUST:-${DATABASE_URL:-}}\""
      echo "NEXTAUTH_SECRET=\"$secret\""
      echo 'NEXTAUTH_URL="http://localhost:3910"'
      echo 'RUST_BACKEND_PORT=3912'
      echo 'RUST_BACKEND_TEST_PORT=3913'
      echo 'RUST_BACKEND_RELEASES_URL="http://127.0.0.1:3920"'
      printf '%s\n' "$2"
    } > "$ROOT/app_$1/backend/.env" )
}
pin() { # <tag> <sha256>
  ( cd "$ROOT/wc_new" && git pull -q origin master && printf 'tag=%s\nsha256=%s\n' "$1" "$2" > deploy/rust-backend.version \
    && git -c user.email=t@t -c user.name=t commit -qam "fixture: pin $1" && git push -q origin master ) >/dev/null 2>&1
}

# One run of the real update script of one side.
run_update() { # <old|new> [env assignments...]
  local v=$1; shift
  rm -rf "$ROOT/st_$v"; mkdir -p "$ROOT/st_$v"
  /usr/bin/node "$SRC/backend/tests/updater/render-updater.mjs" "$ROOT/route_$v.ts" "$ROOT/app_$v" "$ROOT/st_$v" \
    | sed -e '/^source \/etc\/profile/d' -e 's#http://127.0.0.1:3001/#http://127.0.0.1:3911/#g' -e 's#http://127.0.0.1:3000/#http://127.0.0.1:3910/#g' > "$ROOT/run_$v.sh"
  : > "$ROOT/calls.log"; : > "$ROOT/rel.log"
  env -i HOME=/root PATH="$ROOT/stubs:/usr/local/bin:/usr/bin:/bin" PM2_HOME="$PM2_HOME" "$@" \
    strace -f -qq -e trace=connect -o "$ROOT/strace_$v.log" bash "$ROOT/run_$v.sh" >/dev/null 2>&1
  return 0
}
norm_log()  { sed -E 's#/bare/(old|new)#/bare/X#; s/^\[[0-9:]{8}\] //; s/[0-9a-f]{7,40}/<hash>/g; s/finishedAt":[0-9]+/finishedAt":N/' "$1"; }
norm_calls(){ sed -E 's/--max-time [0-9]+//' "$ROOT/calls.log"; }
connects()  { grep -o 'sa_family=AF_INET, sin_port=htons([0-9]*), sin_addr=inet_addr("[^"]*")' "$1" | sed -E 's/.*htons\(([0-9]+)\).*inet_addr\("([^"]+)"\)/\2:\1/' | sort -u; }
rust_lines(){ grep '\[rust\]' "$ROOT/st_$1/update.log" | sed -E 's/^\[[0-9:]+\] //'; }
show()      { rust_lines "$1" | sed 's/^/     /'; }

# ── scenarios ─────────────────────────────────────────────────────────────────
scn_a() {
  say "== a. flag OFF: same behaviour as the update before this change"
  write_env old ""; write_env new ""
  R0=$(restarts); run_update old; DELTA_OLD=$(( $(restarts) - R0 )); norm_log "$ROOT/st_old/update.log" > "$ROOT/a_old.log"; norm_calls > "$ROOT/a_old.calls"; connects "$ROOT/strace_old.log" > "$ROOT/a_old.net"
  R0=$(restarts); run_update new; DELTA_NEW=$(( $(restarts) - R0 )); norm_log "$ROOT/st_new/update.log" > "$ROOT/a_new.log"; norm_calls > "$ROOT/a_new.calls"; connects "$ROOT/strace_new.log" > "$ROOT/a_new.net"
  say "     calls of the old update: $(wc -l < "$ROOT/a_old.calls"), new: $(wc -l < "$ROOT/a_new.calls"); connect() destinations: $(tr '\n' ' ' < "$ROOT/a_new.net")"
  check "a. old update finished (phase done)" test "$(phase old)" = done
  check "a. new update finished (phase done)" test "$(phase new)" = done
  check "a. update.log identical (timestamps and hashes removed)" diff -u "$ROOT/a_old.log" "$ROOT/a_new.log"
  check "a. calls to curl/pm2/pnpm/npm/node stubs identical" diff -u "$ROOT/a_old.calls" "$ROOT/a_new.calls"
  check "a. set of connect() destinations identical (no new network call)" diff -u "$ROOT/a_old.net" "$ROOT/a_new.net"
  check "a. no [rust] line in the log" test -z "$(rust_lines new)"
  say "     restart counter increase of the four apps: old update +$DELTA_OLD, new update +$DELTA_NEW"
  check "a. same restart-counter increase as the old update" test "$DELTA_OLD" = "$DELTA_NEW"
  check "a. no backend-rust/bin created" test ! -e "$ROOT/app_new/backend-rust/bin"
  check "a. no salfanet-rust process in PM2" test -z "$(test_pm2 | grep -o salfanet-rust)"
  check "a. no request reached the release server" test ! -s "$ROOT/rel.log"
  for flag in 'RUST_BACKEND_ENABLED=false' 'RUST_BACKEND_ENABLED="0"'; do
    write_env new "$flag"; run_update new
    norm_calls > "$ROOT/a_flag.calls"
    check "a. $flag: same calls as the old update" diff -u "$ROOT/a_old.calls" "$ROOT/a_flag.calls"
    check "a. $flag: nothing created" test ! -e "$ROOT/app_new/backend-rust/bin"
  done
}
scn_b() {
  say "== b. flag ON, valid binary (the real musl binary)"
  V1=$(sha "$ROOT/rel/rust-v1/salfanet-api-x86_64-linux-musl"); pin rust-v1 "$V1"
  write_env new "RUST_BACKEND_ENABLED=true"
  B_NGINX=$(nginx_sum); R0=$(restarts)
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  DELTA_B=$(( $(restarts) - R0 ))
  show new
  check "b. update phase done" test "$(phase new)" = done
  check "b. binary installed with the pinned sha256" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$V1"
  check "b. VERSION records the tag" grep -q 'rust-v1' "$ROOT/app_new/backend-rust/bin/VERSION"
  check "b. salfanet-rust is online in PM2 (own daemon)" rust_online
  check "b. /health answers 200 on 127.0.0.1:3912" test "$(http_code http://127.0.0.1:3912/health)" = 200
  say "     listening: $(ss -ltn | grep ':391[0-3] ' | awk '{print $4}' | tr '\n' ' ')"
  check "b. listens on loopback only" bash -c "ss -ltn | grep -q '127.0.0.1:3912 ' && ! ss -ltn | grep -E '(0\.0\.0\.0|\*|\[::\]):3912 '"
  check "b. trial port 3913 is closed again" bash -c "! ss -ltn | grep -q ':3913 '"
  say "     restart counter increase of the four apps with the Rust step: +$DELTA_B (old update: +${DELTA_OLD:-?})"
  check "b. the Rust step adds no restart to the four apps (same increase as the old update)" test "$DELTA_B" = "${DELTA_OLD:-x}"
  check "b. nginx configuration unchanged (checksum of /etc/nginx)" test "$(nginx_sum)" = "$B_NGINX"
  check "b. root ecosystem.config.js of the app does not mention salfanet-rust" bash -c "! grep -q salfanet-rust '$ROOT/app_new/ecosystem.config.js'"
  grep -E '^pm2 ' "$ROOT/calls.log" | sed 's/^/     /'
}
scn_f1() {
  say "== f1. second update in a row"
  local up; up=$(test_uptime)
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  show new
  check "f1. update done" test "$(phase new)" = done
  check "f1. nothing requested from the release server" bash -c "! grep -q 'salfanet-api' '$ROOT/rel.log'"
  check "f1. salfanet-rust not restarted (same pm_uptime)" test "$(test_uptime)" = "$up"
  check "f1. no pm2 start/restart of salfanet-rust" bash -c "! grep -E '^pm2 (start|restart).*salfanet-rust' '$ROOT/calls.log'"
}
scn_c() {
  say "== c. wrong checksum"
  local before; before=$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")
  pin rust-v2 aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  show new
  check "c. update still phase done" test "$(phase new)" = done
  check "c. old binary intact" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$before"
  check "c. no temporary file left in bin/" test -z "$(ls -A "$ROOT/app_new/backend-rust/bin" | grep -v -e '^salfanet-api' -e '^VERSION')"
  check "c. salfanet-rust still online" rust_online
}
scn_d() {
  say "== d. broken binaries"
  local before; before=$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")
  pin rust-v3 "$(sha "$ROOT/rel/rust-v3/salfanet-api-x86_64-linux-musl")"
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  show new
  check "d1 (truncated file). update phase done" test "$(phase new)" = done
  check "d1. old binary intact" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$before"
  check "d1. service still healthy" test "$(http_code http://127.0.0.1:3912/health)" = 200
  pin rust-v4 "$(sha "$ROOT/rel/rust-v4/salfanet-api-x86_64-linux-musl")"
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  show new
  check "d2 (dies on the service port). update phase done" test "$(phase new)" = done
  check "d2. binary is the previous one again (automatic rollback)" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$before"
  check "d2. service answers /health again" test "$(http_code http://127.0.0.1:3912/health)" = 200
  pin rust-v2 "$(sha "$ROOT/rel/rust-v2/salfanet-api-x86_64-linux-musl")"
  sed -i '/^NEXTAUTH_SECRET=/d' "$ROOT/app_new/backend/.env"
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  show new
  check "d3 (real binary, missing setting). update phase done" test "$(phase new)" = done
  check "d3. old binary intact" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$before"
  write_env new "RUST_BACKEND_ENABLED=true"
}
scn_e() {
  say "== e. no network (release server down)"
  local before; before=$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")
  pin rust-v2 "$(sha "$ROOT/rel/rust-v2/salfanet-api-x86_64-linux-musl")"
  stop_relserver
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  show new
  check "e. update phase done" test "$(phase new)" = done
  check "e. old binary intact" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$before"
  start_relserver
}
scn_f2() {
  say "== f2. new version, then manual rollback in one command"
  local v1 v2; v1=$(sha "$ROOT/rel/rust-v1/salfanet-api-x86_64-linux-musl"); v2=$(sha "$ROOT/rel/rust-v2/salfanet-api-x86_64-linux-musl")
  run_update new RUST_BACKEND_ALLOW_INSECURE=1
  show new
  check "f2. update phase done" test "$(phase new)" = done
  check "f2. new version installed" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$v2"
  check "f2. previous version kept" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api.prev")" = "$v1"
  check "f2. healthy after the new version" test "$(http_code http://127.0.0.1:3912/health)" = 200
  ( cd "$ROOT/app_new" && env -i HOME=/root PATH="$ROOT/stubs:/usr/local/bin:/usr/bin:/bin" PM2_HOME="$PM2_HOME" bash deploy/rust-backend.sh rollback ) 2>&1 | sed 's/^/     /'
  check "f2. one command restored the previous binary" test "$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")" = "$v1"
  check "f2. healthy after the rollback" test "$(http_code http://127.0.0.1:3912/health)" = 200
  ( cd "$ROOT/app_new" && env -i HOME=/root PATH="$ROOT/stubs:/usr/local/bin:/usr/bin:/bin" PM2_HOME="$PM2_HOME" bash deploy/rust-backend.sh status ) 2>&1 | sed 's/^/     /'
}
scn_h() {
  say "== h. http source without the explicit allowance; i. aarch64"
  pin rust-v2 "$(sha "$ROOT/rel/rust-v2/salfanet-api-x86_64-linux-musl")"
  local before; before=$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")
  run_update new
  show new
  check "h. update phase done" test "$(phase new)" = done
  check "h. nothing downloaded, old binary intact" bash -c "test \"$(sha "$ROOT/app_new/backend-rust/bin/salfanet-api")\" = \"$before\" && ! grep -q salfanet-api '$ROOT/rel.log'"
  run_update new RUST_BACKEND_ALLOW_INSECURE=1 FAKE_ARCH=aarch64
  show new
  check "i. aarch64: update done, nothing downloaded" bash -c "test \"$(phase new)\" = done && ! grep -q salfanet-api '$ROOT/rel.log'"
}

main() {
  REAL_BEFORE=$(real_pm2); NGINX_BEFORE=$(nginx_sum)
  say "application PM2 before: $REAL_BEFORE"
  say "swap used: $(free -m | awk 'NR==3{print $3" MB"}')"
  setup
  for s in a b f1 c d e f2 h; do
    if [ -n "$ONLY" ] && [ "$ONLY" != "$s" ]; then continue; fi
    scn_$s
    swap=$(free -m | awk 'NR==3{print $3}')
    if [ "$swap" -gt 1500 ]; then echo "swap $swap MB above 1500: stopping"; break; fi
  done
  say "application PM2 after:  $(real_pm2)"
  check "g. the application's PM2 restart counters did not change" test "$(real_pm2)" = "$REAL_BEFORE"
  check "g. the application's nginx files did not change" test "$(nginx_sum)" = "$NGINX_BEFORE"
  check "g. no connect() to 6379 (application Redis) in any traced run" bash -c "! grep -q 'htons(6379)' '$ROOT'/strace_*.log"
  PM2_HOME=$ROOT/pm2home /usr/bin/pm2 kill >/dev/null 2>&1; stop_relserver
  say "passed: $PASS  failed: $FAIL"
  [ "$FAIL" -eq 0 ]
}
main
