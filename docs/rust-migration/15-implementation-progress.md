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

## Tahap 3A: tiga GET publik (18 Des 2026)

**Dikerjakan** (satu commit per endpoint; Nginx tidak diubah, tidak ada trafik ke Rust; tidak ada penulisan): `GET /api/public/areas`, `GET /api/public/promo-banners`, `GET /api/public/company`. Rencana dan keputusan pemilik: `19-rencana-tahap-3a.md`. Pembatas laju: opsi C (ADR 019, satu path satu backend); tidak ada kode baru. `GET /api/public/stats` ditunda (menyentuh tabel voucher hotspot). Ketiga endpoint tidak memakai pembatas di kode lama.

**Perbandingan** (`compat/public-diff.mjs`, dua salinan MariaDB 10.11.20 lokal berisi data, badan dibandingkan sebagai teks sehingga urutan kunci, status, dan 6 header ikut). Setiap kasus memeriksa dulu bahwa jawaban backend lama berisi data yang membuktikan apa yang diuji, supaya tidak lulus karena kedua sisi kosong. Tidak ada pengecualian: 14 perbandingan, 0 perbedaan.

| Endpoint | Kasus yang identik |
|---|---|
| `public/areas` | 200 dengan area aktif dan nonaktif (aksen, huruf besar-kecil, angka `área 10` dan `área 2`, emoji); 200 tanpa area aktif (`areas:[]`); 500 saat tabel diganti nama (`{"success":false,"areas":[]}`, tanpa pesan); 200 setelah tabel kembali |
| `public/promo-banners` | 200 dengan 8 banner aktif, termasuk **tiga banner yang sama pada `order` dan `createdAt`** (urutan hasil `b8 b6 b3 b4 b5 b2 b1 b9` sama di kedua sisi), nilai NULL, string kosong, emoji; 200 tanpa banner aktif; 500 (`Failed to load promo banners`); 200 setelah tabel kembali |
| `public/company` | 200 terisi; **string kosong menjadi `null` atau pengganti** (`logo`, `phone`, footer menjadi `null`; `timezone` menjadi `Asia/Jakarta`; `name` dan `poweredBy` menjadi `""`); spasi tetap spasi dan NULL memakai pengganti; **tidak ada baris** = 200 dengan semua pengganti dan `speedtestUrl: null`; **galat baca** = 200 berisian kosong **tanpa kunci `speedtestUrl`** (10 kunci, bukan 11); 200 setelah tabel kembali |

Negative control (tiap endpoint): kunci terbalik, satu kunci hilang, status lain, satu header berubah, satu nilai berubah hanya di salinan Rust; untuk banner juga satu banner berpindah urutan hanya di Rust. Semuanya tertangkap, dan pasangan cocok lagi setelah dikembalikan. Pembanding baca umum (`diff.mjs`) kini memuat ketiga rute untuk 8 aktor: **498 permintaan, 0 perbedaan, peka urutan** (dijalankan juga setelah data uji dimasukkan, karena pada data awal tabel banner masih kosong di kedua sisi; hasil yang berarti hanya yang kedua). Pembanding penulisan area: 0 perbedaan. Satu temuan perkakas, bukan kode: sempat ada 2 perbedaan karena skrip uji mengisi area dengan `NOW(3)` terpisah di dua database (selisih 1 ms); diperbaiki di skrip.

**Angka tes** (Windows, Rust 1.100.1, perintah CI): fmt lulus; clippy `-D warnings` bersih; **29 tes lulus, 0 gagal, 8 dilewati** (sama dengan sebelum tahap ini: tidak ada tes unit Rust baru; paritas dibuktikan oleh pembanding `compat/`); build release berhasil.

**Perbedaan yang diketahui**: tidak ada pada ketiga endpoint. Urutan banner yang seri dan hasil `ORDER BY name` pada area mengikuti MySQL pada kedua sisi (query yang sama dikirim); hasilnya sama di MariaDB 10.11.20, **belum diuji di MySQL asli**, dan penentu seri tidak ada di kode lama.

**Belum teruji**: Linux asli, MySQL asli (hanya MariaDB), beban, RouterOS 6, Redis (tidak dipakai), perilaku di belakang Nginx/Cloudflare sungguhan, tabel besar (data uji kecil: 8 banner dan belasan area), CI GitHub untuk commit tahap ini (setelah push). Aturan satu-path-satu-backend belum dapat diuji sebelum ada cutover.

**Rollback**: `git revert` tiga commit endpoint (`feat(rust): GET /api/public/...`); tidak menyentuh data, Nginx, atau kode Node.

## Tahap 2: rate limit dan `company/info`

**Dikerjakan**
- `GET /api/company/info` (publik). Dua kelas hasil diperiksa: 200 dengan semua kolom terisi dan nilai janggal (aksen, emoji, \\n, kolom JSON dengan kunci tidak alfabetis), dan 429.
- Rate limit (`apps/api/src/rate_limit.rs`): jendela tetap per `ip:path`, preset `veryRelaxed` 500/menit untuk endpoint ini. Meniru kode lama termasuk yang janggal: permintaan ke-501 yang ditolak (bukan ke-500), alamat dari `cf-connecting-ip` lalu `x-real-ip` lalu `x-forwarded-for` pertama lalu alamat koneksi, pemeriksaan alamat ala `isValidIp` (`abc` sah sebagai IPv6, `::ffff:1.2.3.4` tidak), `127.0.0.1` dan `::1` tidak dihitung. Penyimpanan **di memori dan dibatasi** (20.000 kunci; bila penuh, jendela yang selesai dibuang dulu, lalu seperenam belas yang paling dulu berakhir).
- Rate limit hanya dipakai `company/info` di antara 26 endpoint yang kini di Rust (20 pembacaan, 6 penulisan): tidak satu pun dari 19 pembacaan lain maupun 6 penulisan memakainya di kode lama (diperiksa dengan grep; `rateLimit` di `pppoe/profiles` adalah nama kolom, bukan pembatas).

**Temuan penting: urutan kunci JSON.** Pembanding baca sebelumnya mengurutkan kunci sebelum membandingkan, jadi urutan tidak pernah diuji, padahal aturan proyek menyebutnya bagian kontrak. Saya matikan pengurutan itu (di `diff.mjs` dan `write-diff.mjs`), dan hasilnya **83 perbedaan** pada endpoint yang sebelumnya dinyatakan sama (466 permintaan, "0 perbedaan" itu buta urutan). Perbaikan: urutan field router, `count`/`areas`/`profiles`/`users`/`registrations`/`stats`, `success` di depan pada dashboard stats, urutan bagian `data` analytics (sebelumnya acak: `HashMap`), `area` sebelum `installer` pada detail pelanggan, `_count` sebelum `userCount`, dan `statusMap` online-status memakai urutan kunci JavaScript (kunci berupa angka lebih dulu, sisanya urutan baca: `id` tanpa filter, `username` dengan filter, mengikuti indeks yang dipakai MySQL; **bergantung pada optimizer**). Dukungan: fitur `preserve_order` di `serde_json`. Hasil akhir: **474 permintaan, 0 perbedaan, peka urutan**; penulisan: 40 + 44 pemeriksaan tanpa perbedaan, negative control lulus.

**Hasil uji** (lokal, MariaDB 10.11.20, data sintetis)
- Baca: 474 permintaan (8 aktor, termasuk `company/info` untuk semua aktor), 0 perbedaan, urutan kunci ikut dibandingkan.
- Rate limit (`compat/rate-limit-diff.mjs`, 520 permintaan per kasus ke tiap backend): 9 kasus, status setiap permintaan dan isi respons 429 identik: header yang dipakai (5 varian), IPv6, alamat tidak sah, tanpa header, loopback. Pada kasus pertama 500 permintaan lulus dan 20 ditolak, penolakan pertama pada permintaan ke-501 di kedua backend. Uji pertama menemukan **2 perbedaan nyata** (tanpa header, Rust memakai kunci `unknown`; kode lama memakai alamat koneksi, yang loopback dan tidak dihitung); sudah diperbaiki, dan itu sekaligus bukti pembanding bisa gagal.
- Unit test Rust: 29 lulus, 0 gagal, 8 dilewati (butuh database/router); enam di antaranya untuk pembatas, satu untuk urutan kunci JavaScript. fmt dan clippy bersih; build release 9,8 MB.

**Perbedaan yang diketahui**
- Galat database pada `company/info` menjawab 500 `{success:false,error:"Internal server error"}`; kode lama membocorkan pesan Prisma. Disengaja di sisi Rust; sudah dibandingkan (lihat tabel di bawah).
- Header `Cache-Control`: kode lama meminta `public, max-age=300`, tetapi `next.config.ts` menimpanya dengan `no-store`; teramati pada backend lama, dan Rust menjawab sama. Kalau suatu hari konfigurasi itu diubah, endpoint ini harus ikut.
- Pembatas **tidak dibagi** dengan Node: sementara keduanya melayani, tiap proses menghitung sendiri (klien bisa mencapai sampai dua kali batas). Pembatas berbasis Redis (yang dipakai kode lama bila Redis ada) **belum dibuat dan tidak diuji**: tidak ada Redis di mesin ini.
- Bila Redis ada di produksi, perilaku kode lama berbeda sedikit: kunci kedaluwarsa oleh Redis, bukan oleh jam proses.
- Angka JSON di kolom `bankAccounts` di atas 9,2e18 tidak dicetak seperti JavaScript (di bawah itu sama); tidak relevan untuk nomor rekening yang disimpan sebagai teks.

**Tidak dikerjakan sesuai instruksi**: `freeradius/status` dan `system/info` (perlu server Linux); paket PPPoE/hotspot (menunggu staging dengan FreeRADIUS asli).

**Perbandingan `company/info` yang tadinya belum ada** (`compat/company-info-diff.mjs`, 18 Des 2026, lokal, MariaDB 10.11.20, dua salinan database identik berisi data uji; badan respons dibandingkan sebagai teks, jadi urutan kunci ikut; status dan 6 header juga):

| Kasus | Hasil |
|---|---|
| 200, perusahaan terisi (609 byte) | identik |
| 404, tabel `companies` dikosongkan di kedua sisi (sebelumnya diperiksa 200 berisi) | identik (45 byte) |
| 500, tabel diganti nama sehingga query gagal | status sama (500); **pesan beda** |
| 500, MariaDB dimatikan | status sama (500); **pesan beda** (legacy butuh 12 detik untuk dua panggilan) |
| Jendela 60 detik: permintaan ke-500, ke-501, ke-502 pada detik 55, pertama setelah detik 61,5, ke-500 dan ke-501 jendela baru | identik; 1003 status berurutan sama (1000 x 200, 3 x 429) |

Perbedaan yang tercatat apa adanya: pada galat database, kode lama menjawab pesan Prisma (`Invalid \`prisma.company.findFirst()\` invocation ... The table \`companies\` does not exist` atau `Can't reach database server at \`127.0.0.1:3307\``), yang membocorkan nama tabel serta host dan port database ke klien publik; Rust menjawab `Internal server error`. Itu disengaja di sisi Rust, tetapi **merupakan perubahan kontrak** pada jalur galat. **Disetujui pemilik, disengaja** (ADR 018, keputusan Tian, 18 Des 2026): Rust memakai pesan generik; status HTTP tetap sama. Pembanding kini menerima perbedaan pesan hanya untuk kasus 500 (status dan header harus sama, kunci backend lama `success`,`error`, isi Rust persis pesan generik); status lain (mis. 500 lawan 502) atau badan non-500 yang beda tetap terdeteksi, dengan negative control. Kasus 500 tidak diukur latensinya per sisi. Negative control: pembanding menangkap kunci dengan urutan lain, `success` dipindah ke akhir, satu nilai berubah, status lain, nama perusahaan berubah hanya di salinan Rust, dan urutan status yang bergeser satu.

**Rate limit di memori bisa dua kali lipat.** Selama Node dan Rust sama-sama melayani rute yang sama, tiap proses menghitung sendiri, sehingga satu klien dapat mencapai sampai dua kali batas (hingga 1000 per menit untuk `company/info`). Pembatas bersama (Redis) belum dibuat; selesaikan sebelum cutover rute publik. Rute ini belum dialihkan Nginx, jadi dalam praktik hanya satu proses yang melayaninya.

**Tes compat R-02 butuh PR #276.** Bagian pembayaran dari `compat/legacy-fixes.mjs` akan gagal pada backend Node di `master` sampai draft PR #276 digabung; R-02 tidak ada di branch ini.

**Angka tes** (Windows, Rust 1.100.1, tanpa database/secret, perintah CI): fmt lulus; clippy `-D warnings` bersih; 29 tes lulus, 0 gagal, 8 dilewati (5 database, 3 router CHR); build release berhasil. Pada basis lama yang sama (tanpa Tahap 2) angkanya 22 lulus dan 8 dilewati.

**Belum teruji**: Linux asli (dua uji ini dijalankan di Windows), MySQL asli (hanya MariaDB 10.11.20), beban, RouterOS 6, Redis, workflow CI untuk commit Tahap 2 di branch ini (baru setelah push), latensi galat 500.

**Rollback**: `git revert` tiga commit Tahap 2 (`f736cfa1`, `31b11752`, `b61353bc` di branch `feature/rust-tahap-2`); tidak menyentuh data, Nginx, atau kode Node. Rute `/api/company/info` tidak dialihkan Nginx ke Rust; di demo lokal tetap ke Node kecuali `RUST=on`. Cadangan lokal sebelum rebase: branch `backup-sebelum-merge` (tidak di-push).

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

## Notifikasi tulis berbahasa Indonesia (feature/rust-notices-id)

Master (#238, `16ede2c9`) mengubah teks `PUT/DELETE /api/notifications` di backend lama menjadi bahasa Indonesia dan menambah `DELETE ?read=true` (hapus semua yang sudah dibaca,
didahulukan dari `ids` dan `id`). Rust (Tahap 1) tertinggal. Perubahan: enam teks disamakan, urutan kunci tetap (`message`, lalu `count`), dan cabang `read=true` ditambahkan.
Fitur tulis Rust tetap default OFF, tanpa trafik.

| Teks | Backend lama dan Rust |
|---|---|
| PUT tanpa isi valid (400) | `Permintaan tidak valid: isi notificationIds[] atau markAll` |
| PUT berhasil | `Notifikasi ditandai dibaca` |
| DELETE tanpa id atau `ids` kosong (400) | `ID notifikasi wajib diisi` |
| DELETE `ids` | `N notifikasi dihapus` (N = jumlah id yang diminta) |
| DELETE `id` | `Notifikasi dihapus` |
| DELETE `read=true` | `N notifikasi dihapus`, `count` = baris yang benar-benar terhapus |

Pengujian di staging Linux + MySQL 8.0.46, pasangan database bersih (`rs_node_c`/`rs_rust_c`): `writes-notices` **0 selisih** (sebelumnya 10, semuanya bahasa pesan), termasuk enam kasus baru `read=true`
(tanpa login 401, tanpa izin 403, `read=TRUE` 400, `read=true&ids=…` menghapus 3 baris terbaca, ulang 0, `read=true&id=…`); isi respons dicetak terpisah (`3 notifikasi dihapus`, count 3) untuk membuktikan sisi lama berisi data.
Negative control `notices-negative.mjs`: dua permintaan yang sengaja berbeda di sisi Rust tertangkap, dua permintaan sama lolos. fmt, clippy `-D warnings`, 29 tes lulus (8 dilewati), build release OK.

Belum teruji: `read=true` pada tabel besar, akses bersamaan, dan cache Redis (notifikasi tidak di-cache di backend lama).
