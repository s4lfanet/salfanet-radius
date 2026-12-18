# 19 — Rencana Tahap 3A (analisis saja; belum ada kode)

Dibuat 18 Des 2026 di atas `master` ce0e5579. **Tidak ada implementasi sebelum Tian memilih opsi pembatas dan daftar endpoint.**

## Keputusan pemilik (Tian, 18 Des 2026)

1. **Pembatas laju: opsi C.** Tetap di memori, tanpa kode baru. **Aturan cutover (ADR 019): satu path + method hanya dilayani SATU backend pada satu waktu, tanpa pembelahan persen.** Opsi A (Redis) dan B (`limit_req` Nginx) tidak dikerjakan sekarang.
2. **Disetujui, dikerjakan berurutan, satu commit per endpoint:** `GET /api/public/areas`, `GET /api/public/promo-banners`, `GET /api/public/company`.
3. **`GET /api/public/stats` DITUNDA.** Alasan: salah satu hitungannya membaca tabel voucher hotspot (`hotspotVoucher`, `status = 'ACTIVE'`), yaitu domain hotspot yang tidak boleh disentuh tanpa persetujuan terpisah. Tidak dikerjakan di tahap ini.
4. Aturan khusus: `public/company` menyalin perilaku lama apa adanya (string kosong menjadi null lewat `||`; jawaban 200 berisian kosong tanpa kunci `speedtestUrl` saat galat); `public/promo-banners` menyalin urutan `order` lalu `createdAt` desc tanpa penentu seri; `public/areas` paritas penuh tanpa pengecualian ADR 018 (galat lama tidak membocorkan pesan database). Fitur flag default OFF: Nginx tidak diubah dan tidak ada trafik ke Rust; di demo lokal proxy tetap ke Node kecuali `RUST=on`.

## Hasil implementasi

Lihat bagian "Tahap 3A" di `15-implementation-progress.md`. Analisis di bawah ini dipertahankan sebagai riwayat keputusan.

## A. Pembatas laju bersama

### Fakta yang diperiksa di repo

- Kode lama (`backend/src/server/middleware/rate-limit.ts`) menghitung di **Redis bila ada, jika tidak di memori proses**. Kunci Redis: `ratelimit:{ip}:{path}`, `INCR` lalu `EXPIRE` pada hitungan pertama (skrip Lua).
- Kuncinya memuat **path**. Selama Nginx mengirim satu path (dan method) ke satu backend saja, tidak ada dua pembatas yang menghitung rute yang sama.
- Redis hanya muncul sebagai baris yang dikomentari di `backend/.env.example` (`# REDIS_URL=...`). Tidak ada skrip pasang, unit systemd, atau dokumen deploy di repo yang memasang Redis. **Dugaan (belum diverifikasi di server nyata): kebanyakan instalasi memakai pembatas memori Node.** Tian perlu mengonfirmasi apakah VPS produksi menjalankan Redis.
- Temuan kecil di kode lama: `process.env.REDIS_URL || process.env.REDIS_HOST ? redis://HOST:PORT : default` terurai sebagai `(A || B) ? ... : ...`, sehingga `REDIS_URL` diabaikan dan hanya `REDIS_HOST`/`REDIS_PORT` yang dibaca. Tidak diubah.
- Tidak ada konfigurasi Nginx di repo yang memakai `limit_req`.
- Dari 26 endpoint yang kini di Rust, hanya `GET /api/company/info` dibatasi.

### Opsi

| | A. Redis di Rust | B. `limit_req` di Nginx | C. Tetap di memori, cutover satu sisi per rute |
|---|---|---|---|
| Hitungan bersama Node dan Rust | Ya (kunci sama dengan Node bila Redis dipakai Node) | Satu tempat, tetapi **menggantikan** pembatas aplikasi | Tidak dibagi, **tidak perlu** bila satu path hanya dilayani satu backend |
| Perlu Redis | Ya; bila Redis tidak ada, jatuh ke memori (sama dengan kini) | Tidak | Tidak |
| Kode baru | Klien Redis, skrip Lua, timeout, pemutus sirkuit | Tidak (konfigurasi) | Tidak (sudah ada) |
| Mengubah produksi | Tidak | **Ya**: konfigurasi Nginx (butuh persetujuan Tian; bukan wewenang saya) | Hanya aturan cutover |
| Paritas perilaku | Tinggi bila kunci/TTL sama | **Rendah**: algoritma beda (leaky bucket), kunci `$binary_remote_addr` bukan urutan header `cf-connecting-ip`/`x-real-ip`/`x-forwarded-for`, badan 429 bawaan Nginx bukan JSON lama | Sama (sudah diuji identik, 9 kasus + jendela 60 detik) |
| Uji di sini | Perlu server Redis (tidak ada di mesin ini; Redis asli hanya di Linux) | Perlu Nginx | Sudah |
| Risiko utama | Redis mati/lambat menambah latensi atau menolak; dependensi baru; kunci tak cocok dengan ioredis | Perilaku berubah untuk Node juga; salah kunci di belakang Cloudflare | Hitungan terbagi dua bila rute dibelah (canary persen) atau Rust gagal lalu Nginx mengulang ke Node: klien dapat sampai dua kali batas sementara |

### Perilaku bila Redis mati (syarat dari Tian: gagal terbuka, bukan menolak semua)

Berlaku untuk opsi A. Aturan yang diusulkan: setiap operasi Redis punya batas waktu pendek (mis. 100 ms); bila gagal atau lewat batas, hitung di memori lokal untuk permintaan itu (seperti kode lama), dan pemutus sirkuit melewati Redis selama beberapa detik agar tidak menambah latensi di setiap permintaan. Redis mati **tidak pernah** menghasilkan 429 atau 5xx dengan sendirinya. Bila Rust sendiri sakit, Nginx tetap bisa mengembalikan rute ke Node (`proxy_next_upstream` atau cabut path dari berkas include), dan pembatas Node (memori atau Redis) berlaku seperti sebelumnya.

### Rekomendasi: **C sekarang**, dengan aturan; A hanya bila Redis memang ada di produksi

1. Nyatakan aturan cutover: **satu path + method dilayani tepat satu backend pada satu waktu**; tidak ada pembelahan persen untuk rute yang punya pembatas; rollback = cabut path dari berkas include Nginx (hitungan di proses itu hilang; itu sama dengan restart Node hari ini).
2. Tidak ada kode baru; risiko terendah; paritas sudah terbukti.
3. Bila Tian mengonfirmasi produksi memakai Redis dan ingin hitungan terbagi saat transisi, kerjakan A sebagai tahap terpisah, dengan antarmuka `Limiter` (memori | Redis), memori sebagai fallback, dan uji pada Redis asli di Linux (staging) sebelum diaktifkan.
4. B tidak direkomendasikan sebagai pengganti (mengubah perilaku dan konfigurasi produksi); boleh sebagai lapisan tambahan oleh operator, di luar migrasi ini.

**Keputusan yang dibutuhkan dari Tian:** (1) pilih C, A, atau B; (2) apakah VPS produksi menjalankan Redis; (3) setuju dengan aturan "satu rute, satu backend" sebagai syarat cutover.

## B. Kandidat endpoint GET berikutnya

Dipilih dari 311 endpoint GET yang belum dimigrasi (matriks paritas, doc 08). Kriteria: data kecil, tanpa efek samping, tanpa autentikasi rumit, tanpa RADIUS/router/billing/payment, dan tidak memanggil layanan luar. Keempat kandidat publik (tanpa login), semuanya di bawah `/api/public/`, dibaca oleh halaman login dan aplikasi seluler. **Tidak satu pun memakai pembatas laju di kode lama** (diperiksa), jadi tidak bergantung pada bagian A.

| # | Endpoint | Apa yang dilakukan | Alasan | Risiko | Tes yang dibutuhkan |
|---|---|---|---|---|---|
| 1 | `GET /api/public/areas` | Area aktif (`id`, `name`), urut nama | Satu tabel, dua kolom; urutan `ORDER BY name` sudah dipakai endpoint area admin | Galat 500 berupa isi tetap `{"success":false,"areas":[]}` (tanpa pesan database, jadi **tidak butuh pengecualian ADR 018**); collation untuk urutan | 200 terisi (campuran aktif/nonaktif, aksen, huruf besar-kecil), kosong (`areas:[]`, harus tetap dibandingkan dengan 200 terisi lebih dulu), 500 (tabel diganti nama), urutan kunci, negative control |
| 2 | `GET /api/public/promo-banners` | Banner aktif untuk slideshow pelanggan | Satu tabel kecil (`promo_banners`), tanpa autentikasi | `ORDER BY order ASC, createdAt DESC` tidak punya penentu seri (baris dengan `order` dan `createdAt` sama berurutan sesuai MySQL); `linkUrl`/`title` bisa null; 500 berupa pesan tetap `Failed to load promo banners` | 200 terisi (urutan `order`, seri `createdAt`, null), kosong, 500, urutan kunci, negative control |
| 3 | `GET /api/public/company` | Nama, logo, telepon, footer, zona waktu perusahaan untuk login | Satu baris, sudah ada `company.rs` | **Semantik `||` JavaScript**: string kosong menjadi `null` atau `''` tergantung kolom (mis. `name || ''`, `logo || null`, `timezone || 'Asia/Jakarta'`); pada galat kode lama menjawab **200** dengan isian kosong dan **tanpa kunci `speedtestUrl`**; tabel kosong juga 200 dengan isian kosong | Baris dengan nilai `''`, `NULL`, spasi, emoji; tabel kosong; tabel hilang (galat) dengan kunci yang tidak sama persis dengan jalur normal; urutan kunci; negative control |
| 4 | `GET /api/public/stats` | Dua hitungan dibulatkan ke bawah per 10, plus angka tetap | Hanya `COUNT`; tidak ada data pribadi | **Perlu keputusan Tian**: salah satu hitungan memakai tabel voucher hotspot (`status = 'ACTIVE'`). Hanya baca dan bukan paket, tetapi menyentuh domain hotspot. `uptime: 99.9` dan `coverage: "10+ Kelurahan"` adalah teks tetap di kode lama dan disalin apa adanya (dan itu **bukan** ukuran sebenarnya). `Math.floor(n/10)*10` | Hitungan 0, 9, 10, 19, 20 (batas pembulatan), data besar, 500, urutan kunci, `99.9` tercetak sama, negative control |

### Sengaja tidak dipilih

| Endpoint | Alasan |
|---|---|
| `GET /api/public/profiles` | Menghitung `displayPrice` dengan PPN: logika harga/penagihan. Menunggu persetujuan terpisah |
| `GET /api/public/payment-gateways` | Payment, plus layanan QRIS |
| `GET /api/public/apk-releases` | Membaca berkas dan memanggil GitHub (jaringan luar) |
| `GET /api/public/push-config`, `GET /api/push/vapid-public-key` | Membaca berkas akun layanan Firebase / kunci dari konfigurasi; kecil tetapi menyentuh rahasia |
| `GET /api/health` | Berisi `uptimeSeconds` dan `timestamp` yang berubah tiap panggilan (tidak bisa dibandingkan), dan memindahkannya akan menyembunyikan kesehatan Node |
| `GET /api/uploads/*`, `GET /api/pwa/icon` | Menyajikan berkas |
| `GET /api/evoucher/*`, `GET /api/pay/*` | Voucher dan pembayaran |
| `GET /api/cron/*`, `GET /api/system/radius`, `GET /api/sessions/*` | Cron, RADIUS, sesi |
| `GET /api/settings/*`, `GET /api/permissions/*`, `GET /api/addon-types` | Perlu login admin/izin (bisa dikerjakan nanti; pembaca izin sudah ada) |

### Urutan kerja bila disetujui

`public/areas` → `public/promo-banners` → `public/company` → (`public/stats` bila Tian setuju). Satu endpoint per commit; untuk masing-masing: handler + fungsi domain, pembanding paritas peka urutan (`diff.mjs`), tes 200 terisi / kosong / galat / negative control, lalu `fmt`, `clippy -D warnings`, `test --workspace`, `build --release`. Rute **tidak** dialihkan Nginx; di demo lokal tetap ke Node kecuali `RUST=on`. Tidak ada penulisan, tidak ada tabel yang disentuh selain membaca.

Sebelum itu satu pekerjaan kecil pada pembanding: `diff.mjs` kini membandingkan kasus 200 dan variasi query, tetapi **belum punya mode kasus kosong/galat** (tabel dikosongkan, tabel diganti nama). Skrip `company-info-diff.mjs` sudah punya kerangkanya dan akan dijadikan dasar (satu skrip generik per endpoint publik, parameter: path, tabel, daftar kasus).

### Yang belum teruji (akan tetap begitu setelah tahap ini)

Linux asli, MySQL asli, beban, RouterOS 6, Redis, dan perilaku di belakang Nginx/Cloudflare sungguhan (kita hanya mengirim `x-real-ip` buatan).

### Rollback

Tahap ini hanya menambah kode dan dokumen di `backend-rust/` dan `docs/`; rollback = `git revert` commit tahap. Karena Nginx tidak dialihkan, tidak ada trafik yang tersentuh.
