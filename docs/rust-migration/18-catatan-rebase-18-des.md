# 18 — Catatan setelah rebase (18 Des 2026)

- Branch ini dibangun ulang di atas `master` terbaru. Empat commit perbaikan Node (R-26, R-01, R-02, R-28) **dibuang** dari branch ini: R-26, R-01, R-28 sudah di `master` lewat PR #275; R-02 ada di draft PR #276.
- **Tes compat R-02 (`compat/legacy-fixes.mjs`, bagian pembayaran) memerlukan PR #276** digabung. Sampai itu, bagian R-02 akan gagal pada backend Node di `master`.
- Dua puluh dua commit semula menjadi 18; tidak ada konflik, dan tidak ada berkas di luar `backend-rust/` dan `docs/rust-migration/` yang berubah.
- **Tiga commit TAHAP 2 (rate limit, `GET /api/company/info`, perbaikan urutan kunci JSON) tidak ada di branch ini.** Commit itu masih di laptop dan perlu diterapkan ulang (`git cherry-pick`) di atas branch ini.
- Catatan rate limit: pembatas Tahap 2 hidup di memori proses. Saat Node dan Rust sama-sama melayani rute yang sama, tiap proses menghitung sendiri, sehingga klien dapat mencapai sampai dua kali batas. Selesaikan sebelum cutover rute publik.
- Belum dibandingkan untuk `company/info`: respons 404 dan 500, dan jendela 60 detik rate limit (butuh MariaDB; belum dikerjakan).

Verifikasi rebase (Linux, Rust 1.97 dari sandbox, bukan 1.100.1 yang dikunci repo): 22 tes lulus, 8 dilewati (butuh database/router). Tidak ada tes dengan database atau RouterOS di sini.

## Pembaruan: Tahap 2 diterapkan ulang (18 Des 2026)

- Tiga commit Tahap 2 di-cherry-pick ke `feature/rust-tahap-2` (dari `origin/master` yang sudah memuat PR #278), tanpa konflik, tanpa commit lain: `f736cfa1` (urutan kunci JSON), `31b11752` (`company/info` dan rate limit), `b61353bc` (dokumen). Catatan di atas yang menyebut commit itu "masih di laptop" kini usang; `15-implementation-progress.md` tidak berkonflik dan tetap memuat isi catatan ini dan miliknya.
- Hasil perbandingan 404, 500, dan jendela 60 detik kini ada di bagian "Tahap 2" dokumen 15 (yang di atas dicatat "belum dikerjakan"). Ringkas: 404 dan jendela identik; pada 500 status sama tetapi pesan beda (Rust tidak membocorkan pesan Prisma).
- Peringatan tetap berlaku: rate limit di memori bisa dua kali lipat saat Node dan Rust sama-sama melayani; tes compat R-02 butuh PR #276.
- Verifikasi Windows (Rust 1.100.1): fmt, clippy bersih; 29 lulus, 0 gagal, 8 dilewati; build release berhasil. Rollback: `git revert` tiga commit di atas.
- **Pesan galat 500 `company/info`: disetujui pemilik, disengaja** (ADR 018 di dokumen 17). Rust memakai `Internal server error`; backend lama membocorkan pesan Prisma. Catatan sebelumnya tentang perbedaan ini tetap berlaku sebagai riwayat.

## Pembaruan: Tahap 3A (18 Des 2026)

- Branch `feature/rust-tahap-3a` dari `origin/master` ce0e5579. Keputusan pemilik: pembatas laju opsi C (ADR 019, satu path satu backend), tiga endpoint publik disetujui, `public/stats` ditunda (tabel voucher hotspot). Rincian dan hasil di dokumen 15 dan 19.
- Rate limit di memori masih bisa dua kali lipat bila satu path dilayani Node dan Rust sekaligus; ADR 019 melarangnya sebagai syarat cutover. Tes compat R-02 masih butuh PR #276.
- Rollback: `git revert` tiga commit endpoint dan satu commit dokumen.
