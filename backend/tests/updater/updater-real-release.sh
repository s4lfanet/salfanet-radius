#!/bin/bash
# Optional Rust step of the web updater against the REAL published release (https://github.com/.../releases/download),
# no ALLOW_INSECURE, default ports (service 3002, trial 3902). Same isolation as updater-scenarios.sh (read its header):
# own PM2 daemon with dummy apps, local git remote, stubs for pnpm/npm/journalctl/node guard, three patches to the
# rendered script, host-editing scripts removed in a fixture commit. Dev VM only.
#
#   bash updater-real-release.sh <tag> <sha256 of the release binary> <older binary to use as "previous">
set -u
TAG=${1:?tag}; PIN=${2:?sha256}; OLDBIN=${3:?older binary}
ROOT=/opt/rust-staging/updreal
SRC=/opt/rust-staging/src
ROUTE_REL=backend/src/app/api/admin/system/changelog/route.ts
BASEURL=https://github.com/s4lfanet/salfanet-radius/releases/download
export PM2_HOME=$ROOT/pm2home
PASS=0; FAIL=0
say()  { echo "$*"; }
ok()   { PASS=$((PASS+1)); echo "ok   $*"; }
bad()  { FAIL=$((FAIL+1)); echo "FAIL $*"; }
check() { local l=$1; shift; if "$@"; then ok "$l"; else bad "$l"; fi; }
PM2LIST='let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).map(p=>p.name+":"+p.pm2_env.restart_time+":"+p.pm2_env.status).join(" ")))'
real_pm2()   { PM2_HOME=/root/.pm2 /usr/bin/pm2 jlist 2>/dev/null | /usr/bin/node -e "$PM2LIST"; }
test_pm2()   { PM2_HOME=$ROOT/pm2home /usr/bin/pm2 jlist 2>/dev/null | /usr/bin/node -e "$PM2LIST"; }
rust_online(){ test_pm2 | grep -q 'salfanet-rust:[0-9]*:online'; }
restarts()   { test_pm2 | tr ' ' '\n' | grep -v salfanet-rust | awk -F: '{n+=$2} END{print n+0}'; }
test_uptime(){ PM2_HOME=$ROOT/pm2home /usr/bin/pm2 jlist 2>/dev/null | /usr/bin/node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const p=JSON.parse(s).find(x=>x.name==="salfanet-rust");console.log(p?p.pm2_env.pm_uptime:"none")})'; }
http_code()  { /usr/bin/curl -s -o /dev/null -m 5 -w '%{http_code}' "$1"; }
phase()      { sed -n 's/.*"phase":"\([a-z]*\)".*/\1/p' "$ROOT/st/status.json"; }
sha()        { sha256sum "$1" | cut -d' ' -f1; }
nginx_sum()  { find /etc/nginx -type f -exec sha256sum {} + 2>/dev/null | sort | sha256sum | cut -d' ' -f1; }
rust_lines() { grep '\[rust\]' "$ROOT/st/update.log" | sed -E 's/^\[[0-9:]+\] //' | sed 's/^/     /'; }
BIN=$ROOT/app/backend-rust/bin/salfanet-api
dl_calls()   { grep -c "salfanet-api-x86_64-linux-musl" "$ROOT/calls.log"; }

setup() {
  PM2_HOME=$ROOT/pm2home /usr/bin/pm2 kill >/dev/null 2>&1
  rm -rf "$ROOT"; mkdir -p "$ROOT"/{stubs,pm2home}
  NEW_SHA=$(git -C "$SRC" rev-parse HEAD)
  cp "$SRC/$ROUTE_REL" "$ROOT/route.ts"
  git clone -q --bare "$SRC" "$ROOT/bare.git"
  git -C "$ROOT/bare.git" update-ref refs/heads/master "$NEW_SHA"
  git clone -q -b master "$ROOT/bare.git" "$ROOT/wc"
  ( cd "$ROOT/wc" && git rm -q deploy/fix-nginx-uploads.sh deploy/freeradius/fix-runtime-config.sh deploy/fix-pm2-limits.sh \
    && git -c user.email=t@t -c user.name=t commit -qm "fixture: host-editing scripts removed" && git push -q origin master ) >/dev/null 2>&1
  git clone -q -b master "$ROOT/bare.git" "$ROOT/app"
  mkdir -p "$ROOT/app/backend/.next" "$ROOT/app/frontend/.next" "$ROOT/st"
  echo built > "$ROOT/app/backend/.next/BUILD_ID"; echo built > "$ROOT/app/frontend/.next/BUILD_ID"
  cat > "$ROOT/app/dummy.js" <<'JS'
const p = process.env.PORT;
if (p) require('http').createServer((q, r) => r.end('ok')).listen(Number(p), '127.0.0.1'); else setInterval(() => {}, 1e6);
JS
  cat > "$ROOT/app/ecosystem.config.js" <<JS
const d = '$ROOT/app';
const app = (name, port) => ({ name, script: 'dummy.js', cwd: d, env: port ? { PORT: port } : {}, autorestart: true });
module.exports = { apps: [app('salfanet-frontend', 3910), app('salfanet-backend', 3911), app('salfanet-cron'), app('salfanet-wa')] };
JS
  local s=$ROOT/stubs
  for n in pnpm npm journalctl; do printf '#!/bin/bash\necho "%s $*" >> "%s/calls.log"\nexit 0\n' $n "$ROOT" > $s/$n; done
  printf '#!/bin/bash\ncase "$1" in /var/www/salfanet-radius/*) echo "node-guard skipped $1" >> "%s/calls.log"; exit 0;; esac\nexec /usr/bin/node "$@"\n' "$ROOT" > $s/node
  printf '#!/bin/bash\necho "curl $*" >> "%s/calls.log"\nexec /usr/bin/curl "$@"\n' "$ROOT" > $s/curl
  printf '#!/bin/bash\necho "pm2 $*" >> "%s/calls.log"\nexec /usr/bin/pm2 "$@"\n' "$ROOT" > $s/pm2
  chmod 755 $s/*
  ( cd "$ROOT/app" && PATH=$s:$PATH /usr/bin/pm2 start ecosystem.config.js >/dev/null 2>&1 ); sleep 2
  say "setup: master=$NEW_SHA; test PM2: $(test_pm2)"
}
write_env() { # <extra lines>
  ( set -a; . /opt/rust-staging/.env.k; set +a
    secret=$(/usr/bin/node -e 'console.log(JSON.parse(require("fs").readFileSync("/opt/rust-staging/fixtures_k.json")).secrets.nextauth)')
    umask 077
    { echo "DATABASE_URL=\"${DATABASE_URL_RUST:-${DATABASE_URL:-}}\""
      echo "NEXTAUTH_SECRET=\"$secret\""
      echo 'NEXTAUTH_URL="http://localhost:3910"'
      printf '%s\n' "$1"
    } > "$ROOT/app/backend/.env" )
}
pin() { # sha256 -- test copy only: committed in the local fixture remote, never pushed anywhere else
  ( cd "$ROOT/wc" && git pull -q origin master && printf 'tag=%s\nsha256=%s\n' "$TAG" "$1" > deploy/rust-backend.version \
    && git -c user.email=t@t -c user.name=t commit -qam "fixture: pin" && git push -q origin master ) >/dev/null 2>&1
}
run_update() { # [env assignments...]
  rm -rf "$ROOT/st"; mkdir -p "$ROOT/st"
  /usr/bin/node "$SRC/backend/tests/updater/render-updater.mjs" "$ROOT/route.ts" "$ROOT/app" "$ROOT/st" \
    | sed -e '/^source \/etc\/profile/d' -e 's#http://127.0.0.1:3001/#http://127.0.0.1:3911/#g' -e 's#http://127.0.0.1:3000/#http://127.0.0.1:3910/#g' > "$ROOT/run.sh"
  : > "$ROOT/calls.log"
  env -i HOME=/root PATH="$ROOT/stubs:/usr/local/bin:/usr/bin:/bin" PM2_HOME="$PM2_HOME" "$@" \
    strace -f -qq -e trace=connect -o "$ROOT/strace_$(date +%s%N).log" bash "$ROOT/run.sh" >/dev/null 2>&1
  return 0
}
man() { ( cd "$ROOT/app" && env -i HOME=/root PATH="$ROOT/stubs:/usr/local/bin:/usr/bin:/bin" PM2_HOME="$PM2_HOME" bash deploy/rust-backend.sh "$1" ) 2>&1 | sed 's/^/     /'; }
swapcheck() { local s; s=$(free -m | awk 'NR==3{print $3}'); [ "$s" -gt 1500 ] && { echo "swap $s MB > 1500: stop"; exit 3; }; }

main() {
  REAL_BEFORE=$(real_pm2); NGINX_BEFORE=$(nginx_sum)
  say "application PM2 before: $REAL_BEFORE"; say "swap used: $(free -m | awk 'NR==3{print $3" MB"}')"
  setup
  OLDSHA=$(sha "$OLDBIN")
  URLENV="RUST_BACKEND_RELEASES_URL=\"$BASEURL\""

  say "== 0. reference: normal update with the flag OFF (restart-counter increase of the four apps)"
  write_env ""; pin "$PIN"
  R0=$(restarts); run_update; DELTA_OFF=$(( $(restarts) - R0 ))
  check "0. update done" test "$(phase)" = done
  check "0. no [rust] line, no backend-rust/bin, no github request" bash -c "! grep -q '\[rust\]' '$ROOT/st/update.log' && test ! -e '$ROOT/app/backend-rust/bin' && ! grep -q github '$ROOT/calls.log'"
  say "     increase with the flag OFF: +$DELTA_OFF"
  swapcheck

  say "== 1. flag ON, real release over an older binary (also the 'previous' for the rollback test)"
  mkdir -p "$ROOT/app/backend-rust/bin"; cp "$OLDBIN" "$BIN"; chmod 755 "$BIN"
  write_env "RUST_BACKEND_ENABLED=true
$URLENV"
  N0=$(nginx_sum); R0=$(restarts)
  run_update
  DELTA_ON=$(( $(restarts) - R0 ))
  rust_lines
  check "1. update done" test "$(phase)" = done
  check "1. downloaded from github.com by https" bash -c "grep -q 'curl .*https://github.com/s4lfanet/salfanet-radius/releases/download/$TAG/salfanet-api-x86_64-linux-musl' '$ROOT/calls.log'"
  say "     curl line: $(grep 'salfanet-api-x86_64' "$ROOT/calls.log" | head -1 | cut -c1-200)"
  say "     connect() to :443 in this run: $(grep -c "htons(443)" "$(ls -t $ROOT/strace_*.log | head -1)")"
  check "1. installed binary sha256 = the pin" test "$(sha "$BIN")" = "$PIN"
  check "1. --version names the release commit" bash -c "'$BIN' --version | tee /dev/stderr | grep -q 5a12b397"
  check "1. previous binary kept" test "$(sha "$BIN.prev")" = "$OLDSHA"
  check "1. salfanet-rust online in PM2 (own daemon)" rust_online
  check "1. /health 200 on 127.0.0.1:3002" test "$(http_code http://127.0.0.1:3002/health)" = 200
  say "     listening: $(ss -ltn | grep -E ':(3002|3902|391[01]) ' | awk '{print $4}' | tr '\n' ' ')"
  check "1. loopback only (3002), trial port 3902 closed" bash -c "ss -ltn | grep -q '127.0.0.1:3002 ' && ! ss -ltn | grep -E '(0\.0\.0\.0|\*|\[::\]):3002 ' && ! ss -ltn | grep -q ':3902 '"
  say "     restart-counter increase of the four apps: flag ON +$DELTA_ON, flag OFF +$DELTA_OFF"
  check "1. the Rust step adds no restart to the four apps" test "$DELTA_ON" = "$DELTA_OFF"
  check "1. /etc/nginx unchanged" test "$(nginx_sum)" = "$N0"
  check "1. root ecosystem.config.js not edited" bash -c "! grep -q salfanet-rust '$ROOT/app/ecosystem.config.js'"
  check "1. no listener other than loopback for Rust, no request through Nginx (not routed)" bash -c "! ss -ltnp | grep -E ':(3002|3902) ' | grep -vq '127.0.0.1'"
  swapcheck

  say "== 2. second update in a row (no download, no restart)"
  UP=$(test_uptime)
  run_update; rust_lines
  check "2. update done" test "$(phase)" = done
  check "2. no download of the release" test "$(dl_calls)" = 0
  check "2. salfanet-rust not restarted" test "$(test_uptime)" = "$UP"

  say "== 3. manual rollback in one command"
  man rollback
  check "3. binary is the previous one" test "$(sha "$BIN")" = "$OLDSHA"
  check "3. healthy after rollback" test "$(http_code http://127.0.0.1:3002/health)" = 200
  man status
  swapcheck

  say "== 4. wrong sha256 pinned"
  pin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
  run_update; rust_lines
  check "4. update done" test "$(phase)" = done
  check "4. refused, binary unchanged" test "$(sha "$BIN")" = "$OLDSHA"
  check "4. service still healthy" test "$(http_code http://127.0.0.1:3002/health)" = 200

  say "== 5. no network (name does not resolve)"
  pin "$PIN"
  write_env "RUST_BACKEND_ENABLED=true
RUST_BACKEND_RELEASES_URL=\"https://github.invalid/releases/download\""
  run_update; rust_lines
  check "5. update done" test "$(phase)" = done
  check "5. binary unchanged, service healthy" bash -c "test \"$(sha "$BIN")\" = \"$OLDSHA\" && test \"$(http_code http://127.0.0.1:3002/health)\" = 200"

  say "== 6. http source is refused"
  write_env "RUST_BACKEND_ENABLED=true
RUST_BACKEND_RELEASES_URL=\"http://github.com/s4lfanet/salfanet-radius/releases/download\""
  run_update; rust_lines
  check "6. refused, no download" bash -c "test \"$(phase)\" = done && test \"$(dl_calls)\" = 0 && test \"$(sha "$BIN")\" = \"$OLDSHA\""

  say "== 7. recovery: correct source again installs the release again"
  write_env "RUST_BACKEND_ENABLED=true
$URLENV"
  run_update; rust_lines
  check "7. release installed again, healthy" bash -c "test \"$(sha "$BIN")\" = \"$PIN\" && test \"$(http_code http://127.0.0.1:3002/health)\" = 200"

  say "application PM2 after:  $(real_pm2)"
  check "g. application PM2 restart counters unchanged" test "$(real_pm2)" = "$REAL_BEFORE"
  check "g. application nginx files unchanged" test "$(nginx_sum)" = "$NGINX_BEFORE"
  check "g. no connect() to 6379" bash -c "! grep -q htons.6379. $ROOT/strace_*.log"
  PM2_HOME=$ROOT/pm2home /usr/bin/pm2 kill >/dev/null 2>&1
  say "passed: $PASS  failed: $FAIL"
  [ "$FAIL" -eq 0 ]
}
main
