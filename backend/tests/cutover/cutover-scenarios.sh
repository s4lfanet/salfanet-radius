#!/bin/bash
# deploy/rust-cutover.sh against a SEPARATE Nginx instance on the dev VM (never the application's Nginx).
# The Rust side is the REAL release binary (downloaded from GitHub and checked against the pin); the Node side is a
# stub server (it only says which writes reached it), so what is proven is the routing and the script, not Node's logic.
#
#   bash cutover-scenarios.sh <tag> <sha256 of the release binary>
#
# Ports (loopback only): stub Node 3101, stub frontend 3100, Rust 3102, test Nginx 8089. The application uses 3000/3001/80.
set -u
TAG=${1:?tag}; PIN=${2:?sha256}
ROOT=/opt/rust-staging/cut4c
SRC=/opt/rust-staging/src
BASEURL=https://github.com/s4lfanet/salfanet-radius/releases/download
NP=3101; FP=3100; RP=3102; XP=8089
PASS=0; FAIL=0
say()  { echo "$*"; }
ok()   { PASS=$((PASS+1)); echo "ok   $*"; }
bad()  { FAIL=$((FAIL+1)); echo "FAIL $*"; }
check() { local l=$1; shift; if "$@"; then ok "$l"; else bad "$l"; fi; }
NGX="nginx -p $ROOT/nginx -c $ROOT/nginx/conf/nginx.conf"
SITE=$ROOT/nginx/sites/salfanet
LOG=$ROOT/nginx/logs/access.log
ALOG=$ROOT/nginx/logs/salfanet-areas.log
export APP_DIR=$ROOT/app NGINX_SITE=$SITE NGINX_HTTP_CONF_DIR=$ROOT/nginx/conf.d NGINX_SNIPPETS_DIR=$ROOT/nginx/snippets
export NGINX_BACKUP_DIR=$ROOT/backups NGINX_LOG_DIR=$ROOT/nginx/logs NGINX_CMD="$NGX" RUST_PORT=$RP NODE_PORT=$NP LOCAL_URL=http://127.0.0.1:$XP
CUT() { bash "$ROOT/app/deploy/rust-cutover.sh" "$@"; local rc=$?; sleep 1; return $rc; }
sha()  { sha256sum "$1" | cut -d' ' -f1; }
nginx_sum() { find /etc/nginx -type f -exec sha256sum {} + 2>/dev/null | sort | sha256sum | cut -d' ' -f1; }
PM2LIST='let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).map(p=>p.name+":"+p.pm2_env.restart_time+":"+p.pm2_env.status).join(" ")))'
real_pm2() { PM2_HOME=/root/.pm2 /usr/bin/pm2 jlist 2>/dev/null | /usr/bin/node -e "$PM2LIST"; }
real_nginx_pid() { cat /run/nginx.pid 2>/dev/null; }

# One request through the test Nginx: prints "<status> <upstream_addr...>" of the access log line.
req() { # method path [curl args...]
  local m=$1 p=$2; shift 2
  : > "$LOG"; : > "$ALOG"
  local code; code=$(curl -s -o "$ROOT/body.out" -D "$ROOT/head.out" -m 10 -w '%{http_code}' -X "$m" "http://127.0.0.1:$XP$p" "$@")
  sleep 0.3
  LAST_CODE=$code
  if [ -s "$ALOG" ]; then LAST_UP=$(tail -1 "$ALOG" | awk -F'|' '{print $5, $6}'); else LAST_UP=$(awk '{print $4, $5}' "$LOG" | tail -1); fi
}
via() { # method path expected_status expected_upstream_port label [curl args]
  local m=$1 p=$2 es=$3 ep=$4 label=$5; shift 5
  req "$m" "$p" "$@"
  if [ "$LAST_CODE" = "$es" ] && echo "$LAST_UP" | grep -q "127.0.0.1:$ep"; then ok "$label ($m $p -> $LAST_CODE, upstream $LAST_UP)"; else bad "$label ($m $p -> $LAST_CODE, upstream $LAST_UP; wanted $es via $ep)"
    say "     diag: site include lines: $(grep -c 'rust-cutover.sh' "$SITE"); conf.d files: $(find "$ROOT/nginx/conf.d" "$ROOT/nginx/snippets" -type f | wc -l); nginx procs: $(pgrep -f "$ROOT/nginx" | tr '\n' ' ')"
    say "     diag: master=$(cat "$ROOT/nginx/logs/nginx.pid") workers: $(ps -o pid,etimes,cmd --ppid "$(cat "$ROOT/nginx/logs/nginx.pid")" | tail -n +2 | tr -s ' ' | tr '\n' ';')"
    say "     diag: error.log tail: $(tail -3 "$ROOT/nginx/logs/error.log" | grep -v 'conflicting server name' | tr '\n' ' ')"
    sleep 2; req "$m" "$p" "$@"; say "     diag: same request 2 s later -> $LAST_CODE $LAST_UP"
  fi
}

start_all() {
  mkdir -p "$ROOT"/{app/deploy/nginx,app/backend,app/backend-rust/bin,nginx/{conf,conf.d,sites,snippets,logs,temp},stub}
  cp "$SRC/deploy/update-lib.sh" "$SRC/deploy/rust-run.sh" "$SRC/deploy/rust-cutover.sh" "$ROOT/app/deploy/"
  cp "$SRC/deploy/nginx/rust-areas-get.conf.example" "$ROOT/app/deploy/nginx/"
  printf 'tag=%s\nsha256=%s\n' "$TAG" "$PIN" > "$ROOT/app/deploy/rust-backend.version"
  # the REAL release, downloaded from GitHub
  curl -fsSL --proto =https -o "$ROOT/app/backend-rust/bin/salfanet-api" "$BASEURL/$TAG/salfanet-api-x86_64-linux-musl" && chmod 755 "$ROOT/app/backend-rust/bin/salfanet-api"
  printf 'tag=%s\n' "$TAG" > "$ROOT/app/backend-rust/bin/VERSION"
  say "release binary sha256 (downloaded from GitHub): $(sha "$ROOT/app/backend-rust/bin/salfanet-api")"
  ( set -a; . /opt/rust-staging/.env.k; set +a
    secret=$(/usr/bin/node -e 'console.log(JSON.parse(require("fs").readFileSync("/opt/rust-staging/fixtures_k.json")).secrets.nextauth)')
    umask 077
    { echo "DATABASE_URL=\"$DATABASE_URL_RUST\""; echo "NEXTAUTH_SECRET=\"$secret\""; echo 'NEXTAUTH_URL="http://localhost:3100"'; echo "RUST_BACKEND_PORT=$RP"; } > "$ROOT/app/backend/.env" )
  cat > "$ROOT/stub/stub.js" <<JS
const [port, name] = [Number(process.argv[2]), process.argv[3]];
require('http').createServer((q, r) => {
  require('fs').appendFileSync('$ROOT/stub/' + name + '.log', q.method + ' ' + q.url + '\n');
  r.setHeader('content-type', 'application/json'); r.setHeader('x-stub', name);
  r.statusCode = q.method === 'POST' ? 201 : 200; r.end(JSON.stringify({ stub: name, method: q.method }));
}).listen(port, '127.0.0.1');
JS
  ( setsid nohup /usr/bin/node "$ROOT/stub/stub.js" $NP node >/dev/null 2>&1 < /dev/null & echo $! > "$ROOT/stub/node.pid" )
  ( setsid nohup /usr/bin/node "$ROOT/stub/stub.js" $FP frontend >/dev/null 2>&1 < /dev/null & echo $! > "$ROOT/stub/front.pid" )
  start_rust
  # the application's site file from the repo, ports moved to the test ports
  sed -e "s/listen 8080;/listen 127.0.0.1:$XP;/" -e "s#127.0.0.1:3001#127.0.0.1:$NP#g" -e "s#127.0.0.1:3000#127.0.0.1:$FP#g" "$SRC/deploy/nginx/salfanet.conf" > "$SITE"
  cat > "$ROOT/nginx/conf/nginx.conf" <<CONF
worker_processes 1;
pid logs/nginx.pid;
error_log logs/error.log warn;
events { worker_connections 256; }
http {
    client_body_temp_path temp/body; proxy_temp_path temp/proxy; fastcgi_temp_path temp/fastcgi; uwsgi_temp_path temp/uwsgi; scgi_temp_path temp/scgi;
    log_format up '\$request_method \$request_uri \$status \$upstream_addr \$upstream_status';
    access_log logs/access.log up;
    include $ROOT/nginx/conf.d/*.conf;
    include $ROOT/nginx/sites/*;
}
CONF
  $NGX -t 2>&1 | tail -1
  $NGX
  sleep 1
}
start_rust() {
  ( setsid nohup env APP_DIR="$ROOT/app" bash "$ROOT/app/deploy/rust-run.sh" >"$ROOT/stub/rust.out" 2>&1 < /dev/null & echo $! > "$ROOT/stub/rust.pid" )
  for i in $(seq 1 20); do curl -fs -m 2 -o /dev/null http://127.0.0.1:$RP/health && return 0; sleep 1; done; return 1
}
stop_rust() { [ -f "$ROOT/stub/rust.pid" ] && kill "$(cat "$ROOT/stub/rust.pid")" 2>/dev/null; pkill -x salfanet-api 2>/dev/null; sleep 1; }
stop_all() {
  local np; np=$(cat "$ROOT/nginx/logs/nginx.pid" 2>/dev/null)
  $NGX -s quit 2>/dev/null; sleep 2
  # only the master of THIS test instance (its pid file lives under $ROOT), never the application's Nginx
  [ -n "$np" ] && ps -o cmd= -p "$np" 2>/dev/null | grep -q "$ROOT/nginx" && { kill -QUIT "$np" 2>/dev/null; sleep 1; }
  for f in node.pid front.pid; do [ -f "$ROOT/stub/$f" ] && kill "$(cat "$ROOT/stub/$f")" 2>/dev/null; done
  stop_rust
}

main() {
  [ -d "$ROOT" ] && { stop_all >/dev/null 2>&1; rm -rf "$ROOT"; }
  REAL_PM2=$(real_pm2); REAL_NGX_SUM=$(nginx_sum); REAL_NGX_PID=$(real_nginx_pid)
  say "application PM2 before: $REAL_PM2; application nginx pid: $REAL_NGX_PID; swap: $(free -m | awk 'NR==3{print $3" MB"}')"
  start_all
  TOKEN=$(cd "$SRC/backend-rust/compat" && COMPAT_FIXTURES=/opt/rust-staging/fixtures_k.json /usr/bin/node nginx-staging/mint-token.mjs 1)
  COOKIE="cookie: next-auth.session-token=$TOKEN"
  ORIG=$(sha "$SITE")
  CUR=$ROOT/app/deploy/rust-cutover.sh

  say "== 0. before: nothing goes to Rust"
  via GET /api/pppoe/areas 200 $NP "0. GET to Node" -H "$COOKIE"
  check "0. the script is executable text and syntax-clean" bash -n "$CUR"

  say "== 1. preflight (read-only)"
  H0=$(sha "$SITE"); F0=$(find "$ROOT/nginx/conf.d" "$ROOT/nginx/snippets" -type f | wc -l)
  CUT preflight | sed 's/^/     /'; rc=${PIPESTATUS[0]}
  check "1. preflight passes (exit 0)" test "$rc" = 0
  check "1. preflight changed nothing (site, conf.d, snippets)" bash -c "test '$H0' = '$(sha "$SITE")' && test '$F0' = '$(find "$ROOT/nginx/conf.d" "$ROOT/nginx/snippets" -type f | wc -l)'"
  stop_rust
  CUT preflight 2>&1 | grep -E 'GAGAL|==' | sed 's/^/     /'; rc=${PIPESTATUS[0]}
  check "1. preflight fails (exit 1) while Rust is down" test "$rc" = 1
  start_rust

  say "== 2. apply: wrong confirmation does nothing; PASANG installs"
  echo "tidak" | CUT apply | tail -3 | sed 's/^/     /'
  check "2. wrong answer: site unchanged, no files written" bash -c "test '$ORIG' = '$(sha "$SITE")' && test \"\$(find $ROOT/nginx/conf.d $ROOT/nginx/snippets -type f | wc -l)\" = 0"
  echo "PASANG" | CUT apply | sed 's/^/     /'
  check "2. exactly one include line in the site" test "$(grep -c 'salfanet-rust-areas (rust-cutover.sh)' "$SITE")" = 1
  say "     site diff:"; diff "$ROOT/nginx/sites/salfanet" <(grep -vF 'salfanet-rust-areas (rust-cutover.sh)' "$SITE") >/dev/null; diff <(grep -vF 'salfanet-rust-areas (rust-cutover.sh)' "$SITE") "$(ls -t "$ROOT"/backups/salfanet.bak-4c-* | head -1)" >/dev/null && say "     (the site minus the marked line equals the backup)"
  check "2. site minus the marked line is byte-equal to the original" test "$(grep -vF 'salfanet-rust-areas (rust-cutover.sh)' "$SITE" | sha256sum | cut -d' ' -f1)" = "$ORIG"
  check "2. the marked line is the only difference (1 line added)" test "$(( $(wc -l < "$SITE") - $(wc -l < "$ROOT"/backups/salfanet.bak-4c-* | head -1) ))" = 1

  say "== 3. routing after apply"
  : > "$ROOT/stub/node.log"
  via GET  /api/pppoe/areas 200 $RP "3. GET goes to Rust" -H "$COOKIE"
  check "3. the Rust body is JSON with areas and Cache-Control no-store" bash -c "grep -q '\"areas\"' '$ROOT/body.out' && grep -qi '^cache-control: no-store' '$ROOT/head.out'"
  A=$(curl -s -m 10 -H "$COOKIE" http://127.0.0.1:$RP/api/pppoe/areas | sha256sum | cut -d' ' -f1)
  B=$(curl -s -m 10 -H "$COOKIE" http://127.0.0.1:$XP/api/pppoe/areas | sha256sum | cut -d' ' -f1)
  check "3. body through Nginx equals Rust's own body" test "$A" = "$B"
  via HEAD /api/pppoe/areas 200 $RP "3. HEAD goes to Rust" -I -H "$COOKIE"
  for m in POST PUT DELETE OPTIONS; do
    es=200; [ "$m" = POST ] && es=201
    via $m /api/pppoe/areas $es $NP "3. $m stays on Node" -H "$COOKIE" -H 'content-type: application/json' -d '{}'
  done
  check "3. the Rust access path saw no write (writes only reached the Node stub)" bash -c "test \"\$(grep -c '^POST' '$ROOT/stub/node.log')\" = 1 && test \"\$(grep -c '^PUT' '$ROOT/stub/node.log')\" = 1 && test \"\$(grep -c '^DELETE' '$ROOT/stub/node.log')\" = 1"
  via GET /api/pppoe/areas/abc 200 $NP "3. a longer path is not affected" -H "$COOKIE"
  via GET /api/pppoe/users 200 $NP "3. another /api/ path is not affected" -H "$COOKIE"
  via GET /api/auth/session 200 $FP "3. /api/auth/ still goes to the frontend"
  via GET /something 200 $FP "3. other paths still go to the frontend"
  req GET /api/pppoe/areas -H "$COOKIE"
  say "     path log (salfanet-areas.log), last line:"; tail -1 "$ALOG" | sed 's/^/       /'
  check "3. the path log has time|method|status|duration|upstream fields, no cookie, no query, no IP" bash -c "tail -1 '$ALOG' | grep -Eq '^[0-9T:+-]+\\|[A-Z]+\\|[0-9]+\\|[0-9.]+\\|127\\.0\\.0\\.1:[0-9]+' && ! grep -qiE 'session-token|next-auth|\\?' '$ALOG'"
  CUT status | sed 's/^/     /'

  say "== 4. apply again (idempotent)"
  H1=$(sha "$SITE"); N1=$(ls "$ROOT"/backups/salfanet.bak-4c-* | wc -l)
  echo "PASANG" | CUT apply | tail -2 | sed 's/^/     /'
  check "4. site unchanged, no second include, no new backup" bash -c "test '$H1' = '$(sha "$SITE")' && test \"\$(grep -c 'salfanet-rust-areas (rust-cutover.sh)' '$SITE')\" = 1 && test \"\$(ls $ROOT/backups/salfanet.bak-4c-* | wc -l)\" = '$N1'"

  say "== 5. Rust down: reads fall back to Node, writes never move"
  stop_rust
  : > "$ROOT/stub/node.log"
  via GET /api/pppoe/areas 200 $NP "5. GET falls back to Node" -H "$COOKIE"
  say "     upstream chain: $LAST_UP"
  check "5. the chain shows Rust tried first, then Node" bash -c "echo '$LAST_UP' | grep -q '127.0.0.1:$RP, 127.0.0.1:$NP'"
  : > "$ROOT/stub/node.log"
  req POST /api/pppoe/areas -H "$COOKIE" -H 'content-type: application/json' -d '{}'
  check "5. POST reaches Node exactly once and Rust is not tried" bash -c "test '$LAST_CODE' = 201 && test \"\$(grep -c '^POST' '$ROOT/stub/node.log')\" = 1 && ! echo '$LAST_UP' | grep -q ':$RP'"
  start_rust
  via GET /api/pppoe/areas 200 $NP "5. right after Rust is back, Nginx still holds it out (fail_timeout 10 s): GET still on Node" -H "$COOKIE"
  sleep 11
  via GET /api/pppoe/areas 200 $RP "5. after fail_timeout: GET goes to Rust again" -H "$COOKIE"

  say "== 6. rollback"
  CUT rollback | sed 's/^/     /'
  check "6. marker gone and the site is byte-equal to the original" test "$(sha "$SITE")" = "$ORIG"
  via GET /api/pppoe/areas 200 $NP "6. GET back on Node" -H "$COOKIE"
  CUT rollback | tail -2 | sed 's/^/     /'
  check "6. second rollback changes nothing" test "$(sha "$SITE")" = "$ORIG"
  CUT status | sed 's/^/     /'

  say "== 7. apply, then rollback --purge"
  echo "PASANG" | CUT apply | tail -2 | sed 's/^/     /'
  via GET /api/pppoe/areas 200 $RP "7. GET to Rust again" -H "$COOKIE"
  CUT rollback --purge | tail -3 | sed 's/^/     /'
  check "7. include, conf.d and snippets files all gone; site byte-equal" bash -c "test '$(sha "$SITE")' = '$ORIG' && test \"\$(find $ROOT/nginx/conf.d $ROOT/nginx/snippets -type f | wc -l)\" = 0"
  check "7. after --purge the Nginx configuration still tests clean (no leftover copy of the site in a loaded folder)" bash -c "$NGX -t 2>&1 | grep -q 'test is successful'"
  check "7. the backups are outside every Nginx-loaded folder" bash -c "! ls $ROOT/nginx/sites $ROOT/nginx/conf.d $ROOT/nginx/snippets | grep -q bak-4c"
  via GET /api/pppoe/areas 200 $NP "7. GET on Node" -H "$COOKIE"

  say "== 8. nginx -t rejects the change: everything is put back, no reload"
  mkdir -p "$ROOT/nowhere"
  PRE=$(sha "$SITE"); RL0=$(grep -c 'signal process started' "$ROOT/nginx/logs/error.log" 2>/dev/null)
  echo "PASANG" | NGINX_HTTP_CONF_DIR="$ROOT/nowhere" CUT apply | tail -3 | sed 's/^/     /'
  check "8. site restored, no marker, snippet removed" bash -c "test '$PRE' = '$(sha "$SITE")' && ! grep -q 'rust-cutover.sh' '$SITE' && test ! -e $ROOT/nginx/snippets/salfanet-rust-areas.conf"
  via GET /api/pppoe/areas 200 $NP "8. still served by Node, Nginx still healthy" -H "$COOKIE"
  rm -rf "$ROOT/nowhere"

  say "== 9. refusals"
  cp -p "$SITE" "$ROOT/site.keep"
  # a second server block with its own 'location /api/ {' line: the script must refuse (no way to know which one)
  printf 'server {\n    listen 127.0.0.1:8090;\n    location /api/ {\n        proxy_pass http://127.0.0.1:%s;\n    }\n}\n' $NP >> "$SITE"
  echo "PASANG" | CUT apply | tail -2 | sed 's/^/     /'
  check "9. two 'location /api/' lines: refused, no marker" bash -c "! grep -q 'rust-cutover.sh' '$SITE'"
  cp -p "$ROOT/site.keep" "$SITE"
  stop_rust
  echo "PASANG" | CUT apply | tail -2 | sed 's/^/     /'
  check "9. Rust down: refused, nothing written" bash -c "! grep -q 'rust-cutover.sh' '$SITE' && test \"\$(find $ROOT/nginx/conf.d $ROOT/nginx/snippets -type f | wc -l)\" = 0"
  start_rust

  say "== the application itself"
  say "application PM2 after: $(real_pm2)"
  check "g. application PM2 restart counters unchanged" test "$(real_pm2)" = "$REAL_PM2"
  check "g. /etc/nginx unchanged" test "$(nginx_sum)" = "$REAL_NGX_SUM"
  check "g. application nginx master pid unchanged" test "$(real_nginx_pid)" = "$REAL_NGX_PID"
  stop_all
  say "passed: $PASS  failed: $FAIL"
  [ "$FAIL" -eq 0 ]
}
if [ "${BASH_SOURCE[0]}" = "$0" ]; then main; fi
