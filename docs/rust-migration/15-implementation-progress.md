# 15 — Implementation Progress

| Phase | Status |
|---|---|
| 0 Audit | Selesai sebagai audit statis; baseline performa BLOCKED |
| 1 Fondasi | IN PROGRESS: inti selesai dan teruji lokal, sebagian butir ditunda (lihat bawah) |
| 2 Polling jaringan | IN PROGRESS: klien RouterOS dan `/ppp/active`; OLT, GenieACS, worker belum |
| 3 API baca | IN PROGRESS: 19 endpoint |
| 4/6 API tulis | IN PROGRESS: 6 endpoint (area, notifikasi, instalatur) |
| 4–10 | NOT STARTED |

## Tahap 0: cadangan dan CI

**Dikerjakan**
- `.github/workflows/rust.yml`: berjalan hanya bila `backend-rust/**` atau berkas itu sendiri berubah. Urutan: pasang toolchain yang dikunci di `rust-toolchain.toml`, cache cargo, `fmt --check`, `clippy --workspace --all-targets -D warnings`, `test --workspace`, `build --release --workspace`. Izin hanya `contents: read`; tidak memakai secret.
- `backend-rust/.gitignore` diperketat: `fixtures*.json`, `*.env`, `.env.*` (kecuali `.env.example`), `compat/.tmp-*`, `*.pem`, `*.key`, `*.log`. Sebelumnya hanya `target/`, `compat/node_modules`, dan `compat/generated` yang diabaikan; berkas fixtures (berisi secret uji dan token) aman semata karena disimpan di luar repo.
- Pemeriksaan isi repo: tidak ada `node_modules`, `target`, fixtures, atau `.env` yang terlacak. Yang terlacak dan cocok pola `.env` hanyalah empat `*.env.example` milik repo aslinya.

**Hasil uji (lokal, lingkungan bersih tanpa `DATABASE_URL` atau fixtures, perintah sama dengan CI)**
- `cargo fmt --check`: lulus. `clippy -D warnings`: lulus. `cargo test --workspace`: 22 lulus, 0 gagal, 8 dilewati (5 kompatibilitas autentikasi dan 3 router, semuanya `#[ignore]`). `build --release`: berhasil, biner 9,2 MB.
- YAML workflow terbaca dan strukturnya diperiksa (pemicu, filter jalur, langkah, izin).

**Belum diuji**
- Workflow belum pernah berjalan di GitHub: belum ada push. Yang terbukti hanya perintahnya di Windows lokal. Linux (runner Ubuntu, glibc), kecocokan versi `rustup toolchain install` tanpa argumen di runner, dan perilaku cache belum terbukti.
- `actions/checkout@v4` dan `Swatinem/rust-cache@v2` dikunci pada tag mayor, belum pada SHA commit.
- Masih belum: MySQL asli (hanya MariaDB 10.11), beban, RouterOS 6.

**Perbedaan yang diketahui**: tidak ada perubahan perilaku aplikasi pada tahap ini.

**Rencana rollback**: `git revert` tiga commit tahap ini; workflow dan `.gitignore` tidak memengaruhi kode atau data.

**Status push**: `remote.origin.pushurl` masih `PUSH-DIBLOKIR`. Dibuka hanya setelah ada izin eksplisit, dan hanya untuk branch `feature/rust-backend-migration`.

## Penulisan

`POST/PUT/DELETE /api/pppoe/areas`, `PUT/DELETE /api/notifications`, `POST /api/pppoe/installers`. Murni database, tanpa MikroTik atau RADIUS.

Cara menguji berbeda dari pembacaan: dua salinan database yang identik (`compat/clone.mjs`), backend lama menulis ke A dan Rust ke B, lalu respons dan isi tabel dibandingkan (`compat/write-diff.mjs`, skenario di `writes-*.mjs`). Pembanding diuji dengan menambah satu baris hanya di B, dan menangkapnya. Backend lama menulis katalog permission pada permintaan pertamanya, jadi `compat/prime.mjs` menyalinnya ke B.

**Angka yang benar** (menggantikan "84 pemeriksaan" yang sebelumnya ditulis tanpa rincian). Angka itu bukan 84 permintaan, dan bukan 84 endpoint; yang ada hanya 6 endpoint tulis.
| Skenario | Permintaan HTTP (dikirim ke Node dan ke Rust) | Pemeriksaan tabel | Pemeriksaan waktu UTC | Total |
|---|---|---|---|---|
| `writes-areas.mjs` (area) | 34 | 2 | 4 | 40 |
| `writes-notices.mjs` (notifikasi, instalatur) | 37 | 3 | 4 | 44 |
| Jumlah | 71 | 5 | 8 | 84 |
Setiap permintaan dikirim dua kali (satu ke tiap backend), jadi 142 panggilan HTTP. Satu "ok" berarti respons (status, header, JSON) sama. Pembacaan memakai pasangan lain: 466 permintaan, tanpa perbedaan. Semua ini **tanpa data produksi dan tanpa MySQL asli**: MariaDB 10.11.20 lokal, data sintetis kecil (area: 5 baris, installers: 11, activity_logs: 13–20).

**Pembanding tabel diperkuat** (`write-diff.mjs`). Selain isi baris (id dibuang, id hasil run dinamai), kini diperiksa juga: (1) `createdAt` dan `updatedAt` baris yang sama selisihnya paling lama 60 detik antar sisi (permintaan dikirim berurutan, jadi tidak mungkin persis sama; selisih satu jam atau satu hari, yaitu salah zona waktu, tertangkap); (2) status "pernah diubah" (updatedAt setelah createdAt) sama di kedua sisi; (3) urutan baris menurut `createdAt` sama. Negative control otomatis (`writes-negative.mjs`), dijalankan pada pasangan setelah `writes-areas.mjs`: pasangan bersih lulus; lalu satu per satu salinan Rust diubah dengan sengaja, dan **setiap perubahan tertangkap**, lalu dikembalikan dan pasangan lulus lagi: updatedAt bergeser satu jam (2 perbedaan dilaporkan), dua baris terbaru bertukar urutan (2), satu kolom berubah (1), satu baris ekstra hanya di Rust (1). Perbedaan yang disengaja itu tidak dihitung sebagai kegagalan; skrip gagal bila ada kontrol yang tidak menangkap.

**Hanya database lokal.** Kode penulisan Rust (`areas`, `notifications`, `installers`, `audit`) hanya menjalankan `INSERT/UPDATE/DELETE` lewat pool ke `DATABASE_URL`; tidak ada panggilan HTTP, MikroTik, RADIUS, berkas, atau proses di jalur ini (diperiksa dengan grep). Pada saat uji, koneksi jaringan proses Rust dan Node hanya ke `127.0.0.1:3307` (diperiksa dengan `Get-NetTCPConnection`). Perkakas `compat/` kini menolak berjalan bila `DATABASE_URL` bukan loopback (`compat/guard.mjs`, diuji dengan host palsu). API Rust sendiri hanya mau mendengarkan di loopback, tetapi **tidak** memeriksa host database: pada produksi memang akan memakai database jaringan, dan itu bukan bagian dari pengujian ini.

**Proxy demo**: bawaannya kini semua ke Node. `RUST=on` mengalihkan 19 pembacaan ke Rust; penulisan baru ikut bila `RUST_WRITES=on` juga diset. Nginx tidak pernah diubah.

**Belum teruji / perbedaan / rollback**: Linux, MySQL asli (bukan MariaDB), beban, dan RouterOS 6 belum diuji; tidak ada perbedaan perilaku yang diketahui pada keenam endpoint tulis. Paket (profile) PPPoE/hotspot **belum dikerjakan**, menunggu persetujuan terpisah karena menyentuh tabel RADIUS dan MikroTik. Perutean tulis di Nginx tetap di Node. Rollback: `git revert` commit tahap ini (hanya perkakas uji dan dokumen; kode API tidak berubah).


Yang ditiru dari kode lama, termasuk yang janggal:
- Waktu `createdAt`/`updatedAt` diisi **UTC oleh aplikasi** (terbukti pada database berzona +07:00: Prisma mengisi 08:05 sedangkan `NOW()` 15:05). Rust mengisinya sendiri; default database akan salah 7 jam.
- Log aktivitas: nama admin dari token sesi (bukan dari database), peran dari database, `ipAddress` dari `x-forwarded-for` lalu `x-real-ip`; instalatur sengaja tanpa alamat (NULL) karena kode lama tidak meneruskan `request`.
- Body yang rusak, `null`, atau bertipe salah menghasilkan 500 pada area dan notifikasi, tetapi 400 pada instalatur (kode lama menelan error `json()` di sana).
- Ubah area ke nama yang sama berbeda huruf besar-kecil ditolak (dibandingkan persis, lalu dicari dengan collation database).
- Hapus notifikasi yang tidak ada menjawab 500; hapus massal melaporkan jumlah yang diminta, bukan yang terhapus.
- Nama instalatur dirapikan dengan definisi `\s` JavaScript (BOM dihitung spasi, U+0085 bukan) dan batas 100 unit UTF-16.

Perbedaan yang diketahui: baris baru memakai UUID (activity log dan instalatur memakai cuid di kode lama); tidak ada yang membaca format ID. Rust tidak membuang cache Redis (`pppoe:areas`): semua pembaca cache itu sudah dilayani Rust dari database langsung, tetapi bila rute dikembalikan ke Node, daftar area di Node bisa basi sampai 5 menit.

Belum dipindah, dengan alasannya: paket PPPoE (menulis tabel FreeRADIUS dan mengubah rate limit di MikroTik), paket hotspot (sinkron ke RADIUS dan router lokal), dan semua yang menyentuh uang.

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
- 27 test lulus (termasuk CHR); gelombang kedua, dashboard, dan penulisan diuji lewat pembanding, 5 di antaranya memakai token dari next-auth 4.24.15 dan jose 6.2.8, data tulisan Prisma 6.19.3, dan hasil `permissions.ts` asli.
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
