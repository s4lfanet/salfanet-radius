#!/bin/bash
# Pembantu rollback untuk pembaruan sistem (dipakai skrip updater di
# backend/src/app/api/admin/system/changelog/route.ts, lewat `source`).
#
# Cara kerja:
#   backup_builds    salin .next backend dan frontend ke .next.prev sebelum build
#   restore_builds   kembalikan .next dari .next.prev (build gagal atau aplikasi tidak sehat)
#   discard_backups  hapus .next.prev setelah update terbukti sehat
#   wait_healthy     tunggu semua URL menjawab 2xx/3xx, batas WAIT_HEALTHY_TIMEOUT detik
#
# Membutuhkan APP_DIR. Database tidak ikut dipulihkan (prisma db push bersifat aditif).

UPDATE_APPS="backend frontend"

backup_builds() {
  local app
  for app in $UPDATE_APPS; do
    rm -rf "$APP_DIR/$app/.next.prev"
    if [ -d "$APP_DIR/$app/.next" ]; then
      if ! cp -a "$APP_DIR/$app/.next" "$APP_DIR/$app/.next.prev"; then
        rm -rf "$APP_DIR/$app/.next.prev"
        return 1
      fi
      rm -rf "$APP_DIR/$app/.next.prev/cache"
    fi
  done
  return 0
}

restore_builds() {
  local app restored=1
  for app in $UPDATE_APPS; do
    if [ -d "$APP_DIR/$app/.next.prev" ]; then
      rm -rf "$APP_DIR/$app/.next"
      mv "$APP_DIR/$app/.next.prev" "$APP_DIR/$app/.next" && restored=0
    fi
  done
  return $restored
}

discard_backups() {
  local app
  for app in $UPDATE_APPS; do
    rm -rf "$APP_DIR/$app/.next.prev"
  done
  return 0
}

wait_healthy() {
  local timeout="${WAIT_HEALTHY_TIMEOUT:-90}" url code waited
  for url in "$@"; do
    waited=0
    while true; do
      code=$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$url" 2>/dev/null)
      if [ "${code:-000}" -ge 200 ] && [ "${code:-000}" -lt 400 ]; then
        break
      fi
      if [ "$waited" -ge "$timeout" ]; then
        return 1
      fi
      sleep 3
      waited=$((waited + 3))
    done
  done
  return 0
}

# ─── Backend Rust (opsional, mati secara bawaan) ─────────────────────────────
# Dipanggil updater lewat rust_update_step setelah aplikasi terbukti sehat. Tidak pernah membuat update gagal dan tidak
# memicu rollback build Next. Tidak membangun apa pun di server: hanya mengunduh biner rilis statis, memeriksa sha256
# yang dipin di git (deploy/rust-backend.version), mengujinya di port sementara, lalu menukarnya secara atomik.
# Tidak mengubah Nginx dan tidak mengalihkan trafik; hanya menjalankan layanan PM2 `salfanet-rust` di loopback.
#
# Pengaturan (backend/.env, atau lingkungan; semua opsional kecuali yang bertanda *):
#   RUST_BACKEND_ENABLED       true|false, bawaan false. Selama bukan true, fungsi di bawah hanya memeriksa ini.
#   RUST_BACKEND_RELEASES_URL* alamat dasar rilis, tanpa tag: <url>/<tag>/salfanet-api-x86_64-linux-musl (harus https)
#   RUST_BACKEND_PORT          bawaan 3002 (hanya 127.0.0.1)
#   RUST_BACKEND_TEST_PORT     bawaan 3902, port sementara untuk uji sebelum biner dipakai
#   RUST_BACKEND_DIR           bawaan $APP_DIR/backend-rust/bin
#   RUST_BACKEND_HEALTH_TIMEOUT detik menunggu /health, bawaan 30
#
# Kode keluar install_rust_binary: 0 terpasang atau sudah mutakhir; 10 platform tidak didukung; 11 belum dikonfigurasi
# atau belum ada versi yang dipin; 12 unduhan gagal; 13 sha256 tidak cocok; 14 --version gagal; 15 uji di port sementara
# gagal; 16 galat berkas atau port dipakai proses lain.

RUST_ASSET="salfanet-api-x86_64-linux-musl"
RUST_INSTALLED_NEW=0

# Lingkungan lebih dulu (untuk uji), lalu backend/.env.
rust_env_value() {
  local name="$1" v
  v="${!name:-}"
  if [ -z "$v" ]; then
    v=$(sed -n "s/^${name}=//p" "$APP_DIR/backend/.env" 2>/dev/null | tail -1 | tr -d '"' | tr -d "'" | tr -d '\r')
  fi
  printf '%s' "$v"
}

rust_enabled() {
  case "$(rust_env_value RUST_BACKEND_ENABLED | tr 'A-Z' 'a-z')" in
    true|1|yes|on) return 0 ;;
    *) return 1 ;;
  esac
}

rust_dir() { printf '%s' "${RUST_BACKEND_DIR:-$APP_DIR/backend-rust/bin}"; }

rust_valid_port() {
  case "$1" in ''|*[!0-9]*) return 1 ;; esac
  [ "$1" -ge 1024 ] && [ "$1" -le 65535 ]
}

rust_port() {
  local p
  p=$(rust_env_value RUST_BACKEND_PORT)
  printf '%s' "${p:-3002}"
}

rust_test_port() {
  local p
  p=$(rust_env_value RUST_BACKEND_TEST_PORT)
  printf '%s' "${p:-3902}"
}

rust_sha256() {
  if command -v sha256sum >/dev/null 2>&1; then
    sha256sum "$1" | cut -d' ' -f1
  else
    shasum -a 256 "$1" | cut -d' ' -f1
  fi
}

# Versi yang dipin di git: tag rilis dan sha256 biner. Mengisi RUST_TAG dan RUST_SHA.
rust_pinned() {
  RUST_TAG=""; RUST_SHA=""
  local f="$APP_DIR/deploy/rust-backend.version"
  [ -f "$f" ] || return 1
  RUST_TAG=$(sed -n 's/^tag=//p' "$f" | tail -1 | tr -d ' \r')
  RUST_SHA=$(sed -n 's/^sha256=//p' "$f" | tail -1 | tr -d ' \r' | tr 'A-F' 'a-f')
  printf '%s' "$RUST_TAG" | grep -Eq '^[A-Za-z0-9._-]+$' || return 1
  printf '%s' "$RUST_SHA" | grep -Eq '^[0-9a-f]{64}$' || return 1
  return 0
}

# Port bebas di loopback? (tanpa ss: coba sambung)
rust_port_busy() {
  (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null
}

# Jalankan biner di port sementara lewat pembungkus yang sama dengan PM2, tunggu /health, lalu matikan.
rust_smoke_test() {
  local bin="$1" tp pid ok=1
  tp=$(rust_test_port)
  rust_valid_port "$tp" || { echo "[rust] RUST_BACKEND_TEST_PORT tidak valid"; return 15; }
  if rust_port_busy "$tp"; then echo "[rust] port uji $tp dipakai proses lain"; return 15; fi
  RUST_API_BIND="127.0.0.1:$tp" RUST_BACKEND_BIN="$bin" APP_DIR="$APP_DIR" \
    bash "$APP_DIR/deploy/rust-run.sh" >/dev/null 2>&1 &
  pid=$!
  WAIT_HEALTHY_TIMEOUT="${RUST_BACKEND_HEALTH_TIMEOUT:-30}" wait_healthy "http://127.0.0.1:$tp/health" && ok=0
  kill "$pid" 2>/dev/null; wait "$pid" 2>/dev/null
  [ "$ok" -eq 0 ] || return 15
  return 0
}

# Sehat = layanan loopback menjawab /health. Tidak membutuhkan Nginx.
rust_healthy() {
  WAIT_HEALTHY_TIMEOUT="${RUST_BACKEND_HEALTH_TIMEOUT:-30}" wait_healthy "http://127.0.0.1:$(rust_port)/health"
}

# Memulai atau memuat ulang HANYA layanan salfanet-rust. Tidak menyentuh proses PM2 lain.
rust_pm2_apply() {
  command -v pm2 >/dev/null 2>&1 || return 1
  local cfg="$APP_DIR/deploy/ecosystem.rust.config.js"
  [ -f "$cfg" ] || return 1
  if pm2 describe salfanet-rust >/dev/null 2>&1; then
    APP_DIR="$APP_DIR" pm2 reload "$cfg" --only salfanet-rust --update-env \
      || APP_DIR="$APP_DIR" pm2 restart "$cfg" --only salfanet-rust --update-env || return 1
  else
    APP_DIR="$APP_DIR" pm2 start "$cfg" --only salfanet-rust || return 1
  fi
  pm2 save >/dev/null 2>&1
  return 0
}

install_rust_binary() {
  RUST_INSTALLED_NEW=0
  local dir new base url got
  if [ "$(uname -s 2>/dev/null)" != "Linux" ] || [ "$(uname -m 2>/dev/null)" != "x86_64" ]; then
    echo "[rust] platform $(uname -s 2>/dev/null) $(uname -m 2>/dev/null) tidak didukung: hanya Linux x86_64"
    return 10
  fi
  if ! rust_pinned; then
    echo "[rust] deploy/rust-backend.version belum berisi tag dan sha256 yang valid: tidak ada versi untuk dipasang"
    return 11
  fi
  rust_valid_port "$(rust_port)" || { echo "[rust] RUST_BACKEND_PORT tidak valid"; return 16; }
  dir=$(rust_dir)
  # Sudah mutakhir: tanpa jaringan sama sekali.
  if [ -x "$dir/salfanet-api" ] && [ "$(rust_sha256 "$dir/salfanet-api")" = "$RUST_SHA" ]; then
    echo "[rust] biner $RUST_TAG sudah terpasang"
    return 0
  fi
  base=$(rust_env_value RUST_BACKEND_RELEASES_URL)
  base="${base%/}"
  if [ -z "$base" ]; then
    echo "[rust] RUST_BACKEND_RELEASES_URL belum diisi: tidak ada sumber unduhan"
    return 11
  fi
  case "$base" in
    https://*) ;;
    file://*|http://*) [ "${RUST_BACKEND_ALLOW_INSECURE:-}" = "1" ] || { echo "[rust] sumber unduhan harus https"; return 11; } ;;
    *) echo "[rust] sumber unduhan tidak dikenal"; return 11 ;;
  esac
  mkdir -p "$dir" || { echo "[rust] tidak bisa membuat $dir"; return 16; }
  new="$dir/.salfanet-api.new.$$"
  url="$base/$RUST_TAG/$RUST_ASSET"
  echo "[rust] mengunduh $RUST_TAG"
  if [ "${RUST_BACKEND_ALLOW_INSECURE:-}" = "1" ]; then
    curl -fsSL --max-time 120 --retry 1 --max-filesize 104857600 -o "$new" "$url" 2>/dev/null
  else
    curl -fsSL --proto '=https' --proto-redir '=https' --max-time 120 --retry 1 --max-filesize 104857600 -o "$new" "$url" 2>/dev/null
  fi || { rm -f "$new"; echo "[rust] unduhan gagal (biner lama tidak diubah)"; return 12; }
  got=$(rust_sha256 "$new")
  if [ "$got" != "$RUST_SHA" ]; then
    rm -f "$new"
    echo "[rust] sha256 tidak cocok dengan yang dipin di git: dibatalkan (biner lama tidak diubah)"
    return 13
  fi
  chmod 755 "$new"
  if ! "$new" --version 2>/dev/null | grep -q '^salfanet-api '; then
    rm -f "$new"
    echo "[rust] biner tidak menjawab --version: dibatalkan (biner lama tidak diubah)"
    return 14
  fi
  if ! rust_smoke_test "$new"; then
    rm -f "$new"
    echo "[rust] biner tidak sehat di port sementara: dibatalkan (biner lama tidak diubah)"
    return 15
  fi
  # Simpan yang lama untuk rollback, lalu tukar secara atomik (rename satu berkas pada satu sistem berkas).
  if [ -f "$dir/salfanet-api" ]; then
    cp -p "$dir/salfanet-api" "$dir/.salfanet-api.prev.tmp" && mv -f "$dir/.salfanet-api.prev.tmp" "$dir/salfanet-api.prev" || { rm -f "$new" "$dir/.salfanet-api.prev.tmp"; echo "[rust] tidak bisa menyimpan biner lama"; return 16; }
    [ -f "$dir/VERSION" ] && cp -p "$dir/VERSION" "$dir/VERSION.prev"
  fi
  mv -f "$new" "$dir/salfanet-api" || { rm -f "$new"; echo "[rust] tidak bisa memasang biner"; return 16; }
  printf 'tag=%s\nsha256=%s\n' "$RUST_TAG" "$RUST_SHA" > "$dir/VERSION"
  RUST_INSTALLED_NEW=1
  echo "[rust] biner $RUST_TAG terpasang"
  return 0
}

# Kembalikan biner sebelumnya (satu perintah: deploy/rust-backend.sh rollback).
rollback_rust_binary() {
  local dir
  dir=$(rust_dir)
  if [ ! -f "$dir/salfanet-api.prev" ]; then
    echo "[rust] tidak ada biner sebelumnya untuk dipulihkan"
    return 20
  fi
  cp -p "$dir/salfanet-api.prev" "$dir/.salfanet-api.rollback.tmp" && mv -f "$dir/.salfanet-api.rollback.tmp" "$dir/salfanet-api" \
    || { rm -f "$dir/.salfanet-api.rollback.tmp"; echo "[rust] pemulihan gagal"; return 20; }
  [ -f "$dir/VERSION.prev" ] && cp -p "$dir/VERSION.prev" "$dir/VERSION"
  echo "[rust] biner sebelumnya dipulihkan"
  if command -v pm2 >/dev/null 2>&1 && pm2 describe salfanet-rust >/dev/null 2>&1; then
    rust_pm2_apply || { echo "[rust] biner dipulihkan tetapi PM2 gagal memuat ulang"; return 21; }
    rust_healthy || { echo "[rust] biner dipulihkan tetapi belum sehat"; return 21; }
  fi
  return 0
}

# Langkah updater. SELALU mengembalikan 0: kegagalan hanya menghasilkan peringatan di log.
# Dengan bendera mati hanya rust_enabled yang berjalan.
rust_update_step() {
  rust_enabled || return 0
  local rc dir
  echo "[rust] RUST_BACKEND_ENABLED aktif: memeriksa backend Rust (tidak fatal)"
  install_rust_binary
  rc=$?
  [ "$rc" -eq 0 ] || echo "[rust] PERINGATAN: pemasangan tidak dilakukan (kode $rc); biner dan layanan yang sudah ada dibiarkan"
  dir=$(rust_dir)
  [ -x "$dir/salfanet-api" ] || { echo "[rust] belum ada biner, tidak ada yang dijalankan"; return 0; }
  if [ "$RUST_INSTALLED_NEW" = "1" ]; then
    if rust_pm2_apply && rust_healthy; then
      echo "[rust] layanan salfanet-rust sehat di 127.0.0.1:$(rust_port); tidak ada trafik yang dialihkan"
    else
      echo "[rust] PERINGATAN: biner baru tidak sehat setelah dimuat; memulihkan biner sebelumnya"
      rollback_rust_binary || echo "[rust] PERINGATAN: rollback tidak berhasil; periksa pm2 logs salfanet-rust"
    fi
  elif ! pm2 describe salfanet-rust >/dev/null 2>&1; then
    # Biner sudah ada tetapi layanan belum terdaftar di PM2 (mis. PM2 dibersihkan).
    if rust_pm2_apply && rust_healthy; then
      echo "[rust] layanan salfanet-rust dijalankan; tidak ada trafik yang dialihkan"
    else
      echo "[rust] PERINGATAN: layanan salfanet-rust tidak bisa dijalankan; periksa pm2 logs salfanet-rust"
    fi
  fi
  return 0
}
