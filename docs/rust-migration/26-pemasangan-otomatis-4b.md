# 26. Tahap 4B: pemasangan biner Rust lewat update web (opsional, mati bawaan)

Status: dibuat dan diuji di dev VM. **Tidak aktif di mana pun.** Tidak ada rilis yang dipin, tidak ada lalu lintas yang dialihkan, Nginx tidak berubah.

## 1. Arsitektur

- **CI** (`.github/workflows/rust-release.yml`): hanya pada tag `rust-v*`, `workflow_dispatch`, atau PR yang menyentuh workflow/skripnya. Membangun `x86_64-unknown-linux-musl` (statis, tanpa dependensi C setelah `metrics-exporter-prometheus` dibuat tanpa fitur bawaan), menjalankan fmt/clippy/test, lalu `backend-rust/scripts/verify-release-binary.sh` (`file`, `ldd`, ukuran, `--version` memuat commit). Artefak: biner + `.sha256`. Rilis GitHub hanya draf (job terpisah, hanya untuk tag), tidak pernah publik otomatis.
- **Pin**: `deploy/rust-backend.version` (`tag=`, `sha256=`) ada di git, jadi sha256 ikut ditinjau seperti kode. Saat ini hanya komentar (belum dipin).
- **Pemasangan** (`deploy/update-lib.sh`, fungsi `install_rust_binary`, `rollback_rust_binary`, `rust_healthy`, `rust_update_step`): dipanggil dari skrip updater lewat satu baris di `route.ts`, setelah `wait_healthy`, dengan `|| true`.
- **Layanan**: PM2 `salfanet-rust` dari `deploy/ecosystem.rust.config.js` (terpisah dari `ecosystem.config.js`, yang tidak diubah), dijalankan `deploy/rust-run.sh`, mendengarkan `127.0.0.1:3002`. Tidak ada rute Nginx; tidak ada trafik.
- **Operasi manual**: `deploy/rust-backend.sh status|rollback`.

## 2. Flag dan konfigurasi (`backend/.env`, semua dikomentari di `.env.example`)

| Kunci | Bawaan | Arti |
|---|---|---|
| `RUST_BACKEND_ENABLED` | `false` | true/1/yes/on mengaktifkan langkah Rust |
| `RUST_BACKEND_RELEASES_URL` | kosong | sumber unduhan; harus `https` kecuali `RUST_BACKEND_ALLOW_INSECURE=1` (hanya uji) |
| `RUST_BACKEND_PORT` / `RUST_BACKEND_TEST_PORT` | 3002 / 3902 | port layanan / percobaan sementara |

## 3. Alur dengan flag ON

1. Platform harus Linux x86_64 (selain itu ditolak, kode 10). Pin dan URL harus ada dan valid (11).
2. Bila sha256 terpasang = pin: tidak ada jaringan, tidak ada restart.
3. Unduh ke berkas sementara (`--max-time 120`, `--max-filesize 100 MB`) (12); cocokkan sha256 dengan pin (13); `--version` harus menjawab (14); jalankan di port sementara dan `/health` harus 200 (15).
4. `mv` atomik; biner lama disimpan sebagai `salfanet-api.prev` (+ `VERSION`, `VERSION.prev`); `pm2 start/reload --only salfanet-rust`; `pm2 save`.
5. Tidak sehat setelah dimuat: biner sebelumnya dipulihkan otomatis.
6. Semua kegagalan hanya menjadi baris `[rust] PERINGATAN` di log; `rust_update_step` selalu mengembalikan 0, sehingga update Next tidak gagal dan rollback `.next.prev` tidak terpicu. Dengan flag OFF hanya `rust_enabled` yang dipanggil: tidak ada jaringan, berkas, atau PM2.

## 4. Hasil uji (dev VM 192.168.54.132, Ubuntu 22.04, 19 Des 2026)

Biner diuji adalah hasil `cargo build --release --locked --target x86_64-unknown-linux-musl` di VM (commit 9ca12c2a): ELF static-pie x86-64, `ldd`: statically linked, 8,9 MB, `--version` memuat commit. Skrip yang dijalankan adalah **teks asli updater** yang dirender dari `route.ts` (`backend/tests/updater/render-updater.mjs`) terhadap repo git lokal, dijalankan oleh `backend/tests/updater/updater-scenarios.sh`. Hasil: **54 pemeriksaan lulus, 0 gagal** (keluaran penuh dari VM diringkas di bawah).

| Skenario | Hasil |
|---|---|
| a. flag OFF (tidak ada, `false`, `0`) | skrip lama (master e79b432f) vs baru: `update.log` identik (stempel waktu dan hash dinormalkan), panggilan curl/pm2/pnpm/npm/node identik (16 vs 16), tujuan `connect()` (strace) identik (hanya 127.0.0.1:3910/3911 dummy), tidak ada baris `[rust]`, tidak ada `backend-rust/bin`, tidak ada proses `salfanet-rust`, nol permintaan ke server rilis, kenaikan hitungan restart empat aplikasi sama (+4 vs +4) |
| b. flag ON, biner valid | terpasang dengan sha256 pin, `VERSION` mencatat tag, PM2 `online`, `/health` 200, hanya `127.0.0.1:3912` (bukan 0.0.0.0), port percobaan tertutup lagi, kenaikan restart empat aplikasi sama dengan update lama (+4), checksum `/etc/nginx` tidak berubah, `ecosystem.config.js` tidak berubah |
| c. sha256 salah | `kode 13`, biner lama utuh, tanpa berkas sisa, update `done` |
| d1. berkas terpotong | `--version` gagal (14), biner lama utuh |
| d2. sehat di port percobaan, mati di port layanan | terpasang lalu **rollback otomatis**, biner lama kembali, `/health` 200 lagi |
| d3. biner asli, pengaturan wajib hilang | ditolak di percobaan (15), biner lama utuh, update `done` |
| e. tanpa jaringan | `kode 12`, peringatan, update `done`, biner lama utuh |
| f1. update kedua berturut-turut | tanpa unduhan, tanpa restart (`pm_uptime` sama) |
| f2. versi baru lalu `rust-backend.sh rollback` | `.prev` tersimpan, satu perintah memulihkan, `/health` ok; `status` menampilkan flag, pin, versi, PM2, kesehatan |
| g. aplikasi nyata di VM | counter restart PM2 aplikasi (cron 58, wa 57, frontend 58, backend 58) sama sebelum dan sesudah; checksum `/etc/nginx` sama; tidak ada `connect()` ke 6379 di semua proses terlacak |
| h. `http` tanpa izin eksplisit | ditolak (11), tidak ada unduhan |
| i. arsitektur aarch64 (stub `uname -m`) | ditolak (10), update `done` |

Pengujian skrip tiruan terpisah: `backend/tests/update-lib-rust.test.ts` (kontrol mutasi: membuat `rust_enabled` selalu true memutuskan skenario a).

### Batas isolasi pengujian (harus dibaca jujur)

Skrip updater asli menyentuh `/var/www/salfanet-radius`, `/tmp/salfanet-update`, `source /etc/profile`, port 3000/3001, dan memanggil `pnpm`, `npm`, `journalctl`, serta skrip yang mengubah Nginx/FreeRADIUS/limit PM2. Agar aplikasi dev tidak tersentuh, uji memakai: daemon PM2 terpisah dengan empat aplikasi dummy bernama sama, remote git lokal, **stub** untuk pnpm/npm/journalctl dan penjaga `node` yang melewati skrip di `/var/www/salfanet-radius`, commit fixture yang menghapus tiga skrip pengubah host, dan **tiga tambalan** pada skrip yang dirender (tanpa `source /etc/profile` karena mereset PATH, dan dua URL kesehatan dialihkan ke dummy 3910/3911). Artinya yang terbukti adalah perilaku langkah Rust dan ketidakberubahannya terhadap alur updater; **bukan** `pnpm install/build`, `prisma db push`, atau rollback `.next.prev` sungguhan. Skenario d2 memakai biner fixture (skrip yang jalan di port percobaan tetapi mati di port layanan) karena tidak ada biner Rust asli yang sengaja rusak seperti itu.

## 5. Batas dan hal yang belum teruji

- Hanya Linux x86_64. aarch64 ditolak; tidak ada build aarch64.
- Klien database Rust tidak mendukung TLS: koneksi `DATABASE_URL` ke database yang mewajibkan TLS tidak akan jalan.
- Tidak ada tanda tangan; keamanan bergantung pada pin sha256 di git + sumber https.
- Belum diuji: Ubuntu 20.04, Debian nyata, aarch64, VPS kecil, PM2 cluster, update bersamaan, produksi, `pnpm install/build` dan rollback Next dengan langkah Rust aktif, Cloudflare/TLS, RouterOS, FreeRADIUS.
- Alur rilis di Actions (build musl + verify di runner) baru berjalan setelah PR yang menyentuh workflow dibuka. Belum ada rilis sungguhan; `deploy/rust-backend.version` belum dipin sampai Tian menerbitkan rilis draf.
- Tidak ada klaim performa.

## 6. Keputusan

K4 (jendela cutover), K11 (opsi D hanya cadangan), K12 (pemasangan pertama di server Tian) sudah diputuskan: lihat doc 25 bagian 6. Yang masih menunggu: kapan menandai tag `rust-v*` pertama, menerbitkan rilis, dan mengisi pin.
