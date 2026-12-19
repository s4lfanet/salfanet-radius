# Arsitektur Existing (audit statis, 18 Des 2026)

Sumber: pembacaan kode pada master `93298c9d`-turunan (setelah #272). **Tidak ada pengukuran runtime.** Tidak ada perubahan kode.

## Proses (PM2, `deploy/ecosystem.config.js`)
| Proses | Port | Batas memori (restart / heap) |
|---|---|---|
| salfanet-frontend (Next.js standalone) | 3000 | 450M / 400 MB |
| salfanet-backend (Next.js API + Prisma + service) | 3001 | 768M / 350 MB |
| salfanet-cron (`tsx backend/cron-runner.ts`) | - | 150M / 120 MB |
| salfanet-wa (Baileys WhatsApp) | 4000 internal | 200M / 180 MB |

Lainnya: MySQL (Prisma `provider = "mysql"`), FreeRADIUS, Redis (opsional, `ioredis`, degradasi mulus bila mati), Nginx, GenieACS (+MongoDB), MikroTik via `node-routeros`.

## Stack
Next.js 16 (frontend dan backend terpisah), Prisma 6 + MySQL, `node-cron` 4, `@tanstack/react-query` di frontend, 5 APK Flutter memakai API backend.

## Migrasi Rust (dipindah)
Eksperimen backend Rust tidak ada lagi di repo ini (dihapus di PR #293, 20 Des 2026). Proyeknya dilanjutkan di repo terpisah https://github.com/s4lfanet/salfanet-radius-rust, dengan riwayat commit dibawa. Repo ini tetap murni Node.js dan satu-satunya backend yang melayani produksi. Rust belum pernah menerima trafik: Nginx tidak diubah dan bendera updater `RUST_BACKEND_ENABLED` sudah dihapus bersama bagian updaternya.

## Cron (`backend/cron-runner.ts`)
35 definisi job; 12 di antaranya berjalan tiap menit sampai tiap 5 menit. Pelindung overlap sudah ada: guard in-process (`runningJobs`) plus kunci DB atomik dengan TTL 30 menit, heartbeat, dan pembersihan baris "running" yatim tiap 15 menit. Jadwal memakai zona waktu perusahaan; ada catch-up untuk job harian yang terlewat.
