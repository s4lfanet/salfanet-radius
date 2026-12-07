# 15 — Implementation Progress

| Phase | Status |
|---|---|
| 0 Audit | Selesai sebagai audit statis; baseline performa BLOCKED |
| 1–10 | NOT STARTED |

## Yang dikerjakan di Phase 0

- Branch `feature/rust-backend-migration` dari `c8d1f0f0`.
- Inventaris 829 endpoint dan 147 model (ekstraksi statis), 28 cron job.
- Pembacaan manual jalur auth, cron, pembayaran, integrasi, dan endpoint tanpa auth.
- Tidak ada perubahan kode aplikasi, tidak ada migration, tidak ada server yang disentuh.

## Belum tercakup

- Menjalankan aplikasi atau test yang ada.
- Baseline performa ([11](11-benchmark-baseline.md)).
- IDOR dan skema response per endpoint.
- Pembacaan rinci seluruh handler; sebagian besar hanya dianalisis otomatis.
- Audit APK di luar mekanisme auth dan URL yang dipanggil.
- Isi installer/updater secara menyeluruh dan dukungan Debian 12/13.

## Definition of Done Phase 1

- [ ] `backend-rust/` membangun `salfanet-api` dan `salfanet-worker`; `fmt`, `clippy -D warnings`, `test`, `build --release` bersih di CI
- [ ] API bind `127.0.0.1:3002`, graceful shutdown, tidak menerima trafik pengguna
- [ ] Config dari env tanpa secret fallback; gagal start bila kurang
- [ ] Pool SQLx dengan `time_zone` eksplisit; test round-trip membuktikan nilai sama dengan Prisma, termasuk `radacct`
- [ ] Verifikasi JWE NextAuth, JWT teknisi/kolektor/agen, sesi pelanggan lulus dengan token buatan backend lama
- [ ] Hasil permission sama dengan `getUserPermissions` untuk semua role dan kasus custom permission
- [ ] Request ID, log terstruktur dengan redaksi, error, timeout, body limit, rate limit dengan proxy tepercaya
- [ ] `/health`, `/ready`, `/metrics` hanya internal; OpenAPI dihasilkan
- [ ] Tidak ada `unwrap`/`expect`/`panic` pada jalur request
- [ ] Node.js tetap berjalan tanpa perubahan perilaku

## Blocker

| Blocker | Menghalangi |
|---|---|
| Rust toolchain belum terpasang di mesin ini | Phase 1 |
| Tidak ada MySQL/MariaDB test | Phase 1 (test integrasi) |
| Tidak ada staging, FreeRADIUS, CHR, OLT | Phase 2, uji R-04, baseline |
| R-03 | Phase 5 |
| R-02, R-12 belum diputuskan | Phase 7 |
