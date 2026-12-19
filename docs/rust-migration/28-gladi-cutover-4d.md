# 28. Tahap 4D: gladi cutover GET /api/pppoe/areas (20 putaran apply dan rollback, dev VM)

Status: gladi di **instans Nginx uji terpisah** di dev VM. Tidak ada yang dipasang di produksi, tidak ada trafik dialihkan, Nginx aplikasi tidak disentuh. Dasar: doc 24, 25, 26, 27 (master `59a35b05`, rilis `rust-v0.1.0`, pin `5615a3c8…fde5`).

**Catatan jujur tentang lingkup.** Perintah tugas 4D tidak ada di percakapan; saya mengerjakan gladi atas dasar yang tertulis di instruksi lanjutan (gladi, `apply` dan `rollback` 20 putaran, konfirmasi kolom hulu di log setiap kali, `rs_*` tidak dihapus). Bila 4D mencakup hal lain, bagian itu belum dikerjakan.

## 1. Rancangan

`backend/tests/cutover/rehearsal-20.sh` (memakai penyiapan `cutover-scenarios.sh`): Nginx 1.18.0 uji (prefix `/opt/rust-staging/cut4c/nginx`, `127.0.0.1:8089`), sisi **Rust = biner rilis nyata** dari GitHub (dicocokkan dengan pin, membaca basis uji `rs_rust_k`), sisi **Node = server tiruan** (hanya mencatat metode yang sampai; badan Node = Rust dibuktikan di doc 24), `deploy/rust-cutover.sh` asli. Setiap putaran:

1. `apply` (jawab `PASANG`);
2. GET segera (0 detik setelah skrip selesai), lalu GET setelah 3 detik (yang diperiksa);
3. HEAD, POST, PUT, DELETE, OPTIONS ke path itu, dan tiga path lain (`/api/pppoe/areas/abc`, `/api/pppoe/users`, `/something`);
4. putaran 5, 10, 15, 20: Rust dimatikan saat terpasang: GET harus jatuh ke Node (rantai hulu `3102, 3101`), POST harus sampai ke Node tepat satu kali dan Rust tidak dicoba;
5. `rollback` (putaran ganjil biasa, genap `--purge`);
6. GET segera dan setelah 3 detik; POST; situs harus identik byte demi byte dengan aslinya; pada `--purge` dua berkas konfigurasi harus hilang.

**Konfirmasi kolom hulu:** untuk setiap `apply` dan `rollback`, kolom hulu (`$upstream_addr`) dari log dibaca dan dibandingkan: sesudah `apply` GET/HEAD harus di `127.0.0.1:3102` dan tercatat di log khusus `salfanet-areas.log`; tulis dan path lain di `3101` / `3100`; sesudah `rollback` GET harus di `127.0.0.1:3101` dan tercatat di log utama (log khusus tidak lagi menulis). Data mentah per putaran: `docs/rust-migration/data/rehearsal-4d-rounds-2026-12-19.tsv` (putaran 1 sebelum perbaikan: `rehearsal-4d-run1-before-fix-2026-12-19.tsv`).

## 2. Temuan: gladi pertama gagal 9 dari 20, dan itu cacat nyata di skrip

Putaran pertama: **11 lulus, 9 gagal** (semua putaran `--purge`: 2, 6, 8, 10, 12, 14, 16, 18, 20): setelah `rollback --purge`, GET masih dijawab Rust (`127.0.0.1:3102`, tercatat di log khusus) bahkan 3 detik kemudian. Log galat Nginx: `[emerg] open() ".../snippets/salfanet-rust-areas.conf" failed (2: No such file or directory) in .../sites/salfanet.bak-4c-rollback-…`.

**Penyebab (terbukti):** `rust-cutover.sh` menaruh salinan situs (`salfanet.bak-4c-…`, `salfanet.bak-4c-rollback-…`) **di folder yang sama dengan situs**. Pada instans uji, Nginx memuat `sites/*`, sehingga salinan itu ikut dimuat sebagai server kedua. Salinan `rollback` masih memuat baris include; sesudah `--purge` menghapus berkas konfigurasi, setiap `nginx -t` atau reload berikutnya gagal dengan `[emerg]`. Gejala di uji: rollback tampak tidak berlaku.

**Dampak bila terjadi di server nyata:** bila berkas situs berada di folder yang dimuat Nginx (misalnya berkas nyata di `sites-enabled` atau `conf.d`; lokasi pasti di server Tian belum diketahui karena situs dibuat saat instalasi, lihat `deploy/fix-nginx-uploads.sh`), salinan di sebelahnya akan ikut dimuat; setelah `--purge`, Nginx **tidak bisa dimuat ulang dan tidak bisa dijalankan ulang (`systemctl restart nginx`, reboot)** sampai salinan itu dihapus. Itu kegagalan produksi, jadi ditemukan dan diperbaiki sebelum cutover.

**Perbaikan (di branch ini):** cadangan sekarang di `/var/backups/salfanet-rust-cutover/` (mode 700; `NGINX_BACKUP_DIR` bisa mengubah), **di luar folder konfigurasi Nginx**; `preflight` memberi GAGAL bila folder cadangan berada di dalam folder situs, `conf.d`, atau `snippets`. Checklist hari-H (doc 27) sudah diubah: salinan manual `.bak-4a` juga di folder itu. Suite `cutover-scenarios.sh` bertambah dua pemeriksaan (konfigurasi tetap lulus `nginx -t` sesudah `--purge`; tidak ada salinan di folder yang dimuat Nginx): **44/44 lulus**.

Ini juga menjelaskan satu kegagalan tak terjelaskan di doc 27 (GET sesudah `rollback --purge` dan sesudah `apply` yang ditolak).

Catatan terkait: `deploy/fix-nginx-uploads.sh` (sudah ada, bukan bagian 4D) menaruh `$CONF.bak-uploads` di sebelah situs dengan pola yang sama. Saya tidak mengubahnya; mohon Tian memutuskan apakah perlu diperbaiki terpisah.

## 3. Hasil gladi setelah perbaikan: 20 dari 20 lulus

| Bagian | Hasil |
|---|---|
| `apply` (20 kali) | exit 0 semuanya; setelah 3 detik GET dijawab `127.0.0.1:3102` (status 200) dan tercatat di `salfanet-areas.log` pada 20/20 |
| HEAD | ke `127.0.0.1:3102` pada 20/20 |
| POST/PUT/DELETE/OPTIONS | ke `127.0.0.1:3101` (Node tiruan) pada 20/20 (POST 201, lainnya 200) |
| path lain | `/api/pppoe/areas/abc` dan `/api/pppoe/users` ke `3101`, `/something` ke `3100` pada 20/20 |
| Rust mati saat terpasang (putaran 5, 10, 15, 20) | GET jatuh ke Node (rantai `127.0.0.1:3102, 127.0.0.1:3101`, status hulu `502, 200`), POST sampai ke Node tepat satu kali dan tidak mencoba Rust: 4/4 |
| `rollback` (20 kali, 10 biasa dan 10 `--purge`) | exit 0 semuanya; setelah 3 detik GET dijawab `127.0.0.1:3101` dan tercatat di log utama (bukan log khusus) pada 20/20; POST ke `3101` |
| situs sesudah `rollback` | identik byte demi byte dengan aslinya pada 20/20; pada `--purge` dua berkas konfigurasi hilang pada 10/10 |
| aplikasi nyata di VM | counter PM2 (59/58/59/59), checksum `/etc/nginx`, dan pid master Nginx aplikasi (64552) sama sebelum dan sesudah |
| memori | swap 585 MB di awal dan di akhir |

**Jeda reload (dari kolom "segera" vs "3 detik"):** sesudah `apply`, GET yang dikirim langsung setelah skrip selesai masih dijawab konfigurasi lama pada **4 dari 20** putaran (putaran 10, 12, 14, 16, 20 di run pertama tercatat serupa: 5 dari 20); sesudah `rollback`, pada **2 dari 20** (run kedua). Dalam 3 detik semuanya sudah beralih pada 20/20. Artinya `nginx -s reload` kembali sebelum semua pekerja baru menjawab; untuk operator: **tunggu minimal 3 detik, lalu konfirmasi dari kolom hulu di log, jangan hanya dari keluar skrip.** Ini sudah ada di checklist doc 27.

Hasil mentah berdasarkan putaran (kolom hulu sesudah 3 detik, `path` = tercatat di log khusus, `main` = log utama):

| Putaran | Mode rollback | GET setelah apply | GET setelah rollback | Rust mati | Situs identik |
|---|---|---|---|---|---|
| 1 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 2 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 3 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 4 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 5 | biasa | `3102` 200 `path` | `3101` 200 `main` | jatuh ke Node, POST 1x | ya |
| 6 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 7 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 8 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 9 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 10 | purge | `3102` 200 `path` | `3101` 200 `main` | jatuh ke Node, POST 1x | ya |
| 11 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 12 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 13 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 14 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 15 | biasa | `3102` 200 `path` | `3101` 200 `main` | jatuh ke Node, POST 1x | ya |
| 16 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 17 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 18 | purge | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 19 | biasa | `3102` 200 `path` | `3101` 200 `main` | - | ya |
| 20 | purge | `3102` 200 `path` | `3101` 200 `main` | jatuh ke Node, POST 1x | ya |

## 4. Belum teruji

- Server produksi: lokasi dan susunan Nginx (di folder mana situs berada, apakah `conf.d` dimuat), TLS, Cloudflare Tunnel, HTTP/2, `CF-Connecting-IP`, cookie `__Secure-`.
- Node asli (di uji ini tiruan), trafik nyata, tabel produksi besar, beban MySQL tanpa cache, PM2 cluster.
- Gladi hanya 20 putaran berurutan pada satu instans uji tanpa beban bersamaan; tidak ada permintaan yang berjalan saat reload.
- Perilaku reload di bawah beban (permintaan yang sedang berjalan) dan `systemctl reload` (uji memakai `nginx -s reload` dengan prefix sendiri).
- Rotasi `salfanet-areas.log`.
- Tidak ada klaim performa.

## 5. Keputusan yang menunggu Tian

1. Perbaikan `deploy/fix-nginx-uploads.sh` (pola cadangan yang sama) secara terpisah.
2. Apakah ada bagian 4D lain yang belum saya kerjakan (kirim ulang perintah 4D).
3. Semua keputusan doc 27 §8 tetap menunggu (hari/jam cutover, ambang pemantauan, urutan merge, lokasi log, K5, penyebab counter PM2 dev).
4. Database `rs_*` tidak dihapus; menunggu perintah Tian.
