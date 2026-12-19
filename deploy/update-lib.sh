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
