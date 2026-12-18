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

## Status migrasi Rust (dibaca dari laptop Tian, `E:\salfanet-rust`, baca-saja, 18 Des 2026)
Branch lokal `feature/rust-backend-migration` (dari `c8d1f0f0`), **belum di-push** (`pushurl` sengaja diblokir). Workspace `backend-rust/`: `apps/api` (Axum, loopback `127.0.0.1:3002`), crates `platform`, `auth`, `domain`, `integrations` (klien RouterOS). Dokumen lengkap di `docs/rust-migration/` (00–17).

Menurut `15-implementation-progress.md` (klaim dokumen itu, belum saya jalankan ulang):
- 16 endpoint baca terdaftar di `apps/api/src/lib.rs` (areas, profiles, routers, installers, invoices, users, online-status, notifications, dashboard, dll.); 8 di antaranya sudah dibandingkan dengan backend Node (226 request, tanpa perbedaan).
- Verifikasi auth: JWE NextAuth, JWT teknisi/kolektor/agen, sesi pelanggan, permission; 24 tes lulus termasuk CHR; fmt/clippy/build bersih (Windows, MariaDB 10.11 lokal).
- Belum: Linux/Debian, MySQL asli, beban, baseline performa, CI, Redis, rate limit, worker/cron, billing/payment/RADIUS.
- Nginx belum diubah; tidak ada trafik ke Rust.

Catatan: `backend-rs/` yang sempat saya buat di PR ini **dihapus** karena duplikat dan lebih lemah dari pekerjaan ini.

## Cron (`backend/cron-runner.ts`)
35 definisi job; 12 di antaranya berjalan tiap menit sampai tiap 5 menit. Pelindung overlap sudah ada: guard in-process (`runningJobs`) plus kunci DB atomik dengan TTL 30 menit, heartbeat, dan pembersihan baris "running" yatim tiap 15 menit. Jadwal memakai zona waktu perusahaan; ada catch-up untuk job harian yang terlewat.
