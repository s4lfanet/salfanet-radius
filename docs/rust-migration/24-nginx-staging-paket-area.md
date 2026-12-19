# Tahap 3B, Langkah C: Nginx staging untuk paket area (hasil sebagian)

Cabang `feature/rust-tahap-3b-nginx`. Hanya VM dev (`192.168.54.132`), hanya instans Nginx terpisah di `/opt/rust-staging/nginx` (prefix, pid, log, dan port 8088 sendiri). Nginx aplikasi (80/443), PM2, FreeRADIUS, dan database aplikasi tidak disentuh. Produksi tidak disentuh. Satu path satu backend (ADR 019); tidak ada persentase.

## Berkas

- `backend-rust/compat/nginx-staging/nginx.conf`: tiga hulu. `node_uji` (3101), `rust_uji` (3102 dengan 3101 sebagai `backup`, hanya untuk GET dan HEAD), `rust_only` (3102 tanpa cadangan, untuk metode tulis). Pemilihan lewat `map $request_method`. `proxy_next_upstream error timeout http_502 http_503 http_504` tanpa `non_idempotent`. Header diteruskan: `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Request-Id`; `Cookie` dan `Authorization` ikut secara bawaan. Header `X-Upstream` ditambahkan hanya di instans uji supaya pengujian tahu siapa yang menjawab. `/_static` menjawab 200 tanpa hulu (langit-langit pemuat dan jaringan).
- `rust-paths.off.conf` (semua ke Node), `rust-paths.area.conf` (`location = /api/pppoe/areas` ke Rust), `rust-paths.area-unsafe.conf` (**hanya kontrol negatif**, tulis ikut grup cadangan).
- `checks.mjs`: pemeriksaan perilaku di VM; Redis uji port 6390 dipakai Node dan Rust (bukan 6379).

## Temuan yang mengubah rancangan di doc 21 §5

Rencana awal memakai satu grup `rust_uji` dengan `server node_uji backup` untuk semua metode. Kontrol negatif membuktikan akibatnya: saat Rust mati, **POST dari Nginx pindah ke Node dan tertulis di database Node** (Nginx tidak mengulang metode non-idempoten hanya bila permintaan sudah terkirim; sambungan yang ditolak belum mengirim apa pun). Itu tepat yang dilarang (penulis berpindah diam-diam). Karena itu tulis memakai grup `rust_only` tanpa cadangan: dijawab 502 dan tidak sampai ke database mana pun.

## Hasil `checks.mjs` (VM, MySQL 8.0.46, pasangan bersih `rs_node_k`/`rs_rust_k` dengan 500 area; 21 pemeriksaan, semua lulus)

- (a) Semua path ke Node: GET lewat Nginx sama persis dengan jawaban langsung Node (500 area); Node mengisi cache `pppoe:areas` di Redis uji.
- (b) Path area ke Rust: GET, POST, PUT, DELETE dijawab Rust; baris hanya ada di database Rust; `company/info` tetap dari Node.
- (f) ADR 020: setelah POST lewat Rust kunci `pppoe:areas` hilang; pembaca Node mengisi ulang dari database.
- (c) Rust dimatikan: GET 200 dari Node (`X-Upstream` memuat 3102 lalu 3101, daftar penuh); POST, PUT, DELETE menjawab **502**; POST tidak sampai ke database mana pun.
- Kontrol negatif: dengan tulis di grup cadangan, POST **pindah ke Node** (200, baris di database Node); jadi pemeriksaan ini bisa melihat tulisan yang berpindah.
- (d) Rust dihidupkan lagi: melayani path lagi; `DEL pppoe:areas` saat peralihan meninggalkan kunci kosong.
- (e) Rollback (cabut include, `nginx -s reload` hanya instans uji): GET dan POST kembali ke Node; Node menghapus kunci cache setelah tulisnya.

## Pengukuran dengan pemuat di laptop

Alat: autocannon 9.0.0 (Node 24.22.1) di laptop Windows 11, Ryzen 5 5600H (6 core, 12 thread), 13,9 GB RAM, lewat jaringan VPN (10.8.0.2) ke VM; 4 thread pekerja. Port 8088 dibuka di `ufw` VM **hanya** untuk 10.8.0.2 (izin Tian; aturan dihapus di Langkah D). VM: LXC Ubuntu 22.04, 4 vCPU, 4 GB RAM, MySQL 8.0.46, Node v22.23.4, Rust 1.100.1 (build release), Nginx 1.18.0. Komit yang diuji: master `55b63ac0` + cabang B. Data: 60 area (badan jawaban 13.490 byte) identik di kedua database (hash badan sama lewat kedua sisi; 60 baris di masing-masing). Data mentah: `docs/rust-migration/data/nginx-area-runs-2026-12-19.jsonl`; ringkasan dihasilkan `compat/nginx-staging/summarize.mjs`.

Rancangan: 15 detik per putaran, 5 pengulangan bergantian (Node dulu lalu Rust, lalu sebaliknya), konkurensi 4/16/64 (loop tertutup) dan 100 rps tetap (16 koneksi, 1 pekerja); satu putaran statis (`/_static_body`: berkas sebesar jawaban asli tanpa hulu) dua kali per konkurensi untuk langit-langit pemuat dan jaringan. Sebelum tiap putaran: sampel CPU container 3 detik, dua permintaan pemanasan. Sisi Node membaca lewat cache Redis uji (perilaku lama, TTL 300 detik); Rust membaca database.

**Dua rangkaian pertama tidak dipakai** (dicatat supaya jujur): (1) putaran statis salah (403, izin folder) dan `overallRate` dengan banyak pekerja tidak menahan laju; (2) token sesi uji kedaluwarsa setelah satu jam (maxAge 3600 di `generate.mjs`) sehingga sebagian besar permintaan 401. Perbaikannya: berkas statis di luar folder 700, laju tetap dengan satu pekerja, token enam jam dari `mint-token.mjs`, dan driver berhenti bila ada satu saja jawaban bukan 2xx. Rangkaian ketiga di bawah adalah satu-satunya yang dilaporkan.

### Pagar validitas (rangkaian ketiga)

| Pagar | Hasil |
|---|---|
| (a) CPU pemuat < 60% dari threadnya + langit-langit statis | **lulus**: maksimum 6,5%. Langit-langit jaringan/pemuat untuk badan 13 KB: **230 sampai 512 rps** (p50 74 sampai 118 ms), yaitu sama besar dengan angka kedua backend, jadi pada konkurensi tinggi jaringan, bukan backend, membatasi |
| (b) 0 kesalahan dan non-2xx | **lulus**: 0 dalam 47 putaran |
| (c) CPU latar container < 15% | **lulus**: maksimum 2,1% dari semua core |
| (d) rentang antar-pengulangan <= 15% dari median | **tidak lulus** pada semua kelompok loop tertutup (rentang rps 18 sampai 49% dari median) dan satu kelompok statis; hanya laju tetap 100 rps yang stabil (rentang 0%) |
| (e) data dan skema identik | **lulus**: badan jawaban identik lewat kedua sisi, 60 baris di kedua database |
| (f) ukuran pool | Rust: 10 koneksi (bawaan, URL tanpa `connection_limit`); Node: bawaan Prisma (tidak diatur). Koneksi terbuka bersamaan tertinggi per database yang terlihat di `processlist` selama putaran: 8 sampai 10 pada putaran beban; angka 13 pada database Node tidak saya jelaskan (kolom itu bisa mencakup koneksi lain ke database yang sama, mis. pemeriksaan sebelumnya), jadi ukuran pool Node tidak terbukti sama dengan Rust |

### Angka mentah (median dan rentang; tanpa kesimpulan)

| Skenario | Konkurensi | rps | p50 ms | p99 ms | CPU server (persen satu core: nginx / node / rust) | RSS puncak MB (nginx / node / rust) |
|---|---|---|---|---|---|---|
| Node | 4 | 178 (144-190) | 79 (69-83) | 205 (188-431) | 3 / 50 / 0 | 18 / 287 / 20 |
| Rust | 4 | 208 (190-228) | 81 (78-87) | 205 (176-325) | 3 / 1 / 20 | 18 / 287 / 20 |
| Node | 16 | 283 (266-328) | 93 (87-101) | 286 (215-360) | 4 / 78 / 0 | 18 / 437 / 20 |
| Rust | 16 | 433 (352-461) | 90 (85-94) | 241 (220-373) | 5 / 1 / 37 | 18 / 437 / 20 |
| Node | 64 | 334 (226-349) | 175 (166-252) | 414 (314-580) | 4 / 80 / 0 | 18 / 477 / 22 |
| Rust | 64 | 365 (212-390) | 164 (149-278) | 440 (293-892) | 4 / 0 / 32 | 18 / 477 / 23 |
| Node | 100 rps tetap, 16 | 100 (100-100) | 37 (31-53) | 207 (117-288) | 1 / 30 / 0 | 18 / 257 / 22 |
| Rust | 100 rps tetap, 16 | 100 (100-100) | 32 (24-38) | 195 (165-233) | 1 / 1 / 9 | 18 / 257 / 22 |
| statis (tanpa hulu) | 4 / 16 / 64 | 230 / 456 / 512 | 74 / 84 / 118 | 269 / 219 / 353 | nginx 2-4 | 16 |

(Sampler mencatat pohon proses Node, proses Rust, dan Nginx pada setiap putaran; proses yang tidak sedang menerima trafik hanya menunjukkan CPU diam dan RSS-nya, jadi baca CPU kolom Node pada baris Node dan kolom Rust pada baris Rust. RSS puncak dalam tabel adalah maksimum kelompok.)

**Yang boleh dikatakan:** pagar (a), (b), (c), (e) terpenuhi; pagar (d) tidak, dan langit-langit jaringan setara dengan angka backend. Karena itu **tidak ada kesimpulan performa**: rentang antar pengulangan bertumpuk (mis. rps pada 16 koneksi Node 266-328 dan Rust 352-461; pada 4 dan 64 koneksi rentang saling tumpang) dan jaringan membatasi. Pada laju tetap 100 rps kedua sisi menjawab semua permintaan dengan latensi yang rentangnya bertumpuk (p50 Node 31-53 ms, Rust 24-38 ms). Data CPU per proses tercatat mentah di berkas JSONL untuk analisis lanjutan dengan pengukur yang lebih tenang.

**Batas:** VM tunggal bersama (host di bawahnya tidak terlihat; PM2 aplikasi restart terjadwal pukul 05:00 UTC tidak bertepatan dengan putaran), jaringan VPN (RTT sekitar 28 ms) yang menjadi langit-langit, tanpa TLS dan Cloudflare, hanya GET satu endpoint dengan 60 area, satu replika Node, tanpa pembanding langsung ke hulu (hulu hanya mendengarkan di 127.0.0.1).

## Belum teruji

TLS, Cloudflare Tunnel, lalu lintas nyata, beberapa instance Node (PM2 cluster), tabel besar (hanya 500 area), dan pembatas laju di belakang Nginx.

## Anak-langkah sebelum C: suite `writes-*` setelah perubahan auth (#286)

Dibangun dari master `55b63ac0` digabung dengan cabang `feature/rust-tahap-3b-baca`; satu pasangan database **bersih** per suite (`rs_node_f/g/h/j` dengan salinan `rs_rust_*`), MySQL 8.0.46, Redis uji port tertutup 6399.

| Suite | Hasil |
|---|---|
| `writes-areas` | 0 selisih (23 permintaan, tabel `pppoe_areas` dan `activity_logs` identik) |
| `writes-negative` | semua perusakan tertangkap, pasangan bersih lolos; 0 selisih |
| `writes-notices` | 0 selisih (tabel `notifications`, `installers`, `activity_logs` identik) |
| `notices-negative` | **kontrol pertama gagal pada pasangan bersih**, dua kali perbaikan prasyarat (lihat di bawah); sesudah itu: perbedaan sengaja tertangkap, permintaan sama lolos |

Penyebab `notices-negative` gagal: kontrol pertama membandingkan `DELETE ?read=true` (lama) dengan `?ids=nt_none` (Rust) dan hanya berbeda bila ada notifikasi terbaca. Sebelumnya lulus karena tepat ada satu notifikasi terbaca (jumlah 1 = 1, kebetulan sama) setelah `writes-notices` di pasangan yang sama. Kontrolnya sekarang menanam dua baris terbaca sendiri (legacy menjawab 3, Rust 1), jadi tidak lagi bergantung pada sisa suite lain. Ini perbaikan alat uji, bukan kode Rust.
