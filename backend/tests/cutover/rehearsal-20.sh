#!/bin/bash
# Tahap 4D rehearsal: 20 rounds of `apply` and `rollback` of deploy/rust-cutover.sh against the separate test Nginx
# (same setup as cutover-scenarios.sh: real release binary from GitHub on the Rust side, stub on the Node side).
# For EVERY apply and EVERY rollback the upstream column of the Nginx log is read and compared with what it must be.
#
#   bash rehearsal-20.sh <tag> <sha256>      (run next to cutover-scenarios.sh, dev VM only)
#
# Per round: apply -> request at once (0 s after the script returned) -> request after 3 s (the checked one) ->
# 5 methods and 3 other paths -> [rounds 5/10/15/20: Rust stopped, GET must fall back, writes must not move] ->
# rollback (odd rounds plain, even rounds --purge) -> request at once -> request after 3 s -> byte-equal site.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
# shellcheck disable=SC1091
source "$HERE/cutover-scenarios.sh" "$@"
OUT=/opt/rust-staging/results-4d
ROUNDS=${ROUNDS:-20}
CUT0() { bash "$ROOT/app/deploy/rust-cutover.sh" "$@"; }

# upstream column of the last request: "<upstream_addr> <upstream_status>" from the path log when it was written,
# else from the main log (which is where a path without the include is logged)
which_log() { if [ -s "$ALOG" ]; then echo path; else echo main; fi; }
col() { # method path [curl args] -> sets LAST_CODE, LAST_UP, LAST_LOG
  req "$@"; LAST_LOG=$(which_log)
}
want_up() { echo "$LAST_UP" | grep -q "^127.0.0.1:$1\b"; }

rehearse() {
  local r rc fails=0 ap_imm ap_3s rb_imm rb_3s
  mkdir -p "$OUT"; : > "$OUT/rounds.tsv"
  printf 'round\tmode\tapply_rc\tapply_imm\tapply_3s\tHEAD\tPOST\tPUT\tDELETE\tOPTIONS\tother\tfallback\trollback_rc\trb_imm\trb_3s\tsite_equal\tverdict\n' | tee -a "$OUT/rounds.tsv"
  for r in $(seq 1 "$ROUNDS"); do
    local mode=plain verdict=PASS fb="-"; [ $((r % 2)) = 0 ] && mode=purge
    # ---- apply
    echo PASANG | CUT0 apply >"$OUT/apply-$r.out" 2>&1; rc=$?
    col GET /api/pppoe/areas -H "$COOKIE"; ap_imm="$LAST_CODE|$LAST_UP|$LAST_LOG"
    sleep 3
    col GET /api/pppoe/areas -H "$COOKIE"; ap_3s="$LAST_CODE|$LAST_UP|$LAST_LOG"
    local ap_ok=1
    [ "$rc" = 0 ] && [ "$LAST_CODE" = 200 ] && want_up $RP && [ "$LAST_LOG" = path ] || ap_ok=0
    local heads="" posts="" puts="" dels="" opts="" others=""
    col HEAD /api/pppoe/areas -I -H "$COOKIE"; heads="$LAST_CODE|$LAST_UP"; want_up $RP || ap_ok=0
    col POST /api/pppoe/areas -H "$COOKIE" -H 'content-type: application/json' -d '{}'; posts="$LAST_CODE|$LAST_UP"; want_up $NP || ap_ok=0
    col PUT /api/pppoe/areas -H "$COOKIE" -H 'content-type: application/json' -d '{}'; puts="$LAST_CODE|$LAST_UP"; want_up $NP || ap_ok=0
    col DELETE /api/pppoe/areas -H "$COOKIE"; dels="$LAST_CODE|$LAST_UP"; want_up $NP || ap_ok=0
    col OPTIONS /api/pppoe/areas -H "$COOKIE"; opts="$LAST_CODE|$LAST_UP"; want_up $NP || ap_ok=0
    local o1 o2 o3
    col GET /api/pppoe/areas/abc -H "$COOKIE"; want_up $NP && o1=ok || { o1=BAD; ap_ok=0; }
    col GET /api/pppoe/users -H "$COOKIE"; want_up $NP && o2=ok || { o2=BAD; ap_ok=0; }
    col GET /something; want_up $FP && o3=ok || { o3=BAD; ap_ok=0; }
    others="$o1,$o2,$o3"
    # ---- Rust down while applied (every fifth round): reads fall back, writes never move
    if [ $((r % 5)) = 0 ]; then
      stop_rust; : > "$ROOT/stub/node.log"
      col GET /api/pppoe/areas -H "$COOKIE"
      local chain="$LAST_UP"
      col POST /api/pppoe/areas -H "$COOKIE" -H 'content-type: application/json' -d '{}'
      local postup="$LAST_UP" npost; npost=$(grep -c '^POST' "$ROOT/stub/node.log")
      if echo "$chain" | grep -q "127.0.0.1:$RP, 127.0.0.1:$NP" && [ "$npost" = 1 ] && ! echo "$postup" | grep -q ":$RP"; then fb="ok($chain)"; else fb="BAD($chain / post:$postup x$npost)"; ap_ok=0; fi
    fi
    # ---- rollback
    local rbarg=""; [ "$mode" = purge ] && rbarg="--purge"
    CUT0 rollback $rbarg >"$OUT/rollback-$r.out" 2>&1; local rbrc=$?
    col GET /api/pppoe/areas -H "$COOKIE"; rb_imm="$LAST_CODE|$LAST_UP|$LAST_LOG"
    sleep 3
    col GET /api/pppoe/areas -H "$COOKIE"; rb_3s="$LAST_CODE|$LAST_UP|$LAST_LOG"
    local rb_ok=1
    [ "$rbrc" = 0 ] && [ "$LAST_CODE" = 200 ] && want_up $NP && [ "$LAST_LOG" = main ] || rb_ok=0
    col POST /api/pppoe/areas -H "$COOKIE" -H 'content-type: application/json' -d '{}'; want_up $NP || rb_ok=0
    local eq=yes; [ "$(sha "$SITE")" = "$ORIG" ] || { eq=NO; rb_ok=0; }
    if [ "$mode" = purge ]; then [ "$(find "$ROOT/nginx/conf.d" "$ROOT/nginx/snippets" -type f | wc -l)" = 0 ] || { eq="$eq,files-left"; rb_ok=0; }; fi
    # Rust back for the next round (and past Nginx's fail_timeout if it was stopped)
    if [ $((r % 5)) = 0 ]; then start_rust; sleep 11; fi
    [ $ap_ok = 1 ] && [ $rb_ok = 1 ] || { verdict=FAIL; fails=$((fails + 1)); }
    printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$r" "$mode" "$rc" "$ap_imm" "$ap_3s" "$heads" "$posts" "$puts" "$dels" "$opts" "$others" "$fb" "$rbrc" "$rb_imm" "$rb_3s" "$eq" "$verdict" | tee -a "$OUT/rounds.tsv"
  done
  echo "rounds: $ROUNDS  failed: $fails"
  return $fails
}

rehearsal_main() {
  [ -d "$ROOT" ] && { stop_all >/dev/null 2>&1; rm -rf "$ROOT"; }
  REAL_PM2=$(real_pm2); REAL_NGX_SUM=$(nginx_sum); REAL_NGX_PID=$(real_nginx_pid)
  say "application PM2 before: $REAL_PM2; application nginx pid: $REAL_NGX_PID; swap: $(free -m | awk 'NR==3{print $3" MB"}')"
  start_all
  TOKEN=$(cd "$SRC/backend-rust/compat" && COMPAT_FIXTURES=/opt/rust-staging/fixtures_k.json /usr/bin/node nginx-staging/mint-token.mjs 2)
  COOKIE="cookie: next-auth.session-token=$TOKEN"
  ORIG=$(sha "$SITE")
  rehearse; local rc=$?
  say "application PM2 after: $(real_pm2)"
  check "g. application PM2 restart counters unchanged" test "$(real_pm2)" = "$REAL_PM2"
  check "g. /etc/nginx unchanged" test "$(nginx_sum)" = "$REAL_NGX_SUM"
  check "g. application nginx master pid unchanged" test "$(real_nginx_pid)" = "$REAL_NGX_PID"
  stop_all
  say "swap at the end: $(free -m | awk 'NR==3{print $3" MB"}')"
  [ $rc = 0 ] && [ "$FAIL" = 0 ]
}
rehearsal_main
