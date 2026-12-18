# 17 — Architecture Decisions

Status `Diusulkan` menunggu persetujuan.

| ADR | Keputusan | Alasan | Status |
|---|---|---|---|
| 001 | Modular monolith dengan dua biner (`api`, `worker`); scheduler di dalam worker | Hemat RAM pada VPS kecil; scheduler ringan | Diusulkan |
| 002 | Sedikit crate (core, platform, auth, domain, integrations) | Menghindari dependensi melingkar dan crate kecil | Diusulkan |
| 003 | Prisma tetap pemilik skema; tidak memakai `sqlx migrate` selama koeksistensi | `db push` menghapus objek di luar skema (R-03) | Diusulkan |
| 004 | Perluas `external_task` sebagai outbox dan antrean | Sudah ada; kompatibel saat rollback | Diusulkan |
| 005 | Rust memverifikasi JWE NextAuth; penerbitan tetap di NextAuth | Tidak mengubah frontend | Diusulkan |
| 006 | Rupiah sebagai integer, tarif sebagai `rust_decimal` | Sesuai kolom `Int` yang ada | Diusulkan |
| 007 | Tipe berbeda untuk waktu UTC dan waktu lokal NAS | R-05 | Diusulkan |
| 008 | Tanpa driver MongoDB | Client TS tidak dipakai | Diusulkan |
| 009 | CoA dan SNMP tetap lewat biner sistem, tanpa shell | Paritas dulu, library native setelah ada fixture | Diusulkan |
| 010 | Telnet/SSH vendor OLT tetap di adapter Node sampai ada fixture | Tidak bisa diverifikasi tanpa perangkat | Diusulkan |
| 011 | Response meniru bentuk lama per endpoint, tanpa amplop seragam | Kompatibilitas klien | Diusulkan |
| 012 | Rust sengaja lebih ketat: admin nonaktif ditolak (R-26), dan kegagalan DB menolak token agen (R-14) | Meniru celah tidak ada manfaatnya; hanya terasa oleh akun yang seharusnya ditolak | Diterapkan Phase 1 |
| 013 | Koneksi SQLx mengikuti `time_zone` dan `sql_mode` server, seperti Prisma | Default SQLx menggeser `NOW()` dan menambah `IGNORE_SPACE`; dibuktikan test | Diterapkan Phase 1 |
| 014 | Phase 1 memakai `sqlx::query` runtime, bukan macro `query!` | Query masih sedikit dan dicakup test terhadap skema asli; tinjau lagi di Phase 3 | Diterapkan Phase 1 |
| 015 | Klien RouterOS API ditulis sendiri (`crates/integrations/src/mikrotik`) | Crate Rust yang terawat berlisensi AGPL-3.0/GPL-3.0; project ini MIT. Protokolnya kecil | Diterapkan Phase 2 |
| 016 | Baris yang dibuat Rust memakai UUID v4 dan waktu UTC yang diisi aplikasi | Kode lama memakai UUID atau cuid dan tidak ada pembaca yang mengurai ID; default waktu database adalah waktu lokal | Diterapkan |
| 017 | Penulisan diuji dengan dua salinan database dan perbandingan isi tabel | Perubahan data tidak bisa dibandingkan hanya dari respons | Diterapkan |
| 018 | Jalur galat 500 `GET /api/company/info` memakai pesan generik `{"success":false,"error":"Internal server error"}`. Backend lama membocorkan pesan Prisma (nama tabel, host:port database). Status HTTP sama; hanya isi pesan beda. **Disengaja**, satu-satunya pengecualian paritas pada jalur galat (hanya sisi Rust) | Pesan database tidak boleh sampai ke klien publik. Keputusan pemilik (Tian), 18 Des 2026 | Disetujui pemilik, diterapkan |
| 019 | Pembatas laju tetap di memori proses Rust (opsi C), tanpa Redis dan tanpa `limit_req` Nginx. **Syarat cutover: satu path + method dilayani SATU backend pada satu waktu, tanpa pembelahan persen.** Rollback = cabut path dari berkas include Nginx | Kunci hitungan memuat path, jadi tidak ada hitungan ganda bila satu path hanya ke satu backend; tidak ada kode atau infrastruktur baru; paritas sudah diuji. Redis (A) dan `limit_req` (B) tidak dikerjakan sekarang. Keputusan pemilik (Tian), 18 Des 2026 | Disetujui pemilik |
| 020 | **Cutover tulis hanya bila cache Redis backend lama tidak bisa menyajikan data basi**: (a) Rust menghapus kunci cache yang sama setelah menulis (gagal-terbuka, `REDIS_HOST`/`REDIS_PORT`), ATAU (b) semua pembaca kunci itu pindah ke Rust dalam satu paket dengan penulisnya. **Rust saat ini belum menghapus kunci apa pun**, jadi cutover tulis area, profil, dan router belum boleh | Cache-aside backend lama hanya dihapus oleh penulisnya sendiri; penulisan lewat Rust meninggalkan jawaban basi hingga 300 detik. Dari kode, belum diuji langsung | Disetujui pemilik untuk paket area; **diterapkan untuk `pppoe:areas`** (kode, tes, dan uji staging di docs/22); belum untuk profil dan router |
| 021 | `REDIS_URL` di backend lama **tidak pernah dipakai** (hanya `REDIS_HOST`/`REDIS_PORT`, bawaan 127.0.0.1:6379). **Aturan uji staging: Node uji harus diarahkan ke Redis yang tidak ada atau terpisah (`REDIS_HOST`/`REDIS_PORT`) sebelum dijalankan** | Pada 18 Des 2026 Node uji tersambung ke Redis aplikasi dan menulis tiga kunci sintetis (docs/20 §7) | Diusulkan; menunggu persetujuan pemilik |

## Rincian ADR 020 dan 021

### Cache Redis backend lama (dari kode, 18 Des 2026)

| Kunci | Dibaca oleh | TTL | Dihapus oleh |
|---|---|---|---|
| `pppoe:areas` | `GET /api/pppoe/areas` | 300 d | POST, PUT, DELETE area (`pppoe/areas/route.ts`) |
| `pppoe:profiles` | `GET /api/pppoe/profiles` (daftar membawa jumlah pengguna per profil) | 300 d | POST, PUT, DELETE profil, dan empat fungsi di `pppoe.service.ts` (pembuatan dan perubahan pengguna) |
| `network:routers` | `GET /api/network/routers` | 300 d | POST, PUT, DELETE router |
| `mikrotik:ppp-active-strict:<routerId>` | `GET /api/customer/dashboard` (sesi PPP aktif) | **20 d** | tidak pernah; hanya kedaluwarsa |

`stoppedUsers`, `invoiceCounts`, dan `routerById` terdefinisi di `CACHE_KEYS` tetapi tidak dipakai. Catatan koreksi: `customer/dashboard` tidak memakai kunci bernama `customer:dashboard`;
yang di-cache adalah daftar sesi PPP per router, dengan TTL 20 detik (bukan 300).

### ADR 020: aturan cutover tulis
1. Rust belum memakai Redis (hanya komentar di `rate_limit.rs` dan `catalog.rs`), sehingga **penulisan lewat Rust tidak menghapus kunci apa pun**. Bila backend lama masih melayani pembacaan sebuah kunci
   sementara Rust yang menulis, pembaca itu bisa menyajikan data basi sampai TTL habis (300 d untuk tiga kunci pertama).
2. Cutover tulis sebuah domain hanya boleh bila salah satu syarat terpenuhi:
   - **(a) Invalidasi di Rust:** setiap jalur tulis Rust menghapus kunci yang sama dengan backend lama (termasuk jalur tidak langsung, misalnya perubahan pengguna yang mengubah jumlah per profil di `pppoe:profiles`),
     setelah transaksi berhasil, gagal-terbuka (kegagalan Redis tidak menggagalkan tulis), memakai `REDIS_HOST`/`REDIS_PORT` yang sama dengan backend lama; atau
   - **(b) Satu paket:** endpoint baca yang memakai kunci itu ikut pindah ke Rust pada cutover yang sama (pembaca Rust tidak memakai cache, jadi selalu segar), dan tidak ada pembaca lain dari backend lama untuk kunci itu.
     Pindah per path tetap mengikuti ADR 019 (satu path + method, satu backend).
3. Pasangan yang terkena: area (`pppoe:areas`), profil dan pengguna PPPoE (`pppoe:profiles`), router (`network:routers`). Kunci `mikrotik:ppp-active-strict:*` hanya kedaluwarsa sendiri, jadi paling lama basi 20 d.
4. Sebelum cutover pertama, uji langsung (belum pernah dilakukan): tulis lewat Rust, baca lewat Node dengan Redis aktif, dan pastikan jawabannya segar; ulangi dengan Redis mati (harus tetap berfungsi).
5. Rollback: cabut path dari berkas include Nginx; kunci yang sudah basi kedaluwarsa dalam TTL, atau dihapus manual (`DEL` pada kunci yang tertera di atas) oleh pemilik.

### ADR 021: REDIS_URL dan aturan uji
- Di `backend/src/server/cache/redis.ts` kondisi `process.env.REDIS_URL || process.env.REDIS_HOST ? … : …` memilih alamat yang dibangun dari `REDIS_HOST` dan `REDIS_PORT` (bawaan 127.0.0.1 dan 6379), bukan dari `REDIS_URL`.
  Nilai `REDIS_URL` diabaikan; tanpa variabel apa pun, koneksi ke 127.0.0.1:6379. Operator yang mengisi `REDIS_URL` mengira Redis lain dipakai padahal tidak.
- Aturan uji di host yang berbagi Redis dengan aplikasi: sebelum menjalankan backend lama untuk uji, atur `REDIS_HOST`/`REDIS_PORT` ke port yang tertutup (cache gagal-terbuka, jawaban selalu segar) atau ke instans Redis terpisah, dan buktikan tidak ada koneksi dari proses uji ke 6379 aplikasi
  (`ss -tnp`). Jangan mengandalkan `REDIS_URL`.
- Perkakas `compat/` di Windows berjalan tanpa Redis; di Linux tanpa aturan ini hasil pembanding bisa dipengaruhi cache.
- Tidak ada perubahan kode di backend lama yang diusulkan di sini; memperbaiki ekspresi itu adalah keputusan terpisah.

## Keputusan yang dibutuhkan dari pemilik

1. Apakah temuan di backend lama diperbaiki sekarang (phase 0.5)?
2. R-06: bolehkah login tanpa OTP dipertahankan?
3. R-12: apakah auto-renewal memang harus melunasi semua tunggakan dengan satu potongan?
4. Untuk perilaku lama yang cacat: Rust meniru dulu, atau memperbaiki dan menyimpang dari paritas?
5. Repo remote: `origin` masih menunjuk ke upstream. Ke mana branch ini akan disimpan?
