# 25. Tahap 4A: rencana cutover produksi pertama (analisis dan dokumen saja)

Status: **menunggu keputusan Tian**. Dokumen ini tidak mengubah kode, Nginx, PM2, FreeRADIUS, database, produksi, atau VM dev. Dasar: master `4c230b9e` (memuat #278 sampai #287). Rust belum menerima trafik dan Nginx produksi belum diubah. Rujukan: ADR 019 (satu path satu backend), ADR 020 (aturan cutover tulis dan cache Redis lama), ADR 021 (aturan uji Redis), doc 21 (rencana 3B, kriteria ukur), doc 22 (paket area), doc 24 (Nginx staging dan pengukuran).

## 1. Cakupan

**Hanya `GET /api/pppoe/areas`** (dan `HEAD` yang ikut menyertainya di Nginx). Ini baca saja.

Tidak ikut, dan tetap dilayani Node:

- `POST`, `PUT`, `DELETE /api/pppoe/areas`. Kode tulis Rust ada dan lulus uji, tetapi fitur tulis tetap **default OFF** dan tidak dirutekan.
- Semua endpoint lain yang sudah ada di Rust (`company/info`, `public/*`, `settings/company`, `permissions/role-templates`, dashboard, invoice, pelanggan, dan seterusnya), serta semua paket lain (PPPoE/hotspot, billing, payment, isolir, RADIUS, cron).
- Notifikasi dan instalatur (penulis kedua di Node, belum diputuskan).

Alasan memilih path ini:

1. Satu-satunya pembaca dan penulis kunci cache `pppoe:areas` adalah route ini sendiri (diperiksa: `CACHE_KEYS.areas` hanya dipakai `pppoe/areas/route.ts`). Tidak ada pembaca lain yang bisa menyajikan data basi.
2. Tidak menyentuh RouterOS, FreeRADIUS, atau uang. Tabel hanya `pppoe_areas` dan hitungan pelanggan per area.
3. Paritas sudah dibuktikan di staging (MySQL 8.0.46, plus MariaDB 10.11 lokal): `diff.mjs` 498 sampai 514 permintaan dengan 8 aktor, urutan kunci ikut dibandingkan, tanpa selisih.
4. Rollback sederhana: kembali ke Node; tidak ada data yang berpindah penulis.

Batas yang disengaja dan harus dipahami semua pihak:

- **Satu backend per path dan metode (ADR 019).** Setelah cutover: `GET` dan `HEAD` dilayani Rust; `POST`, `PUT`, `DELETE`, dan `OPTIONS` tetap dilayani Node. Ini berbeda dari konfigurasi uji doc 24 (seluruh path ke Rust); konfigurasi 4A **harus memisahkan metode** (lihat 3.2) dan diuji ulang di staging.
- Penulis area tetap Node. Setelah menulis, Node menghapus kunci `pppoe:areas` (perilaku lama, tidak berubah). Karena `GET` tidak lagi dilayani Node, kunci itu menjadi tidak terbaca siapa pun; tidak ada data basi yang bisa muncul dari Redis. Rust tidak memakai cache dan tidak perlu menghapus kunci pada skenario ini (kode `cache.rs` hanya aktif bila tulis Rust dirutekan, yang tidak terjadi di 4A).
- **Perbedaan perilaku yang diketahui, bukan perbedaan kontrak:** kode lama menjawab dari cache Redis sampai 300 detik, jadi `userCount` per area bisa basi hingga lima menit (membuat pelanggan tidak menghapus kunci). Rust menghitung dari database setiap permintaan, jadi selalu mutakhir. Isi dan urutan kunci sama; yang berbeda hanya kesegaran. Ini harus diumumkan di changelog (keputusan K7).
- **Beban database bergeser.** Node melayani sebagian besar permintaan dari Redis (murah); Rust memukul MySQL setiap kali (kueri `findMany` dengan hitungan pelanggan per area). Pada tabel berukuran produksi ini bisa menjadi biaya, bukan penghematan. Belum diukur (lihat bagian 4 dan 7).

## 2. Prasyarat sebelum menyentuh produksi

Status: **terbukti** (dibuktikan dengan uji dan ada di repo), **belum teruji**, atau **belum ada** (mekanisme belum dibuat).

| # | Prasyarat | Status | Bukti atau kekosongan |
|---|---|---|---|
| P1 | Paritas isi, status, header, urutan kunci `GET /api/pppoe/areas` (8 aktor, 401/403, kosong, galat) | **terbukti** | doc 22, `diff.mjs`, MySQL 8.0.46 dan MariaDB 10.11 |
| P2 | Perilaku Nginx: GET ke Rust, cadangan Node untuk GET, tulis tidak berpindah (grup `rust_only`), rollback dengan mencabut include | **terbukti di staging** untuk paket seluruh path | doc 24, `checks.mjs` 21 pemeriksaan. **Belum teruji untuk konfigurasi 4A (GET saja ke Rust, tulis ke Node)**; harus diuji ulang |
| P3 | Cookie sesi lewat HTTPS (`__Secure-next-auth.session-token`) dan `NEXTAUTH_URL` https di Rust | **belum teruji** | hanya tes unit pada konfigurasi; staging memakai HTTP dan cookie tanpa awalan |
| P4 | TLS dan Cloudflare Tunnel di staging (header `CF-Connecting-IP`, `X-Forwarded-Proto`, kompresi, HTTP/2 di depan Nginx) | **belum teruji** | tidak ada di VM dev |
| P5 | Pembatas laju di belakang Nginx (ADR 019: hitungan per proses, satu path satu backend; membaca `cf-connecting-ip`, lalu `x-real-ip`, lalu `x-forwarded-for`) | **terbukti sebagian** | route ini tidak memakai pembatas di kode lama maupun Rust, jadi tidak ada perbedaan untuk 4A; header sudah diteruskan di konfigurasi uji. Pembatas lain (`company/info`) tidak termasuk cakupan |
| P6 | Grup hulu Nginx: GET/HEAD boleh punya cadangan Node (`rust_uji` dengan `backup`), tulis **tanpa** cadangan atau langsung ke Node | **terbukti** (kontrol negatif: tulis di grup cadangan pindah ke Node) | doc 24. Pada 4A tulis memang ke Node, jadi aturan `rust_only` tidak dipakai, tetapi larangan menaruh tulis di grup cadangan Rust tetap berlaku |
| P7 | Perilaku di belakang PM2 cluster / beberapa instance Node | **belum teruji** | `ecosystem.config.js`: backend `fork` 1 instance, frontend `cluster` 1 instance; install lain bisa berbeda. Rust adalah proses terpisah (di luar PM2 cluster); dampak ke Node hanya hilangnya trafik GET area |
| P8 | Tabel area berukuran produksi | **belum teruji** | uji paling besar 500 baris (paritas) dan 60 baris (pengukuran). Tidak diketahui berapa area dan pelanggan per area di produksi |
| P9 | Versi database produksi | **terbukti sebagian** | installer Ubuntu memasang **MySQL**, installer Debian **MariaDB**; Rust diuji di MySQL 8.0.46 dan MariaDB 10.11.20. Versi persis pada server Tian belum diketahui. Koneksi database lewat TLS tidak didukung klien Rust (sqlx tanpa fitur TLS): hanya koneksi lokal |
| P10 | Pemantauan: latensi, 5xx, `cache_invalidation_failures_total`, RSS | **belum ada** | Rust punya `/metrics` (Prometheus) di port yang sama dengan API; belum ada pengumpul, dasbor, atau alarm di produksi. `cache_invalidation_failures_total` hanya bergerak bila tulis Rust dirutekan (tidak di 4A) |
| P11 | Pemasangan Rust otomatis lewat update web (syarat keras) | **terbukti di staging dev (opsional, mati bawaan)** | Tahap 4B, doc 26: 54 pemeriksaan lulus dengan skrip updater asli; belum diuji di produksi atau OS lain; belum ada rilis yang dipin |
| P12 | Rollback diuji di staging untuk konfigurasi 4A | **terbukti di dev VM (instans Nginx uji)** | Tahap 4C-persiapan, doc 27 bagian 3: apply, status, rollback, apply, rollback, dan `--purge` lulus (42 pemeriksaan, lima putaran); satu kegagalan tak terjelaskan pada satu putaran. Node di uji itu tiruan; belum di server nyata |
| P13 | Kecocokan skema: kolom yang dibaca Rust vs `prisma db push` di Node | **terbukti sebagian** | Uji kontrak di CI (doc 27 bagian 4): kolom `pppoe_areas` dan `pppoe_users` yang dibaca Rust harus ada di `schema.prisma`; CI kini juga berjalan saat `schema.prisma` berubah. Belum ada pemeriksaan saat update di server (K5), hanya nama kolom |
| P14 | Biner kompatibel dengan OS yang didukung (Ubuntu 20.04/22.04/24.04, Debian 12/13) | **terbukti sebagian** | CI rilis membangun biner musl statis (tanpa glibc; `ldd`: statically linked, diverifikasi di Ubuntu 22.04). Ubuntu 20.04, Debian nyata, dan aarch64 belum diuji; aarch64 ditolak oleh pemasangan |

**Aturan:** produksi tidak disentuh sebelum P2 (konfigurasi 4A), P3, P4, P10, P11, P12, P13, dan P14 tidak lagi "belum" untuk lingkungan staging. P7, P8, P9 boleh menjadi "tercatat dan diterima" bila Tian memutuskan (K3).

## 3. Mekanisme cutover

### 3.1 Prinsip

- Satu **include Nginx** yang bisa dicabut dalam satu baris, dan satu perintah `nginx -t && nginx -s reload`. Tanpa persentase, tanpa `split_clients`.
- Default **OFF**: tanpa include, semua trafik tetap di Node, sama seperti sekarang. Rust tidak mengubah apa pun sampai include dipasang.
- Dijalankan **oleh Tian** (bukan updater, bukan Claude), pada jendela waktu yang disepakati.

### 3.2 Konfigurasi (rancangan; belum dibuat dan belum diuji)

Berkas include terpisah, misalnya `/etc/nginx/snippets/salfanet-rust-areas.conf`, dimuat dari blok `server` situs `salfanet` **di atas** `location /api/`:

```
# GET dan HEAD ke Rust, dengan cadangan Node untuk kegagalan sambungan atau 502/503/504.
map $request_method $areas_upstream {
    GET     salfanet_rust_areas;
    HEAD    salfanet_rust_areas;
    default salfanet_node_api;      # POST, PUT, DELETE, OPTIONS tetap di Node
}
upstream salfanet_node_api    { server 127.0.0.1:3001; keepalive 32; }
upstream salfanet_rust_areas  { server 127.0.0.1:3002; server 127.0.0.1:3001 backup; keepalive 32; }

location = /api/pppoe/areas {
    proxy_pass http://$areas_upstream;
    # header sama seperti blok /api/ yang ada: Host, X-Real-IP, X-Forwarded-For, X-Forwarded-Proto,
    # CF-Connecting-IP, Cookie/Authorization (ikut bawaan), X-Request-Id
    proxy_next_upstream error timeout http_502 http_503 http_504;   # tanpa non_idempotent
}
```

Catatan: `map` dan `upstream` ada di konteks `http`, jadi berkas itu dimuat dari `conf.d` atau `http {}`; `location` dimuat dari dalam `server {}`. Dua berkas atau satu berkas yang ditempel dengan hati-hati; skrip pemasang harus menangani dua-duanya (bagian 5). Port Rust harus loopback (aplikasi menolak alamat selain loopback). Port 3002 dan nama PM2 `salfanet-rust` adalah usulan; belum diperiksa bentrok di server nyata.

Hal yang menjamin **satu backend per path dan metode**:

- `GET`/`HEAD` hanya ke Rust (Node hanya cadangan saat Rust mati, bukan secara bersamaan); `POST`/`PUT`/`DELETE`/`OPTIONS` hanya ke Node. Tidak ada metode yang dilayani dua backend pada saat yang sama kecuali selama fallback saat Rust mati.
- Tulis area tidak ada di grup yang punya cadangan; `proxy_next_upstream` tidak memuat `non_idempotent`.
- Pembatas laju tidak dipakai route ini (P5).
- Pemeriksaan otomatis (perluas `checks.mjs` di staging, belum ditulis): GET dilayani Rust (`X-Upstream` uji), POST/PUT/DELETE/OPTIONS dilayani Node, Rust dimatikan: GET 200 dari Node, tulis tetap berhasil di Node (berbeda dari paket penuh doc 24 yang menjawab 502).

Opsi alternatif tanpa sentuh Nginx (dicatat untuk bagian 5): route Node `GET /api/pppoe/areas` meneruskan ke Rust di `127.0.0.1` bila bendera aktif dan jatuh ke Prisma bila gagal. Tidak ada perubahan Nginx dan fallback ada di proses, tetapi Node tetap dilewati (tidak mengurangi beban Node, membuktikan Rust di trafik nyata saja) dan mengubah kode produksi route itu.

### 3.3 Urutan langkah (dijalankan Tian; pada jendela sepi, mis. dini hari)

Prasyarat: semua butir P11 sampai P14 dan uji di staging selesai; keputusan K1 sampai K8 dijawab.

1. **Pra-pemeriksaan (tanpa perubahan):** `pm2 status` (catat jumlah restart), `free -m`, `redis-cli -p 6379 ping`, `nginx -t`, simpan salinan situs Nginx (`cp -p … .bak-4a`), catat versi MySQL/MariaDB, jumlah baris `pppoe_areas`.
2. **Pasang biner Rust dan proses PM2** (lewat mekanisme bagian 5), **tanpa trafik**: Rust hidup di `127.0.0.1:3002`. Periksa `GET /health` dan `GET /ready` lokal dan `GET /metrics`; periksa `ss -tnp` bahwa Rust hanya terhubung ke MySQL (dan Redis hanya bila tulis dirutekan, tidak di 4A).
3. **Bandingkan jawaban sebelum trafik:** dengan sesi admin uji (bukan data pelanggan nyata di berkas), `curl` ke Node (3001) dan ke Rust (3002) untuk `GET /api/pppoe/areas`; badan harus sama persis kecuali kemungkinan `userCount` basi di sisi Node (bandingkan setelah `DEL pppoe:areas`).
4. **Hapus kunci cache:** `redis-cli -p 6379 DEL pppoe:areas` (supaya tidak ada data basi di Node saat ia kembali melayani).
5. **Pasang include** (satu baris di situs: `include /etc/nginx/snippets/salfanet-rust-areas.conf;`), `nginx -t`, lalu `nginx -s reload` (bukan restart).
6. **Verifikasi segera (5 menit):** GET lewat domain publik (HTTPS, lewat Cloudflare) mengembalikan 200 dan badan yang sama; `X-Upstream` tidak ada di produksi, jadi gunakan log akses Nginx dengan `$upstream_addr` (butuh format log tambahan yang aman: tanpa cookie dan query) atau metrik Rust `http_request_duration_seconds` (histogram; jumlah sampelnya naik). Buka halaman admin yang memakai daftar area (pelanggan, registrasi, teknisi, kolektor) dan aplikasi admin mobile; buat satu area uji lewat UI (tulis ke Node) dan pastikan muncul di daftar (GET ke Rust).
7. **Pengamatan 30 menit lalu 24 jam:** tanda di 3.4.
8. Tulis catatan di changelog internal; jangan hapus salinan Nginx `.bak-4a` sampai masa pengamatan selesai.

### 3.4 Tanda berhasil dan tanda batalkan

Berhasil (semua, selama 24 jam):

- Rasio 5xx dari path ini sama dengan sebelum cutover (garis dasar dicatat di langkah 1; dasar: 0 5xx pada hari-hari biasa bila memang 0).
- Latensi p95 sisi Nginx tidak lebih buruk dari garis dasar yang sama (kriteria "tidak lebih buruk", **bukan** "lebih cepat"; lihat bagian 4).
- RSS proses Rust stabil (tidak naik terus), CPU Rust rendah, jumlah koneksi database Rust tidak menyentuh batas pool (10 bawaan).
- Tidak ada keluhan fungsi: daftar area, pembuatan area, formulir registrasi.
- `pm2 status` Node tidak berubah (tidak ada restart baru di luar jadwal).

Batalkan (salah satu):

- 5xx dari path ini di atas garis dasar lebih dari dua menit berturut-turut, atau satu 5xx jenis galat kueri/skema yang berulang.
- Badan berbeda dari Node (urutan kunci, jumlah area) pada pemeriksaan acak.
- RSS atau CPU Rust naik terus, atau koneksi database menembus pool.
- Beban MySQL naik nyata dibanding garis dasar (lihat risiko beban database di 1).
- Rust mati lebih dari sekali dalam periode pengamatan.
- Tian memutuskan batal, tanpa harus menunggu angka.

### 3.5 Rollback

Satu baris: hapus (atau komentari) `include …salfanet-rust-areas.conf` dari situs, `nginx -t && nginx -s reload`. Lalu:

1. `redis-cli -p 6379 DEL pppoe:areas` (kunci kembali dipakai Node).
2. Verifikasi: GET path itu dijawab Node (log akses `$upstream_addr` ke 3001) dengan badan yang sama; tulis area tetap berhasil.
3. Proses Rust boleh dibiarkan hidup tanpa trafik atau dihentikan (`pm2 stop salfanet-rust`); keduanya tidak memengaruhi Node.
4. Tidak ada data yang perlu dipulihkan: Rust tidak menulis apa pun di 4A.

Rollback **harus diuji di staging lebih dulu** pada konfigurasi 4A (P12): pasang include, jalankan beban singkat dan tulis area, cabut include, buktikan semua jawaban kembali dari Node dan tidak ada permintaan yang hilang.

### 3.6 Jendela waktu

Usulan: 30 menit pemasangan dan verifikasi pada jam sepi, dengan Tian hadir; pengamatan 24 jam setelahnya; tidak dilakukan bersamaan dengan update web, penagihan massal, atau jadwal cron berat (daftar cron ada di `docs/rust-migration/05-cronjob-inventory.md`). Belum ditentukan: hari dan jam (K4).

## 4. Pengukuran sebelum dan sesudah

Pengukuran 19 Des 2026 (doc 24) **gagal pagar (d)** dan jaringan menjadi langit-langit: laptop lewat VPN dengan RTT sekitar 28 ms; berkas statis seukuran jawaban (13 KB) hanya mencapai 230 sampai 512 rps, setara angka kedua backend. Maka **tanpa pengukuran ulang yang valid tidak ada klaim performa**, baik lebih cepat maupun lebih lambat.

Cara membuatnya valid (disarankan bersama, bukan salah satu):

1. **Pemuat di mesin terpisah yang satu jaringan dengan staging** (VM atau LXC lain di jembatan Proxmox yang sama, RTT di bawah 1 ms, bandwidth gigabit), bukan lewat VPN. Pemuat dan staging tidak berbagi core dengan host yang sama bila mungkin (atau dicatat bila berbagi).
2. **Langit-langit diperiksa dulu:** berkas statis seukuran jawaban asli harus mampu paling sedikit **3 kali** rps backend tertinggi yang diuji; bila tidak, ukuran dikecilkan (mis. 60 area sudah 13 KB; bisa dikurangi, atau gunakan pengujian dengan badan lebih kecil sebagai skenario tambahan) atau jaringan diperbaiki.
3. **Laju tetap (open-loop)** di bawah titik jenuh sebagai ukuran utama (latensi pada laju yang sama dan CPU server per permintaan), plus loop tertutup sebagai pelengkap.
4. **Lebih banyak pengulangan dan putaran lebih panjang** (mis. 10 pengulangan bergantian, 60 detik) supaya rentang antar-pengulangan memenuhi pagar (d); bila tetap lebih dari 15 persen dari median, laporan menandai hasilnya tidak valid.
5. **Adil terhadap cache:** Node diukur dengan cache Redis hangat **dan** setelah `DEL pppoe:areas` (dingin) karena produksi melayani sebagian besar dari cache; Rust tidak punya cache dan membaca database setiap kali.
6. **Data berukuran produksi** (jumlah area dan pelanggan per area mendekati produksi; ukuran diperoleh dari Tian tanpa data pribadi, hanya hitungan) dan sebelum/sesudah dengan perangkat keras yang dicatat.
7. Keenam pagar doc 21 §6 tetap berlaku, termasuk pool koneksi kedua sisi **disamakan** (Node `connection_limit` dan Rust sama) sebelum dibandingkan, dan peak koneksi per database dicatat.
8. Di produksi, **tidak ada beban buatan**. Perbandingan sebelum/sesudah memakai metrik pasif (latensi, 5xx, RSS, CPU, koneksi database) pada jam yang sebanding; bukan klaim performa, hanya pemeriksaan "tidak lebih buruk".

Tanpa 1 sampai 7 yang terpenuhi, kalimat "Rust lebih cepat/hemat" tidak boleh muncul di changelog, README, atau laporan. Tidak ada dalam 4A yang menjanjikan penghematan.

## 5. Risiko, pemantauan, dan pemasangan

### 5.1 Risiko

| Risiko | Deteksi | Mitigasi |
|---|---|---|
| Rust 500 karena skema berubah (kolom diganti Node lewat `prisma db push`) | 5xx di metrik, log Rust; tidak jatuh ke cadangan | uji kontrak skema (K5); pasang hanya biner yang dibangun untuk versi skema yang sama; pertimbangkan `http_500` pada `proxy_next_upstream` **hanya untuk GET** (menyembunyikan galat, jadi hanya bila diputuskan K6) |
| Rust mati atau OOM | PM2 restart, `proxy_next_upstream` memicu cadangan Node (GET tetap 200) | cadangan Node untuk GET; batas memori PM2 untuk `salfanet-rust`; alarm restart |
| Beban MySQL naik (tidak ada cache di Rust) | koneksi database, waktu kueri, CPU MySQL | ukur di data produksi (P8); ukuran pool; opsi menambah cache Rust (kode baru, di luar 4A, harus lewat ADR) |
| Data berbeda dari Node (`userCount` segar vs basi) | pembanding sebelum trafik; umumkan di changelog | diterima atau dihindari dengan membuat Rust juga menyajikan cache (tidak disarankan) |
| Sesi/cookie HTTPS tidak dikenali Rust (Cloudflare Tunnel, `__Secure-`) | 401 di Rust sementara Node 200 | uji di staging HTTPS (P3/P4) sebelum produksi; GET 401 tidak jatuh ke cadangan, jadi pembanding sebelum trafik wajib lewat HTTPS |
| `/metrics` Rust terbuka ke internet | pemeriksaan eksternal | hanya `location = /api/pppoe/areas` yang dirutekan; `/metrics` tidak ada di Nginx; Rust hanya mendengarkan loopback |
| Bentrok port 3002 / nama PM2 / folder pada instalasi lain | `ss -ltn`, `pm2 status` sebelum pemasangan | skrip pemasang memeriksa port, memakai port dari `.env` bila diubah, dan berhenti tanpa mengubah apa pun bila bentrok |
| Update web merusak Nginx atau PM2 saat memasang Rust | log updater, kegagalan `nginx -t` | langkah Nginx idempoten dengan `nginx -t` dan pemulihan berkas lama, sama seperti `deploy/fix-nginx-uploads.sh` |
| Pembatas laju di belakang Nginx menghitung IP Nginx | tidak relevan untuk route ini (tanpa pembatas) | header sudah diteruskan bila nanti dirutekan route berpembatas |
| Dua penulis ke satu domain | tidak ada di 4A | tulis tetap Node; ADR 019/020 |
| Kehabisan memori saat membangun Rust di VPS kecil, mematikan MySQL/FreeRADIUS | OOM killer, `dmesg` | **jangan membangun di VPS produksi** (lihat opsi) |

### 5.2 Pemantauan yang diusulkan (belum ada; K8)

Metrik yang sudah dikeluarkan Rust (`/metrics`, format Prometheus): histogram latensi `http_request_duration_seconds` (dengan label) dari middleware `record_metrics`, dan `cache_invalidation_failures_total` (tidak bergerak di 4A). Yang harus ditambah di luar kode Rust: pengumpul sederhana (cron `curl localhost:3002/metrics` ke berkas, atau Prometheus/Grafana bila sudah ada), alarm 5xx dan restart PM2, log akses Nginx dengan `$upstream_addr` dan `$request_time` (tanpa cookie), serta pemeriksaan harian RSS Rust. Pada VPS kecil kolektor berat tidak realistis: usulkan skrip `deploy/` ringan yang menulis satu baris ringkasan per menit ke log.

### 5.3 Dampak ke web updater (syarat keras)

Fakta dari kode saat ini:

- `backend-rust` **tidak** ada di `pnpm-workspace.yaml` (hanya `frontend`, `backend`, `packages/*`). `pnpm install`/`pnpm build` pada update tidak menyentuh Rust: tidak membangunnya, tidak memasangnya, tidak memulai ulang prosesnya.
- Updater (`backend/src/app/api/admin/system/changelog/route.ts`) menjalankan `git reset --hard origin/master`, `pnpm install`, `prisma db push`, build backend dan frontend, lalu `pm2 reload/restart` empat proses bernama (`salfanet-frontend`, `salfanet-backend`, `salfanet-cron`, `salfanet-wa`), pemeriksaan kesehatan, dan rollback `.next.prev`. Rust tidak ada di daftar itu.
- Skrip updater dibangkitkan oleh route yang **sedang berjalan** (versi lama) saat update. Pembantu seperti `deploy/update-lib.sh` ikut datang lewat `git pull` dan di-`source`; jadi logika baru yang ditaruh di pustaka itu berlaku pada update yang sama, sedangkan logika baru yang ditaruh di route hanya berlaku pada update **berikutnya**.
- Situs Nginx dibuat saat instalasi dan **tidak dilacak git**; pembaruan tidak mengubahnya kecuali lewat skrip idempoten seperti `deploy/fix-nginx-uploads.sh` (memeriksa, mencadangkan, `nginx -t`, memulihkan bila ditolak). Banyak instalasi lama dibuat dengan tangan dan sudah menyimpang dari templat.
- Yang menginstal bukan hanya Tian: Ubuntu 20.04/22.04/24.04 (MySQL) dan Debian 12/13 (MariaDB), kemungkinan RAM kecil.

Akibat: tanpa mekanisme baru, Rust yang dipasang manual akan **tertinggal versi** terhadap Node setelah tiap update (dan skema bisa berubah di bawahnya, P13). Syarat keras Tian: pemasangan Rust harus otomatis lewat update web, atau cutover produksi ditunda sampai mekanismenya ada.

Opsi:

| Opsi | Cara | Keuntungan | Risiko |
|---|---|---|---|
| **A. Bangun di VPS lewat updater** | pasang rustup/cargo, `cargo build --release` di setiap server saat update | tidak butuh artefak rilis | butuh toolchain (ratusan MB sampai lebih dari 1 GB), unduhan dari internet pada tiap server, build lama (menit; pada VM dev build penuh memakai 2 job dan folder `target` 2,8 GB, belum diukur ulang dari nol), **memori build bisa mematikan MySQL/FreeRADIUS di VPS kecil**, kegagalan di tengah menyisakan status setengah jadi, permukaan rantai pasok terbesar. **Tidak disarankan** |
| **B. Biner rilis dari CI (disarankan)** | CI membangun biner release (x86_64, bila perlu arm64) di wadah dengan glibc lama atau target musl statis, mengunggahnya ke GitHub Release beserta `sha256` (dan idealnya tanda tangan); fungsi baru di `deploy/update-lib.sh` mengunduh aset sesuai komit, memverifikasi checksum, menaruhnya sebagai `salfanet-api.new`, menukar atomik, `pm2 reload salfanet-rust`, cek kesehatan lokal, dan memulihkan biner sebelumnya bila gagal | tanpa toolchain di server, cepat, atomik, rollback biner mudah, bisa dikunci ke komit yang sama dengan kode Node (menjawab P13) | CI harus menerbitkan artefak (belum ada: workflow sekarang hanya menguji); butuh jaringan ke GitHub saat update; kompatibilitas glibc (P14); kunci/tanda tangan perlu dikelola; arsitektur selain x86_64 belum ada |
| **C. Paket terpisah (opt-in)** | `deploy/install-rust-api.sh` atau paket `.deb`, dipasang sekali dan diperbarui dengan perintah sendiri, tidak ikut update web | memisahkan risiko; Rust tidak memengaruhi update Node | **tidak otomatis**: melanggar syarat keras bila dianggap wajib; mudah tertinggal versi; hanya cocok bagi yang sengaja memilih |
| **D. Proksi dalam Node (tanpa Nginx)** | route Node meneruskan GET ke Rust bila bendera aktif, jatuh ke Prisma bila gagal | tanpa perubahan Nginx; fallback di proses; rollback = bendera | Node tetap di jalur; mengubah kode produksi route yang sama; Rust tetap perlu dipasang (A/B/C) |

Rekomendasi: **B untuk pemasangan biner, dengan bendera opt-in default OFF dan pemasangan tidak otomatis diarahkan trafik**; pemasangan Nginx include lewat skrip idempoten yang hanya dijalankan bila bendera aktif **dan** biner sehat. Jadi pada instalasi yang tidak mengaktifkan bendera, update web tidak mengubah perilaku apa pun (tetap Node). Mekanisme ini harus dibangun dan diuji di staging (instalasi baru dan jalur update, termasuk kegagalan di tengah) **sebelum** produksi disentuh. Opsi D dicadangkan bila penyuntingan Nginx pada instalasi yang menyimpang terlalu rapuh.

Pekerjaan yang diperlukan (bukan bagian dokumen ini, dicatat agar keputusan tidak dianggap gratis): job rilis CI, fungsi di `update-lib.sh`, entri `salfanet-rust` di `ecosystem.config.js` (default tidak dimulai), skrip Nginx idempoten, dokumentasi, dan uji staging untuk tiga jalur (instalasi baru, update dengan bendera OFF, update dengan bendera ON).

## 6. Keputusan yang butuh jawaban Tian

| # | Keputusan | Rekomendasi |
|---|---|---|
| K1 | Cakupan 4A hanya `GET` (dan `HEAD`) `/api/pppoe/areas` | **Setuju**, tulis tetap Node dan OFF |
| K2 | Urutan: bangun mekanisme pemasangan otomatis (opsi B) dan uji penuh di staging **dulu**, baru produksi; atau ujikan produksi dulu hanya di server Tian secara manual | **Mekanisme dulu**; produksi tidak disentuh sebelum P11 selesai (sesuai syarat Tian). Pemasangan manual di server Tian saja hanya bila Tian menyuruh terpisah dan tetap OFF untuk instalasi lain |
| K3 | Prasyarat yang boleh "tercatat dan diterima" tanpa uji: P7 (PM2 cluster), P8 (tabel produksi), P9 (versi DB persis) | **P7 dan P9 diterima bila dicatat; P8 tidak**: minta Tian hitungan baris `pppoe_areas` dan rata-rata pelanggan per area (angka saja) lalu uji dengan ukuran serupa |
| K4 | Jendela waktu dan penanggung jawab pemantauan 24 jam | **DIPUTUSKAN (Tian menyerahkan ke rekomendasi, 19 Des 2026):** dini hari hari kerja biasa, Tian hadir dan memantau 24 jam; hindari tanggal penagihan dan jatuh tempo, update web, dan cron berat. Hari dan jam persisnya ditetapkan Tian saat produksi siap |
| K5 | Perlindungan kecocokan skema (uji kontrak di CI terhadap `schema.prisma`, atau pemeriksaan saat update) | **Uji kontrak di CI** sebagai syarat rilis biner; pada update gagal-pemeriksaan jangan menyalakan Rust |
| K6 | Menambahkan `http_500` pada `proxy_next_upstream` untuk GET (cadangan Node saat Rust 500) | **Tidak** pada awalnya: menyembunyikan galat; cukup alarm 5xx. Tinjau ulang setelah masa pengamatan |
| K7 | Pengumuman perbedaan kesegaran `userCount` (Rust selalu mutakhir; lama bisa basi sampai 5 menit) | **Terima dan umumkan** di changelog sebagai perbedaan kesegaran, bukan kontrak |
| K8 | Pemantauan minimum (kolektor ringan, alarm 5xx dan restart, log Nginx dengan `$upstream_addr`) | **Wajib sebelum produksi**; bentuknya skrip ringan, bukan tumpukan baru |
| K9 | Arsitektur target dan OS biner rilis (x86_64 glibc lama atau musl statis; arm64 ditunda) | **musl statis atau build di wadah Ubuntu 20.04 untuk x86_64**; arm64 hanya bila ada pengguna |
| K10 | Pembangunan di VPS produksi | **Tidak pernah** (opsi A ditolak) |
| K11 | Bila Nginx pada sebagian instalasi menyimpang: opsi D (proksi dalam Node) sebagai jalur cadangan | **DIPUTUSKAN (19 Des 2026):** simpan sebagai cadangan, tidak dibangun sekarang. Ditinjau lagi hanya bila penyuntingan Nginx terbukti rapuh pada instalasi nyata |
| K12 | Siapa yang menjalankan pemasangan pertama di produksi dan di mana (hanya server Tian) | **DIPUTUSKAN (19 Des 2026):** Tian sendiri, di server Tian, dengan rollback siap; instalasi lain mengikuti hanya setelah masa pengamatan 24 jam lulus. Bendera Rust tetap OFF di semua instalasi lain |

## 7. Matriks "belum teruji"

| Area | Status |
|---|---|
| Konfigurasi 4A (GET Rust, tulis Node) di Nginx | belum diuji (hanya paket penuh di doc 24) |
| TLS, Cloudflare Tunnel, HTTP/2, `CF-Connecting-IP`, cookie `__Secure-` | belum diuji |
| PM2 cluster atau beberapa instance Node di belakang Nginx | belum diuji |
| Tabel area dan pelanggan berukuran produksi; beban MySQL tanpa cache Rust | belum diuji |
| Versi database produksi persis (MySQL atau MariaDB, versi); koneksi database TLS | belum diketahui; TLS tidak didukung |
| Pengukuran performa yang valid (pagar d gagal; jaringan membatasi) | belum ada; tidak ada klaim |
| Pemantauan dan alarm di produksi | belum ada |
| Pemasangan biner otomatis lewat update web | diuji di dev VM (doc 26); belum di produksi, update bersamaan, PM2 cluster, VPS kecil |
| Kompatibilitas biner dengan Ubuntu 20.04/22.04/24.04 dan Debian 12/13 | musl statis: jalan di Ubuntu 22.04; sisanya belum diuji |
| Perubahan skema Node vs kolom yang dibaca Rust | belum ada uji kontrak |
| Rollback konfigurasi 4A di staging | belum diuji |
| Aplikasi mobile admin dan halaman web yang memakai daftar area, di depan Rust | belum diuji dengan klien nyata |
| Penurunan: Rust mati saat beban, sambungan keepalive, `proxy_next_upstream` pada trafik nyata | diuji hanya dengan mematikan Rust pada staging tanpa beban |
| Yang tidak terkait cakupan: RouterOS, FreeRADIUS, cron, billing, payment, isolir | tidak disentuh dan tidak diuji |
