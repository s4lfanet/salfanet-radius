#!/bin/bash
# Cutover GET /api/pppoe/areas ke backend Rust (docs/rust-migration/27). Dijalankan oleh Tian, tidak pernah oleh updater.
#
#   bash deploy/rust-cutover.sh preflight   hanya membaca: biner, pin, kesehatan, versi MySQL, jumlah area, nginx -t, disk
#   bash deploy/rust-cutover.sh apply       memasang include, nginx -t, reload (minta konfirmasi; tidak jadi bila nginx -t gagal)
#   bash deploy/rust-cutover.sh status      apa yang terpasang sekarang (hanya membaca)
#   bash deploy/rust-cutover.sh rollback    mencabut include, nginx -t, reload (--purge juga menghapus dua berkas konfigurasi)
#
# Yang disentuh: HANYA berkas situs Nginx (satu baris include bertanda), dua berkas konfigurasi di conf.d dan snippets,
# dan reload Nginx. Tidak menyentuh PM2 aplikasi (hanya membaca `pm2 jlist` di preflight), Redis, database (hanya
# SELECT di preflight), FreeRADIUS, atau Nginx lain. Aman dijalankan ulang (idempoten).
#
# Pengaturan (lingkungan; bawaan untuk server produksi):
#   NGINX_SITE            /etc/nginx/sites-available/salfanet
#   NGINX_HTTP_CONF_DIR   /etc/nginx/conf.d
#   NGINX_SNIPPETS_DIR    /etc/nginx/snippets
#   NGINX_CMD             nginx          (instans uji: "nginx -p /opt/x -c /opt/x/conf/nginx.conf")
#   RUST_PORT / NODE_PORT 3002 (atau RUST_BACKEND_PORT di backend/.env) / 3001
#   NGINX_BACKUP_DIR      /var/backups/salfanet-rust-cutover (cadangan situs; SENGAJA di luar folder yang dimuat Nginx,
#                         karena salinan yang tertinggal di sebelah situs ikut dimuat sebagai server kedua)
#   NGINX_LOG_DIR         /var/log/nginx (folder log khusus salfanet-areas.log)
#   LOCAL_URL             alamat situs untuk pemeriksaan sesudah reload (opsional), mis. http://127.0.0.1:8080

APP_DIR="${APP_DIR:-$(cd "$(dirname "$0")/.." && pwd)}"
export APP_DIR
source "$APP_DIR/deploy/update-lib.sh"

SITE="${NGINX_SITE:-/etc/nginx/sites-available/salfanet}"
HTTP_DIR="${NGINX_HTTP_CONF_DIR:-/etc/nginx/conf.d}"
SNIP_DIR="${NGINX_SNIPPETS_DIR:-/etc/nginx/snippets}"
NGX="${NGINX_CMD:-nginx}"
EXAMPLE="$APP_DIR/deploy/nginx/rust-areas-get.conf.example"
HTTP_FILE="$HTTP_DIR/salfanet-rust-areas-http.conf"
SNIP_FILE="$SNIP_DIR/salfanet-rust-areas.conf"
MARK="# salfanet-rust-areas (rust-cutover.sh)"
INCLUDE_LINE="include $SNIP_FILE; $MARK"
LOG_DIR="${NGINX_LOG_DIR:-/var/log/nginx}"
BACKUP_DIR="${NGINX_BACKUP_DIR:-/var/backups/salfanet-rust-cutover}"
RPORT="${RUST_PORT:-$(rust_port)}"
NPORT="${NODE_PORT:-3001}"
FAILS=0

say()  { printf '%s\n' "$*"; }
okk()  { printf 'OK       %s\n' "$*"; }
warn() { printf 'PERINGATAN %s\n' "$*"; }
bad()  { printf 'GAGAL    %s\n' "$*"; FAILS=$((FAILS + 1)); }

# Bagian contoh (antara penanda), dengan port disesuaikan.
part() { # http|server
  awk -v b="#--- begin $1 ---" -v e="#--- end $1 ---" '$0==b{p=1;next} $0==e{p=0} p' "$EXAMPLE" \
    | sed -e "s#127\.0\.0\.1:3002#127.0.0.1:$RPORT#g" -e "s#127\.0\.0\.1:3001#127.0.0.1:$NPORT#g" -e "s#/var/log/nginx/#$LOG_DIR/#g"
}
render_http()   { printf '# Dipasang oleh deploy/rust-cutover.sh; sumber: deploy/nginx/rust-areas-get.conf.example\n'; part http; }
render_server() { printf '# Dipasang oleh deploy/rust-cutover.sh; sumber: deploy/nginx/rust-areas-get.conf.example\n'; part server; }

site_has_include() { grep -qF "$MARK" "$SITE" 2>/dev/null; }
files_current() {
  [ -f "$HTTP_FILE" ] && [ -f "$SNIP_FILE" ] && [ "$(render_http)" = "$(cat "$HTTP_FILE")" ] && [ "$(render_server)" = "$(cat "$SNIP_FILE")" ]
}
nginx_test() { $NGX -t >/dev/null 2>"${TMPERR:-/dev/null}"; }
reload_nginx() { $NGX -s reload; }
rust_ok() { curl -fsS -m 3 -o /dev/null "http://127.0.0.1:$RPORT/$1" 2>/dev/null; }

# Satu SELECT hanya-baca lewat klien mysql; kata sandi hanya di berkas sementara mode 600 yang langsung dihapus.
db_query() {
  command -v mysql >/dev/null 2>&1 || return 2
  command -v node >/dev/null 2>&1 || return 2
  local cnf db out rc
  cnf=$(umask 077; mktemp) || return 2
  db=$(ENVF="$APP_DIR/backend/.env" CNF="$cnf" node -e '
    const fs = require("fs");
    const m = fs.readFileSync(process.env.ENVF, "utf8").split(/\r?\n/).map(l => l.match(/^DATABASE_URL=(.*)$/)).filter(Boolean).pop();
    if (!m) process.exit(3);
    const u = new URL(m[1].replace(/^["\x27]|["\x27]$/g, ""));
    const q = s => "\"" + decodeURIComponent(s).replace(/\\/g, "\\\\").replace(/"/g, "\\\"") + "\"";
    fs.writeFileSync(process.env.CNF, "[client]\nuser=" + q(u.username) + "\npassword=" + q(u.password) + "\nhost=" + u.hostname + "\nport=" + (u.port || 3306) + "\n");
    process.stdout.write(u.pathname.replace(/^\//, ""));
  ' 2>/dev/null); rc=$?
  if [ $rc -ne 0 ] || [ -z "$db" ]; then rm -f "$cnf"; return 3; fi
  out=$(mysql --defaults-extra-file="$cnf" -N -B -e "$1" "$db" 2>/dev/null); rc=$?
  rm -f "$cnf"
  [ $rc -eq 0 ] || return 4
  printf '%s' "$out"
}

cmd_preflight() {
  say "== preflight cutover GET /api/pppoe/areas (hanya membaca; tidak mengubah apa pun)"
  local dir bin pinsha cur v n
  dir=$(rust_dir); bin="$dir/salfanet-api"

  if [ -x "$bin" ]; then okk "biner terpasang: $("$bin" --version 2>/dev/null) $(sed -n 's/^tag=//p' "$dir/VERSION" 2>/dev/null)"; else bad "biner Rust belum terpasang di $bin"; fi
  if rust_pinned; then
    okk "versi dipin di git: $RUST_TAG"
    if [ -x "$bin" ]; then
      cur=$(rust_sha256 "$bin")
      [ "$cur" = "$RUST_SHA" ] && okk "sha256 terpasang = pin" || bad "sha256 terpasang ($cur) berbeda dari pin ($RUST_SHA)"
    fi
  else
    bad "belum ada versi yang dipin di deploy/rust-backend.version"
  fi
  rust_ok health && okk "Rust menjawab /health di 127.0.0.1:$RPORT" || bad "Rust tidak menjawab /health di 127.0.0.1:$RPORT"
  rust_ok ready && okk "Rust menjawab /ready (database terjangkau)" || bad "Rust tidak siap (/ready)"
  if command -v ss >/dev/null 2>&1; then
    if ss -ltn 2>/dev/null | awk '{print $4}' | grep -Eq "^(0\.0\.0\.0|\*|\[::\]):$RPORT\$"; then bad "port $RPORT terbuka di semua alamat (harus hanya 127.0.0.1)"
    else ss -ltn 2>/dev/null | awk '{print $4}' | grep -q "^127\.0\.0\.1:$RPORT\$" && okk "port $RPORT hanya di 127.0.0.1" || warn "port $RPORT tidak terlihat mendengarkan"; fi
  else
    warn "ss tidak ada: pengikatan loopback tidak diperiksa"
  fi
  if v=$(db_query "SELECT VERSION()"); then
    okk "versi database: $v"
    n=$(db_query "SELECT COUNT(*) FROM pppoe_areas") && okk "baris pppoe_areas: $n" || warn "jumlah baris pppoe_areas tidak terbaca"
  else
    warn "versi database dan jumlah area tidak bisa dibaca (klien mysql, node, atau DATABASE_URL di backend/.env tidak tersedia)"
  fi

  if [ -f "$SITE" ]; then
    okk "situs Nginx: $SITE"
    n=$(grep -cE '^[[:space:]]*location /api/ \{' "$SITE")
    [ "$n" = 1 ] && okk "tepat satu 'location /api/ {' sebagai titik pasang" || bad "ditemukan $n baris 'location /api/ {' (harus tepat 1); apply menolak"
    site_has_include && okk "include sudah terpasang" || okk "include belum terpasang (keadaan awal)"
  else
    bad "situs Nginx tidak ada: $SITE"
  fi
  case "$BACKUP_DIR/" in "$(dirname "$SITE")/"*|"$HTTP_DIR/"*|"$SNIP_DIR/"*) bad "folder cadangan $BACKUP_DIR berada di folder konfigurasi Nginx; pindahkan (NGINX_BACKUP_DIR)";; *) okk "cadangan disimpan di $BACKUP_DIR (di luar folder konfigurasi)";; esac
  [ -f "$EXAMPLE" ] && okk "contoh konfigurasi ada" || bad "contoh konfigurasi tidak ada: $EXAMPLE"
  tmperr=$(mktemp); if TMPERR=$tmperr nginx_test; then okk "nginx -t lulus (konfigurasi saat ini)"; else bad "nginx -t gagal pada konfigurasi saat ini: $(tr "\n" " " < "$tmperr" | cut -c1-200)"; fi
  rm -f "${tmperr:-}" 2>/dev/null

  local avail
  avail=$(df -Pm "$APP_DIR" 2>/dev/null | awk 'NR==2{print $4}')
  if [ -n "$avail" ]; then [ "$avail" -ge 500 ] && okk "disk bebas ${avail} MB" || bad "disk bebas hanya ${avail} MB"; fi
  command -v free >/dev/null 2>&1 && say "info     memori: $(free -m | awk 'NR==2{print "bebas+cache "$7" MB"} NR==3{print "swap terpakai "$3" MB"}' | tr '\n' ' ')"
  if command -v pm2 >/dev/null 2>&1 && command -v node >/dev/null 2>&1; then
    say "info     PM2 (catat sebagai garis dasar): $(pm2 jlist 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{console.log(JSON.parse(s).map(p=>p.name+":"+p.pm2_env.restart_time).join(" "))}catch(e){console.log("tidak terbaca")}})')"
  fi
  if [ "$FAILS" -gt 0 ]; then say "== preflight: $FAILS GAGAL; apply tidak boleh dijalankan"; return 1; fi
  say "== preflight: semua syarat terpenuhi"
}

cmd_status() {
  say "situs:      $SITE"
  site_has_include && say "include:    TERPASANG (GET/HEAD /api/pppoe/areas -> Rust 127.0.0.1:$RPORT, cadangan Node 127.0.0.1:$NPORT)" || say "include:    tidak terpasang (semua ke Node)"
  [ -f "$HTTP_FILE" ] && say "berkas http: ada ($HTTP_FILE)" || say "berkas http: tidak ada"
  [ -f "$SNIP_FILE" ] && say "berkas loc:  ada ($SNIP_FILE)" || say "berkas loc:  tidak ada"
  if files_current; then say "isi:        sama dengan contoh di repo"; elif [ -f "$HTTP_FILE" ] || [ -f "$SNIP_FILE" ]; then say "isi:        BEDA dari contoh di repo"; fi
  tmperr=$(mktemp); if TMPERR=$tmperr nginx_test; then say "nginx -t:   lulus"; else say "nginx -t:   GAGAL: $(tr "\n" " " < "$tmperr" | cut -c1-200)"; fi
  rm -f "${tmperr:-}" 2>/dev/null
  rust_ok health && say "rust:       sehat di 127.0.0.1:$RPORT" || say "rust:       tidak menjawab di 127.0.0.1:$RPORT"
}

cmd_apply() {
  say "== apply: rencana (belum dilakukan apa pun)"
  say "   1. salin situs $SITE -> $BACKUP_DIR/salfanet.bak-4c-<waktu> (di luar folder yang dimuat Nginx)"
  say "   2. tulis $HTTP_FILE dan $SNIP_FILE (sumber: contoh di repo, port Rust $RPORT, Node $NPORT)"
  say "   3. sisipkan SATU baris di situs, sebelum 'location /api/ {':  $INCLUDE_LINE"
  say "   4. nginx -t; bila gagal, situs dikembalikan dan tidak ada reload"
  say "   5. $NGX -s reload (bukan restart)"
  say "   Tidak menyentuh PM2, Redis, database, FreeRADIUS."
  if site_has_include && files_current && nginx_test; then say "Sudah terpasang dan konfigurasi sama: tidak ada yang dilakukan."; return 0; fi
  if ! rust_ok health || ! rust_ok ready; then say "BATAL: Rust tidak sehat di 127.0.0.1:$RPORT (jalankan preflight)."; return 1; fi
  if ! rust_pinned; then say "BATAL: belum ada versi yang dipin (jalankan preflight)."; return 1; fi
  [ -f "$SITE" ] || { say "BATAL: situs Nginx tidak ada: $SITE"; return 1; }
  [ "$(grep -cE '^[[:space:]]*location /api/ \{' "$SITE")" = 1 ] || { say "BATAL: situs harus punya tepat satu 'location /api/ {'."; return 1; }
  [ -d "$HTTP_DIR" ] && [ -d "$SNIP_DIR" ] || { say "BATAL: folder $HTTP_DIR atau $SNIP_DIR tidak ada."; return 1; }
  printf 'Ketik PASANG untuk melanjutkan: '
  local ans; read -r ans
  [ "$ans" = "PASANG" ] || { say "Dibatalkan: tidak ada yang diubah."; return 1; }

  local bak="$BACKUP_DIR/salfanet.bak-4c-$(date +%Y%m%d-%H%M%S)" hbak="" sbak="" err
  mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR" || { say "BATAL: folder cadangan $BACKUP_DIR tidak bisa dibuat."; return 1; }
  cp -p "$SITE" "$bak" || { say "BATAL: gagal menyalin situs."; return 1; }
  [ -f "$HTTP_FILE" ] && { hbak=$(mktemp); cp -p "$HTTP_FILE" "$hbak"; }
  [ -f "$SNIP_FILE" ] && { sbak=$(mktemp); cp -p "$SNIP_FILE" "$sbak"; }
  render_http > "$HTTP_FILE" && render_server > "$SNIP_FILE" || { say "BATAL: gagal menulis berkas konfigurasi."; return 1; }
  if ! site_has_include; then
    awk -v inc="$INCLUDE_LINE" '
      !done && /^[[:space:]]*location \/api\/ \{/ { match($0, /^[[:space:]]*/); print substr($0, 1, RLENGTH) inc; done = 1 }
      { print }' "$bak" > "$SITE"
  fi
  err=$(mktemp)
  if TMPERR=$err nginx_test; then
    reload_nginx && say "OK: include terpasang dan Nginx dimuat ulang. Cadangan situs: $bak" || { say "GAGAL reload; jalankan rollback."; rm -f "$err" "$hbak" "$sbak"; return 1; }
    rm -f "$err" "$hbak" "$sbak"
    say "Cabut dengan: bash deploy/rust-cutover.sh rollback"
  else
    say "GAGAL: nginx -t menolak konfigurasi baru ($(tr '\n' ' ' < "$err" | cut -c1-240)); mengembalikan berkas lama, tidak ada reload."
    cp -p "$bak" "$SITE"
    if [ -n "$hbak" ]; then cp -p "$hbak" "$HTTP_FILE"; else rm -f "$HTTP_FILE"; fi
    if [ -n "$sbak" ]; then cp -p "$sbak" "$SNIP_FILE"; else rm -f "$SNIP_FILE"; fi
    rm -f "$err" "$hbak" "$sbak"
    return 1
  fi
  if [ -n "${LOCAL_URL:-}" ]; then
    curl -s -o /dev/null -m 5 -w "pemeriksaan sesudah reload: GET ${LOCAL_URL%/}/api/pppoe/areas -> HTTP %{http_code}\n" "${LOCAL_URL%/}/api/pppoe/areas"
  fi
}

cmd_rollback() {
  local purge=0; [ "${1:-}" = "--purge" ] && purge=1
  say "== rollback: rencana"
  say "   1. hapus baris bertanda '$MARK' dari $SITE"
  say "   2. nginx -t; $NGX -s reload"
  [ $purge = 1 ] && say "   3. hapus $HTTP_FILE dan $SNIP_FILE" || say "   (dua berkas konfigurasi dibiarkan, tidak berbahaya tanpa include; --purge untuk menghapus)"
  if site_has_include; then
    local bak="$BACKUP_DIR/salfanet.bak-4c-rollback-$(date +%Y%m%d-%H%M%S)" err
    mkdir -p "$BACKUP_DIR" && chmod 700 "$BACKUP_DIR" || { say "BATAL: folder cadangan $BACKUP_DIR tidak bisa dibuat."; return 1; }
    cp -p "$SITE" "$bak" || { say "BATAL: gagal menyalin situs."; return 1; }
    grep -vF "$MARK" "$bak" > "$SITE"
    err=$(mktemp)
    if TMPERR=$err nginx_test; then
      reload_nginx && say "OK: include dicabut dan Nginx dimuat ulang." || { say "GAGAL reload."; rm -f "$err"; return 1; }
    else
      say "GAGAL: nginx -t menolak ($(tr '\n' ' ' < "$err" | cut -c1-240)); situs dikembalikan seperti sebelum rollback."
      cp -p "$bak" "$SITE"; rm -f "$err"; return 1
    fi
    rm -f "$err"
  else
    say "Include tidak terpasang: tidak ada yang dicabut."
  fi
  if [ $purge = 1 ]; then rm -f "$HTTP_FILE" "$SNIP_FILE"; say "Dua berkas konfigurasi dihapus."; fi
  say "Sesudah rollback produksi: redis-cli -p 6379 DEL pppoe:areas (doc 25 bagian 3.5), dijalankan Tian."
  if [ -n "${LOCAL_URL:-}" ]; then
    curl -s -o /dev/null -m 5 -w "pemeriksaan sesudah reload: GET ${LOCAL_URL%/}/api/pppoe/areas -> HTTP %{http_code}\n" "${LOCAL_URL%/}/api/pppoe/areas"
  fi
}

case "${1:-}" in
  preflight) cmd_preflight ;;
  apply)     cmd_apply ;;
  status)    cmd_status ;;
  rollback)  shift; cmd_rollback "$@" ;;
  *) echo "usage: $0 preflight|apply|status|rollback [--purge]" >&2; exit 2 ;;
esac
