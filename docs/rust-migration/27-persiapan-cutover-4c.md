# 27. Tahap 4C-persiapan: konfigurasi, skrip, dan uji untuk cutover GET /api/pppoe/areas

Status: **persiapan saja**. Tidak ada yang dipasang di produksi, tidak ada trafik yang dialihkan, Nginx aplikasi dan `deploy/nginx/salfanet.conf` tidak diubah, bendera Rust mati secara bawaan. Semua uji di dev VM, terhadap **instans Nginx uji terpisah**.

Dasar: doc 24 (Nginx staging), doc 25 (rencana 4A), doc 26 (pemasangan biner 4B). Keputusan K4, K11, K12 di doc 25 §6 berlaku.

## 1. Yang dibuat

| Berkas | Fungsi |
|---|---|
| `deploy/nginx/rust-areas-get.conf.example` | Contoh konfigurasi (bukan dipasang otomatis). Dua bagian: `http` (map + dua upstream + `log_format`) dan `server` (`location = /api/pppoe/areas`). |
| `deploy/rust-cutover.sh` | `preflight` (hanya baca), `apply`, `status`, `rollback [--purge]`. Dijalankan oleh Tian, tidak pernah oleh updater. |
| `backend-rust/crates/domain/tests/schema_contract.rs` + langkah di `.github/workflows/rust.yml` | Uji kontrak skema di CI (lihat §4). |
| `backend/tests/cutover/cutover-scenarios.sh`, `backend/tests/updater/updater-real-release.sh` | Skrip uji VM dev yang menghasilkan bukti di §3. |

### 1.1 Konfigurasi Nginx

- `GET` dan `HEAD` ke `127.0.0.1:3002` (Rust) dengan Node `127.0.0.1:3001` sebagai **cadangan** (`backup`) bila Rust mati atau menjawab 502/503/504. `proxy_next_upstream error timeout http_502 http_503 http_504`, tanpa `non_idempotent`, `proxy_next_upstream_tries 2`.
- `POST`, `PUT`, `DELETE`, `OPTIONS` ke grup Node **tanpa cadangan**: satu penulis per domain (temuan Langkah C, doc 24).
- Hanya path persis (`location =`). `/api/pppoe/areas/<id>` dan path `/api/` lain tidak berubah. Header, `proxy_read_timeout` 300 s, dan `Cache-Control` disalin dari `location /api/` supaya perilaku untuk klien sama; `proxy_buffers 16 64k` agar daftar area (45-70 KB pada 500 area) tidak ditulis ke berkas sementara.
- Log khusus `salfanet-areas.log` (format `waktu|metode|status|durasi|hulu|status hulu|durasi hulu`): tanpa cookie, query, atau alamat IP. Dipakai untuk pemantauan (§5).
- Dua berkas karena `map`/`upstream`/`log_format` hanya sah di konteks `http`: `conf.d/salfanet-rust-areas-http.conf` (dimuat Nginx, tidak berbahaya tanpa include) dan `snippets/salfanet-rust-areas.conf`. **Yang dipasang dan dicabut hanya satu baris** di situs `salfanet`, sebelum `location /api/ {`:
  `include /etc/nginx/snippets/salfanet-rust-areas.conf; # salfanet-rust-areas (rust-cutover.sh)`.

### 1.2 `deploy/rust-cutover.sh`

- `preflight` (hanya membaca; keluar 1 bila ada GAGAL): biner terpasang dan `--version`; sha256 terpasang = pin di git; `/health` dan `/ready` Rust; port hanya di 127.0.0.1; versi database dan jumlah baris `pppoe_areas` (SELECT lewat klien `mysql`, kata sandi hanya di berkas sementara mode 600 yang langsung dihapus); tepat satu `location /api/ {` di situs; `nginx -t`; disk bebas >= 500 MB; memori dan restart PM2 (hanya `pm2 jlist`, sebagai garis dasar).
- `apply`: mencetak rencana, menolak bila Rust tidak sehat, belum ada pin, situs tidak punya tepat satu `location /api/ {`, atau folder `conf.d`/`snippets` tidak ada; **meminta ketikan `PASANG`** (jawaban lain membatalkan tanpa mengubah apa pun); menyalin situs ke `/var/backups/salfanet-rust-cutover/salfanet.bak-4c-<waktu>` (**di luar folder yang dimuat Nginx**; hasil gladi doc 28); menulis dua berkas; menyisipkan satu baris; `nginx -t`; bila gagal **mengembalikan semua** (situs dan dua berkas) dan tidak me-reload; bila lulus `nginx -s reload` (bukan restart). Idempoten: bila sudah terpasang dan isinya sama, tidak melakukan apa pun.
- `status`: hanya membaca. `rollback`: mencabut baris bertanda, `nginx -t`, reload; ulang aman; `--purge` juga menghapus dua berkas.
- Tidak menyentuh PM2 aplikasi (hanya membaca), Redis, database (hanya SELECT di preflight), FreeRADIUS, atau Nginx selain situs yang disebut. Semua jalur dapat diarahkan ke instans uji lewat lingkungan (`NGINX_SITE`, `NGINX_CMD`, dll.).

## 2. Hasil uji dengan rilis nyata (Langkah 2, dev VM, 19 Des 2026)

Skrip updater asli dirender dari `route.ts` master `5a12b397` dan dijalankan oleh `updater-real-release.sh` dengan isolasi yang sama seperti doc 26 §4 (PM2 terpisah dengan empat aplikasi tiruan, remote git lokal, stub pnpm/npm/journalctl; **bukan** `pnpm install/build`, `prisma db push`, atau rollback `.next.prev`). Sumber **https asli** `https://github.com/s4lfanet/salfanet-radius/releases/download` dan tanpa `ALLOW_INSECURE`; pin diisi hanya di salinan uji (PR #290 belum di-merge saat itu). **29 pemeriksaan lulus, 0 gagal.**

| Skenario | Bukti |
|---|---|
| Bendera OFF (acuan) | tanpa baris `[rust]`, tanpa `backend-rust/bin`, tanpa permintaan ke GitHub; empat aplikasi naik +4 restart (normal) |
| ON, rilis di atas biner lama | `curl -fsSL --proto =https ... https://github.com/s4lfanet/salfanet-radius/releases/download/rust-v0.1.0/salfanet-api-x86_64-linux-musl` (ada `connect()` ke port 443); sha256 terpasang = pin `5615a3c86b03fcb87e554035c42bcc347da5861d95ce7da852ada86e43b0fde5`; `--version` = `salfanet-api 0.1.0 (5a12b397869cdb411b6db6cae813ce5e9dbfde34)`; uji port sementara 3902 lulus lalu tertutup; PM2 `salfanet-rust` online, `/health` 200, hanya `127.0.0.1:3002`; kenaikan restart empat aplikasi sama (+4); `/etc/nginx` dan `ecosystem.config.js` tidak berubah |
| Update kedua | "sudah terpasang", tanpa unduhan, tanpa restart (`pm_uptime` sama) |
| `deploy/rust-backend.sh rollback` | biner sebelumnya kembali dalam satu perintah, `/health` 200; `status` benar |
| sha256 salah | kode 13, biner lama utuh, layanan sehat, update `done` |
| Tanpa jaringan | nama tidak teresolusi (`github.invalid`), bukan pemadaman nyata: kode 12, update `done` |
| Sumber `http://` | ditolak (kode 11), tanpa unduhan |
| Pemulihan | sumber benar memasang rilis lagi |
| Aplikasi nyata di VM | counter PM2, checksum `/etc/nginx`, dan pid Nginx aplikasi sama sebelum/sesudah; tidak ada `connect()` ke 6379 |

Batas: rollback diuji dengan salinan biner 4B (commit 9ca12c2a) sebagai "versi sebelumnya", karena hanya ada satu rilis; berkas `VERSION` biner lama tidak ada, jadi label tag di `status` setelah rollback tidak mencerminkan biner lama (artefak uji).

**Catatan counter PM2 aplikasi dev (untuk Tian).** Restart counter PM2 aplikasi dev naik di antara sesi: dari 58/58/58/57 (cron/frontend/backend = 58, wa = 57) di akhir Tahap 4B menjadi 59/58/59/59 (cron 59, wa 58, frontend 59, backend 59) pada awal sesi ini. **Penyebabnya tidak terbukti.** Hal yang diketahui: tidak dilakukan oleh uji saya (kunci SSH baru dipasang sesudah "go"; counter tidak berubah selama semua uji), doc 24 mencatat adanya restart terjadwal pukul 05:00 UTC pada VM itu, sedangkan `deploy/ecosystem.config.js` di repo sudah tidak memuat `cron_restart`, jadi jadwal itu tidak dapat dipastikan dari repo. **Tian yang memeriksa `pm2 logs` / `pm2 describe`** untuk memastikan penyebabnya.

## 3. Hasil uji skrip cutover (Langkah 4, instans Nginx uji terpisah)

`cutover-scenarios.sh` menjalankan Nginx 1.18.0 uji (prefix `/opt/rust-staging/cut4c/nginx`, `127.0.0.1:8089`, tidak menyentuh Nginx aplikasi) dengan salinan situs `deploy/nginx/salfanet.conf` (port dipindah ke port uji). **Sisi Rust adalah biner rilis nyata yang diunduh dari GitHub dan dicocokkan dengan pin**, membaca basis uji `rs_rust_k`. **Sisi Node adalah server tiruan** (hanya mencatat metode yang sampai), sehingga yang terbukti adalah **perutean dan skrip**, bukan logika Node; kesamaan badan Node dan Rust sudah dibuktikan di doc 24 dan suite diff sebelumnya, tidak diulang di sini.

Hasil: **42 pemeriksaan lulus pada lima putaran berturut-turut** (dua varian awal skrip uji menemukan galat di skrip uji, bukan di `rust-cutover.sh`: `ls` pada dua folder mencetak judul, `fail_timeout`, fixture dua `location /api/` pada satu baris, dan log baru). Isi:

- Sebelum apply: GET ke Node. `preflight` lulus dan tidak mengubah apa pun; dengan Rust mati keluar 1 (GAGAL `/health` dan `/ready`).
- `apply`: jawaban salah tidak mengubah apa pun; `PASANG` memasang tepat satu baris; situs tanpa baris itu **identik byte demi byte** dengan aslinya; selisihnya hanya 1 baris.
- Perutean sesudah apply (log Nginx `$upstream_addr`): GET dan HEAD ke `127.0.0.1:3102` (Rust); POST, PUT, DELETE, OPTIONS ke `127.0.0.1:3101` (Node); `/api/pppoe/areas/abc`, `/api/pppoe/users`, `/api/auth/session`, dan `/something` tidak berubah. Badan lewat Nginx sama dengan badan Rust langsung (hash sama); `Cache-Control: no-store`.
- Log khusus berisi baris `waktu|GET|200|0.003|127.0.0.1:3102|200|0.003`, tanpa cookie atau query.
- `apply` kedua: tidak ada yang berubah (tanpa baris kedua, tanpa cadangan baru).
- Rust dimatikan: GET dijawab Node lewat cadangan (rantai hulu `3102, 3101`), POST sampai ke Node tepat satu kali dan Rust tidak dicoba. **Setelah Rust hidup lagi, Nginx masih menahan Rust selama `fail_timeout` (10 detik bawaan)**, baru kemudian GET kembali ke Rust (diuji).
- `rollback`: baris dicabut, situs identik dengan aslinya, GET kembali ke Node; `rollback` kedua tidak mengubah apa pun. `apply`, lalu `rollback --purge`: tiga berkas hilang dan situs identik.
- `nginx -t` menolak (fixture: folder `conf.d` yang tidak dimuat Nginx, sehingga variabel tidak dikenal): semuanya dikembalikan, tanpa reload, GET tetap ke Node. Ini juga menjadi jaring pengaman untuk server yang `nginx.conf`-nya tidak memuat `conf.d/*.conf`.
- Penolakan: dua `location /api/ {` dalam satu situs; Rust mati saat `apply`.
- Aplikasi nyata di VM: counter PM2, checksum `/etc/nginx`, dan pid master Nginx aplikasi tidak berubah.

**Satu kegagalan yang pada saat itu tidak dapat dijelaskan (SEKARANG DIJELASKAN di doc 28).** Pada satu dari sekitar delapan putaran, dua pemeriksaan (GET sesudah `rollback --purge`, dan GET sesudah `apply` yang ditolak) melihat GET masih dijawab Rust. Gladi 20 putaran (Tahap 4D) menemukan penyebabnya: **salinan situs yang ditaruh `rust-cutover.sh` di sebelah situs ikut dimuat Nginx** (folder `sites/*` di instans uji), dan salinan itu masih memuat baris include. Skrip sudah diperbaiki (cadangan di `/var/backups/salfanet-rust-cutover`). Selain itu, ada jeda singkat reload yang nyata (doc 28 §3). Akibat praktis: **setelah `apply` atau `rollback`, tunggu beberapa detik dan buktikan lewat log `salfanet-areas.log` (kolom hulu), jangan hanya percaya pada keluar skrip.** Skrip menyatakan GAGAL dan keluar 1 bila `nginx -s reload` gagal.

Catatan operasional: proses master Nginx uji yang saya jalankan dua kali tidak berhenti oleh skrip uji sendiri (`-s quit`); saya menghentikannya dengan pid dan menambahkan penghentian cadangan pada skrip uji. Tidak ada proses uji tersisa, dan master Nginx aplikasi tidak disentuh.

## 4. Kontrak skema (Langkah 5)

`crates/domain/tests/schema_contract.rs` (dijalankan oleh `cargo test --workspace` dan satu langkah bernama di CI) membaca `backend/prisma/schema.prisma` dan setiap string SQL di `crates/domain/src` yang menyebut `pppoe_areas`, lalu memeriksa kolom `pppoe_areas` dan `pppoe_users` (tabel yang dibaca endpoint area; referensi berkualifikasi `a.name` selalu diperiksa, yang tidak berkualifikasi hanya bila pernyataan menyebut satu tabel). Gagal dengan pesan: `pppoe_areas.isActive is read by Rust (crates/domain/src/catalog.rs) but is not a column in backend/prisma/schema.prisma ... Rust would answer 500 ... Nginx does NOT fall back to Node on a 500.` Empat kontrol: kolom dihapus terdeteksi, kolom diganti nama terdeteksi, `@map` diikuti, dan skema tak berubah lulus; ada juga batas bawah jumlah referensi yang diperiksa agar tes tidak lulus kosong. Workflow `rust.yml` sekarang juga berjalan bila `backend/prisma/schema.prisma` berubah (sebelumnya hanya bila `backend-rust/**` berubah, sehingga perubahan skema di Node tidak memicunya).

Batas: pengurai teks, bukan pengurai SQL/Prisma penuh; hanya dua tabel yang diawasi (kolom tabel lain di pernyataan yang sama tidak diperiksa); tidak memeriksa tipe kolom, hanya nama; tidak berlaku bila skema di server berbeda dari git; tidak ada pemeriksaan saat update di server (K5 tetap terbuka untuk versi itu).

## 5. Pemantauan minimum dan ambang "batalkan" (tanpa alat baru)

Hanya yang sudah ada: log Nginx khusus path, `/metrics` Rust, `pm2`, `ps`, dan `mysql`. **Angka ambang di bawah adalah usulan untuk disetujui Tian, bukan hasil pengukuran produksi.**

**Garis dasar (sebelum `apply`, dicatat Tian):** (1) `pm2 status` (counter restart); (2) 30 permintaan `curl -w '%{time_total}\n'` ke path itu lewat Nginx lokal dengan cookie sesi admin, urutkan, catat median dan nilai ke-29 (perkiraan p95); (3) `SHOW GLOBAL STATUS LIKE 'Threads_connected'`; (4) `free -m`; (5) jumlah 5xx path itu dari log Nginx yang ada bila tersedia.

**Selama pengamatan** (menit 0-30 tiap 5 menit, lalu tiap jam sampai 24 jam):

| Sinyal | Perintah | Batalkan bila |
|---|---|---|
| 5xx path ini | `awk -F'|' '$3>=500' /var/log/nginx/salfanet-areas.log \| tail` | ada 5xx di atas garis dasar selama 2 menit berturut-turut, atau satu galat kueri/skema berulang |
| Latensi sisi Nginx | `awk -F'|' '{print $4}' ... \| sort -n` (nilai ke-95 persen) | di atas 2x garis dasar selama 5 menit berturut-turut |
| Cadangan terpakai | baris yang kolom hulunya memuat `,` (dua hulu) | lebih dari 1 persen permintaan dalam 5 menit, atau terus muncul lebih dari 2 menit (Rust tidak sehat) |
| `cache_invalidation_failures_total` | `curl -s 127.0.0.1:3002/metrics \| grep cache_invalidation_failures_total` | **naik sama sekali** (di 4A tulis tidak lewat Rust, jadi seharusnya tetap 0 atau tidak ada) |
| Jumlah sampel `http_request_duration_seconds` | `curl -s 127.0.0.1:3002/metrics \| grep http_request_duration_seconds_count` | tidak naik padahal log Nginx menunjukkan GET ke Rust (metrik tidak mencerminkan trafik) |
| RSS Rust | `ps -o rss= -p $(pm2 pid salfanet-rust)` | di atas 150 MB, atau naik terus lebih dari 50 MB per jam (uji staging: 20 sampai 23 MB di bawah beban) |
| Koneksi database | `SHOW GLOBAL STATUS LIKE 'Threads_connected'` | naik lebih dari 10 (ukuran pool Rust) di atas garis dasar |
| Restart | `pm2 status` | `salfanet-rust` restart lebih dari sekali, atau counter aplikasi naik di luar jadwal yang dikenal |

Tian juga membatalkan bila ada keluhan fungsi (daftar area, pembuatan area, formulir registrasi, aplikasi admin mobile) tanpa menunggu angka.

## 6. Risiko sisa

1. Perilaku produksi nyata (TLS, Cloudflare Tunnel, `CF-Connecting-IP`, cookie `__Secure-`, HTTP/2) tidak diuji. 2. `conf.d/*.conf` dan `snippets/` pada Nginx server Tian belum diperiksa; bila tidak dimuat, `nginx -t` menolak dan skrip mengembalikan semuanya (diuji dengan fixture). 3. Format situs `salfanet` di server nyata bisa berbeda dari salinan di repo (skrip menolak bila tidak ada tepat satu `location /api/ {`). 4. Rust membaca database langsung setiap GET (tanpa cache Redis 300 detik): beban MySQL lebih tinggi pada tabel besar dibanding Node; belum diukur dengan tabel produksi. 5. Hasil pengukuran doc 24 tidak menghasilkan kesimpulan performa (pagar (d) tidak lulus); **tidak ada klaim performa** di sini, hanya kriteria "tidak lebih buruk dari garis dasar". 6. Perubahan skema Node yang tidak menyentuh kolom yang dicakup uji kontrak tetap bisa memecahkan Rust. 7. Reload Nginx: pekerja lama bisa menjawab sebentar (§3). 8. Setelah rollback Node bisa menyajikan cache `pppoe:areas` yang basi: Tian menjalankan `redis-cli -p 6379 DEL pppoe:areas`. 9. Rust belum menerima trafik pelanggan nyata sama sekali.

## 7. Checklist hari-H untuk Tian

**Syarat sebelum hari-H:** PR pin (#290) dan PR 4C di-merge; server Tian sudah menjalankan update web dengan `RUST_BACKEND_ENABLED=true` dan `RUST_BACKEND_RELEASES_URL` terisi, sehingga `bash deploy/rust-backend.sh status` menunjukkan `enabled: yes`, `pinned: rust-v0.1.0`, `installed: ... 5a12b397...`, `pm2: registered`, `health: ok`; ambang di §5 disetujui; hari dan jam dipilih Tian (K4: dini hari hari kerja, Tian hadir dan memantau 24 jam; hindari penagihan, update web, dan cron berat; tidak bersamaan dengan restart terjadwal).

**Siapa dan berapa lama:** Tian sendiri (K12), server Tian. Kira-kira 15 menit persiapan, 5 menit pasang, 30 menit verifikasi, pengamatan sampai 24 jam.

1. Catat garis dasar (§5). Simpan salinan situs: `mkdir -p /var/backups/salfanet-rust-cutover && cp -p /etc/nginx/sites-available/salfanet /var/backups/salfanet-rust-cutover/salfanet.bak-4a` (**jangan** menaruh salinan di folder yang dimuat Nginx, mis. `sites-available` bila dimuat langsung, `sites-enabled`, atau `conf.d`: lihat doc 28 §2).
2. `bash deploy/rust-cutover.sh preflight`. Semua OK. Bila ada GAGAL: berhenti.
3. Bandingkan jawaban sebelum trafik: `redis-cli -p 6379 DEL pppoe:areas`, lalu dengan sesi admin uji `curl` ke Node (3001) dan Rust (3002) untuk `GET /api/pppoe/areas`; badan harus sama.
4. `bash deploy/rust-cutover.sh apply`, ketik `PASANG`. Tunggu beberapa detik.
5. Verifikasi (5 menit): `bash deploy/rust-cutover.sh status`; buka daftar area di web admin dan aplikasi mobile; lihat baris terbaru `salfanet-areas.log` (kolom hulu = `127.0.0.1:3002`); buat satu area uji lewat UI (tulis lewat Node, kolom hulu `127.0.0.1:3001` untuk POST) dan pastikan muncul di daftar.
6. Pengamatan 30 menit lalu 24 jam sesuai §5.

**Tanda berhasil (semua, 24 jam):** tidak ada 5xx di atas garis dasar; latensi tidak lebih buruk dari garis dasar; cadangan tidak terpakai; `cache_invalidation_failures_total` tidak naik; RSS Rust stabil; koneksi database tidak menembus pool; tidak ada restart baru; tidak ada keluhan.

**Tanda batal:** salah satu baris di §5 terpenuhi, atau keputusan Tian.

**Batalkan:** `bash deploy/rust-cutover.sh rollback`, tunggu beberapa detik, `redis-cli -p 6379 DEL pppoe:areas`, buktikan di log (hulu `127.0.0.1:3001`) dan lewat UI; Rust boleh dibiarkan hidup tanpa trafik atau `pm2 stop salfanet-rust`. Jangan menghapus salinan di `/var/backups/salfanet-rust-cutover` sampai pengamatan selesai.

## 8. Keputusan yang menunggu Tian

1. Hari dan jam cutover (K4 sudah memutuskan bentuknya, belum waktunya).
2. Persetujuan ambang di §5 (usulan).
3. Urutan merge: #290 (pin), lalu PR 4C; dan kapan server Tian menyalakan bendera di `backend/.env` (K12).
4. Apakah log khusus `salfanet-areas.log` boleh dibuat di `/var/log/nginx` (tanpa cookie, query, IP) dan perlu rotasi (logrotate bawaan Nginx mencakup `/var/log/nginx/*.log`, belum diperiksa di server nyata).
5. Pemeriksaan skema saat update di server (K5): hanya uji CI yang ada sekarang.
6. Penyebab kenaikan counter PM2 dev (§2) diperiksa Tian.

## 9. Matriks belum teruji

| Area | Status |
|---|---|
| Server produksi: Nginx, `conf.d`, `snippets`, nama situs, port | belum diuji |
| TLS, Cloudflare Tunnel, HTTP/2, `CF-Connecting-IP`, cookie `__Secure-` | belum diuji |
| Node asli di belakang Nginx uji (Node di uji ini tiruan) | belum diuji pada Langkah 4; badan Node = Rust dari doc 24 |
| Rust dengan trafik nyata, tabel produksi besar, beban MySQL tanpa cache | belum diuji |
| PM2 cluster atau beberapa instance Node | belum diuji |
| `pnpm install/build`, `prisma db push`, rollback `.next.prev` dengan langkah Rust aktif | belum diuji (stub) |
| Ubuntu 20.04, Debian nyata, aarch64, VPS kecil, pembaruan bersamaan | belum diuji |
| Pemadaman jaringan nyata, batas laju atau gangguan GitHub | belum diuji |
| Jeda reload dan pekerja lama | diukur di doc 28 (dalam 3 detik semua beres pada 20 putaran); kegagalan lama dijelaskan di doc 28 |
| Ambang pemantauan di produksi; rotasi log; alarm | belum ada |
| Pengukuran performa | tidak ada klaim (pagar (d) doc 24 tidak lulus) |
| RouterOS, FreeRADIUS, cron, billing, payment, isolir | tidak disentuh dan tidak diuji |
