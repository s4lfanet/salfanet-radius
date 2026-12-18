# 15 — Implementation Progress

| Phase | Status |
|---|---|
| 0 Audit | Selesai sebagai audit statis; baseline performa BLOCKED |
| 1 Fondasi | IN PROGRESS: inti selesai dan teruji lokal, sebagian butir ditunda (lihat bawah) |
| 2 Polling jaringan | IN PROGRESS: klien RouterOS dan `/ppp/active`; OLT, GenieACS, worker belum |
| 3 API baca | IN PROGRESS: 19 endpoint |
| 4–10 | NOT STARTED |

## Perbaikan pada backend Node.js

R-01, R-02, R-26, R-28 (lihat [10](10-security-risk-register.md)), commit terpisah agar bisa dipindahkan ke `master`. Direproduksi dulu, lalu diverifikasi dengan `compat/legacy-fixes.mjs`: 7 pemeriksaan gagal pada kode asli, semua lulus sesudahnya. Belum dirilis.

## Phase 3: sejauh ini

`GET /api/pppoe/areas`, `/api/pppoe/profiles`, `/api/hotspot/profiles`, `/api/network/routers`, `/api/pppoe/installers`, `/api/invoices`, `/api/pppoe/users`, `/api/pppoe/users/{id}`.

Dashboard: `/api/dashboard/stats` (sesi dari `radacct` ditambah MikroTik, pendapatan, voucher, penjualan agen, log RADIUS) dan `/api/dashboard/analytics`.

Gelombang kedua, dipilih dari log proxy saat aplikasi dipakai (yang paling sering dipanggil di setiap halaman): `/api/notifications`, `/api/manual-payments`, `/api/admin/registrations`, `/api/admin/users/{id}/permissions`, `/api/invoices/counts`, `/api/pppoe/users/online-status`, `/api/dashboard/{payment-activity,new-customers,revenue-trend}`.

- Dibandingkan dengan backend Node.js yang dijalankan lokal pada database yang sama: 466 request (19 endpoint × 8 aktor, plus 153 variasi query × 2 aktor), juga terhadap build produksi backend lama, tanpa perbedaan pada status, header CORS/cache, tipe konten, dan isi JSON (angka dibandingkan sebagaimana ditulis).
- Pembanding diuji dengan perbedaan buatan (`-7` → `-7.0`) dan menangkapnya.
- Data sintetis; backend lama dijalankan dalam mode `next dev`, tanpa Redis.
- Belum dialihkan: Nginx tidak diubah.
- Perbedaan yang diketahui pada gelombang kedua: `/api/notifications` hanya menerima `since` berformat ISO dengan zona atau `YYYY-MM-DD` (format lain dijawab 500, JavaScript menganggapnya waktu lokal server); `limit` negatif pada notifikasi dijawab 500; urutan `online` dan `permissions` tidak dijamin (dipakai sebagai himpunan).
- Perbedaan yang diketahui pada `/api/invoices`: `limit` negatif dijawab 500 (Prisma membaca dari belakang); `startDate`/`endDate` hanya menerima `YYYY-MM-DD`; urutan nama instalatur mengikuti collation database, bukan `localeCompare`; tagihan dengan `createdAt` sama persis bisa berbeda urutan.
- Belum dipindah dari yang paling sering dipakai: `/api/company/info` (butuh rate limit), `/api/freeradius/status` dan `/api/admin/system/info` (membaca kondisi server Linux lewat shell: `pgrep`, `ps`, `git fetch`; tidak bisa dibandingkan di Windows, jadi dikerjakan bersama modul sistem).
- Perbedaan yang diketahui pada `/api/dashboard/analytics`: potongan 30 karakter untuk sumber pendapatan dihitung per unit UTF-16 seperti JavaScript, tetapi karakter yang terpotong di tengah pasangan surrogate menjadi U+FFFD (JavaScript menghasilkan surrogat tunggal). Urutan seri dengan nilai sama ditentukan oleh ID.
- `dashboard/stats` menanyakan MikroTik dengan anggaran 12 detik; bila lewat, hanya hitungan `radacct` yang dipakai, sama seperti kode lama. Status FreeRADIUS memakai `systemctl is-active` (tanpa shell) dan jatuh ke aktivitas akuntansi jam terakhir bila `systemctl` tidak ada.
- `/api/network/routers` tetap mengirim secret RADIUS dan password API kepada pemegang `routers.view`, sama seperti backend lama.

Daftar dan detail pelanggan memakai klien RouterOS sendiri (`crates/integrations`), diuji terhadap CHR 7.25.2 di QEMU: login, password salah, `!empty`, router mati. Belum diuji: RouterOS 6, login challenge pra-6.43 (hanya terhadap tiruan), API-SSL.

Perbedaan yang diketahui: `nginx` tidak boleh meneruskan path statis di bawah `/api/pppoe/users/` (mis. `export`) ke Rust.

## Phase 1: yang sudah ada

Kode di [backend-rust/](../../backend-rust/README.md). Hanya lokal; tidak di-push dan tidak di-deploy.

- Workspace `platform`, `auth`, `domain`, `apps/api`; Rust 1.100.1.
- Konfigurasi env tanpa secret bawaan; pool MySQL; log JSON; request ID; timeout 30 s; body limit 1 MB; graceful shutdown.
- `/health`, `/ready`, `/metrics`, `/openapi.json`, probe auth; semuanya hanya dari loopback.
- Verifikasi JWE NextAuth, JWT teknisi/kolektor/agen, sesi pelanggan, dan permission.

## Verifikasi (Windows, MariaDB 10.11.20 lokal, zona +07:00)

- `fmt`, `clippy -D warnings`, `build --release` bersih.
- 27 test lulus (termasuk CHR); gelombang kedua dan dashboard diuji lewat pembanding, 5 di antaranya memakai token dari next-auth 4.24.15 dan jose 6.2.8, data tulisan Prisma 6.19.3, dan hasil `permissions.ts` asli.
- Smoke test HTTP terhadap biner release.

Belum diverifikasi: Linux/Debian, MySQL (selain MariaDB), token dari instalasi nyata, HTTPS (`__Secure-` cookie), beban.

## Belum dikerjakan dari lingkup Phase 1

| Butir | Alasan | Dikerjakan |
|---|---|---|
| Rate limiting | Belum ada endpoint publik yang perlu dibatasi | Bersama endpoint pertama |
| Redis | Belum ada pemakai; Redis tidak terpasang lokal | Bersama rate limit atau cache pertama |
| Validasi request | Belum ada endpoint yang menerima body | Phase 3/4 |
| Biner `worker` | Belum ada job yang dipindah | Saat `olt_poll` atau job lain dipindah |
| CI | Menunggu keputusan push ke GitHub | Sebelum merge |
| bcrypt, TOTP, tipe rupiah, tipe waktu NAS | Belum ada pemakai | Phase 2, 7, 8 |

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

- [x] API membangun dan lolos `fmt`, `clippy -D warnings`, `test`, `build --release` (lokal; CI belum ada)
- [x] Bind `127.0.0.1:3002`, graceful shutdown di kode (belum diuji dengan SIGTERM di Linux), tanpa trafik pengguna
- [x] Config dari env tanpa secret fallback; gagal start bila kurang
- [x] Sesi DB sama dengan Prisma; nilai tulisan Prisma terbaca sama
- [ ] Round-trip waktu `radacct` terhadap tulisan FreeRADIUS asli
- [x] JWE NextAuth, JWT, dan sesi pelanggan diverifikasi dengan token buatan library backend lama
- [x] Permission sama dengan `getUserPermissions` pada kasus uji (super, template role, custom, custom nonaktif, tanpa permission)
- [ ] Rate limit dengan proxy tepercaya (ditunda)
- [x] Request ID, log tanpa query string/header, timeout, body limit
- [x] `/health`, `/ready`, `/metrics` hanya internal; OpenAPI dihasilkan
- [x] Tanpa `unwrap`/`expect`/`panic` di kode produksi (dipaksa lint)
- [x] Node.js tidak diubah

## Blocker

| Blocker | Menghalangi |
|---|---|
| Tidak ada staging, FreeRADIUS, OLT | Sisa Phase 2, uji R-04, baseline |
| R-03 | Phase 5 |
| R-12 belum diputuskan | Phase 7 |
