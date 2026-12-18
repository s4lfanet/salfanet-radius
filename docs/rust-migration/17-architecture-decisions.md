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

## Keputusan yang dibutuhkan dari pemilik

1. Apakah temuan di backend lama diperbaiki sekarang (phase 0.5)?
2. R-06: bolehkah login tanpa OTP dipertahankan?
3. R-12: apakah auto-renewal memang harus melunasi semua tunggakan dengan satu potongan?
4. Untuk perilaku lama yang cacat: Rust meniru dulu, atau memperbaiki dan menyimpang dari paritas?
5. Repo remote: `origin` masih menunjuk ke upstream. Ke mana branch ini akan disimpan?
