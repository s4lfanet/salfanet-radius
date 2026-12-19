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

## Belum selesai: pengukuran dengan pemuat di laptop

Laptop (10.8.0.2) tidak bisa menjangkau port 8088: `ufw` VM menolak masuk selain 22/80/443 dan lainnya. Membuka satu aturan `ufw` untuk 10.8.0.2 ke 8088 belum diizinkan, jadi **tidak ada angka performa** dan keenam pagar validitas (doc 21 §6) belum diuji. Terowongan SSH sengaja tidak dipakai: enkripsi sshd di VM yang sama akan menjadi pembaur CPU. Tidak ada klaim "lebih cepat" atau "lebih lambat".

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
