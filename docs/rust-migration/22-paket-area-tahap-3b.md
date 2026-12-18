# 22. Tahap 3B, Langkah A: paket AREA (baca dan tulis, dengan invalidasi cache)

Branch `feature/rust-tahap-3b-area`. Rust belum menerima trafik; Nginx tidak diubah; fitur tulis tetap tidak dirutekan (default OFF). Catatan ini juga merekam keputusan pemilik karena
rencana 3B (`21-rencana-tahap-3b.md`) belum di-merge.

## 1. Keputusan pemilik (Tian) yang berlaku
1. Paket pertama = AREA baca dan tulis (`/api/pppoe/areas`).
2. Endpoint baca berikutnya: `settings/company` dan `permissions/role-templates` (Langkah B).
3. **Ditunda:** `permissions` (500 membocorkan pesan Prisma), `permissions/role/[role]`, `import-technicians`, notifikasi dan instalatur (ada penulis kedua di Node), `public/stats` (hotspot).
4. Nginx staging hanya instans terpisah di `/opt/rust-staging` pada VM dev, tidak mengubah Nginx aplikasi, hanya dengan paket area; pemuat di laptop (Langkah C).
5. `backend-rs/target` sudah dibersihkan (#282).
6. Akses ke VM dev (192.168.54.132) diberikan untuk pekerjaan ini; pubkey dan kunci lokal dihapus setelah selesai.

## 2. Yang berubah
- Seluruh path `/api/pppoe/areas` (GET, POST, PUT, DELETE) sudah ada di Rust sejak Tahap 1. Yang kurang untuk ADR 020 adalah penghapusan kunci cache `pppoe:areas`; ditambahkan di sini.
- `apps/api/src/cache.rs`: `DEL <key>` lewat RESP, tanpa dependensi baru. Gagal-terbuka (Redis mati, lambat, atau menolak hanya dicatat sebagai peringatan dan dihitung di `cache_invalidation_failures_total`;
  tulis tetap sukses). Batas waktu koneksi 2 detik (seperti `connectTimeout` legacy), baca/tulis 1 detik.
- Dipanggil setelah log aktivitas pada `create`, `update`, `delete`, di titik yang sama dengan `invalidateKey` legacy. Tulis yang ditolak (400/404) tidak menghapus kunci, seperti legacy.
- Konfigurasi: `REDIS_HOST` (bawaan 127.0.0.1) dan `REDIS_PORT` (bawaan 6379). `REDIS_URL` diabaikan, mengikuti backend lama (ADR 021). `REDIS_PORT` yang bukan angka menghentikan startup.
- Tidak ada perubahan kontrak API.

## 3. Hasil di staging Linux + MySQL 8.0.46 (Ubuntu 22.04, 18 Des 2026)
Pasangan database bersih `rs_node_d` / `rs_rust_d`; Redis uji sendiri di port 6390; empat server uji: Node A (3101, `rs_node_d`, cache gagal-terbuka), Rust (3102, `rs_rust_d`, Redis uji),
Node B (3103, membaca `rs_rust_d` lewat Redis uji, cache aktif), Rust tanpa Redis (3104, port tertutup).

| Pemeriksaan | Hasil |
|---|---|
| fmt, clippy `-D warnings` | lulus, 0 peringatan |
| `cargo test --workspace` | **35 lulus, 0 gagal, 8 dilewati** (6 tes baru: 5 untuk `cache`, 1 untuk konfigurasi Redis) |
| `cargo build --release --workspace` | berhasil (3 mnt 52 d, `-j2`) |
| `diff.mjs`, 8 aktor, peka urutan kunci, termasuk `pppoe/areas` dan `public/areas` | **0 perbedaan dalam 498 permintaan** |
| `writes-areas` (POST/PUT/DELETE, validasi, 400/404, tabel dan zona waktu) | 0 perbedaan |
| `writes-negative` (pasangan bersih): urutan baris, kolom berubah, baris ekstra | semua rekayasa tertangkap, pasangan bersih lolos |
| `areas-cache` (Redis aktif) | 22 pemeriksaan lulus, termasuk negative control |

`areas-cache.mjs` membuktikan: pembacaan lewat Node mengisi cache dengan TTL maksimal 300 d; setelah POST, PUT, dan DELETE lewat Rust kunci terhapus dan pembacaan Node (lewat Redis)
identik dengan pembacaan Rust sebagai teks (urutan kunci ikut); tulis yang ditolak (nama ganda, `id` kosong, id tidak ada) **tidak** menghapus kunci; kegagalan Redis tidak menggagalkan tulis;
**negative control:** perubahan SQL yang tidak menghapus kunci membuat pembaca Node basi dan tes mendeteksinya, lalu keduanya sama lagi setelah `DEL`.

### Bukti Redis terpisah
`ss -tnp` pada proses uji: 0 soket ke 6379 (Redis aplikasi) untuk keempat proses; Node B memegang 1 soket ke 6390 (Redis uji). Soket ke 6379 yang ada hanya milik `next-server` (PM2) dan `redis-server` aplikasi.
Redis uji menerima 17 `DEL`, 13 `EXISTS`, 5 `SETEX`. Rust tanpa Redis: 2 peringatan `Connection refused`, metrik 2, tulis tetap 200. PM2 aplikasi tidak berubah (restart 55/54).

## 4. Syarat cutover (ADR 020) untuk paket area
- Seluruh path pindah sekaligus (satu path, satu backend, ADR 019). Rust menghapus kunci setelah menulis; Rust membaca tanpa cache, jadi tidak ada pembaca lama yang tersisa: syarat (a) dan (b) terpenuhi untuk `pppoe:areas`.
- Operator melakukan `DEL pppoe:areas` pada saat cutover dan saat rollback (kunci bisa tertinggal bila `DEL` Rust gagal karena Redis sedang mati).
- Hanya `pppoe:areas` yang dihapus. Rust belum menghapus `pppoe:profiles`, `network:routers`, atau `mikrotik:ppp-active-strict:*`, dan belum punya tulis untuk profil dan router.
- Yang menulis tabel area di luar rute ini: tidak ada di backend lama (dicek dari kode).

## 5. Rollback
`git revert` komit paket ini. Tidak ada trafik ke Rust. Bila Rust sempat menulis lalu path dikembalikan ke Node: `DEL pppoe:areas`.

## 6. Belum teruji
Beberapa instance Node (PM2 cluster) di belakang satu Redis; Redis dengan `requirepass` (klien tidak mengirim `AUTH`, sama dengan legacy); Redis di host lain atau dengan TLS; tabel area besar;
perilaku di belakang Nginx (Langkah C); versi MySQL produksi; RouterOS dan FreeRADIUS (tidak terkait paket ini); `pppoe:profiles` dan `network:routers` (belum ditangani).
