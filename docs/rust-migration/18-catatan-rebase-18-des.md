# 18 — Catatan setelah rebase (18 Des 2026)

- Branch ini dibangun ulang di atas `master` terbaru. Empat commit perbaikan Node (R-26, R-01, R-02, R-28) **dibuang** dari branch ini: R-26, R-01, R-28 sudah di `master` lewat PR #275; R-02 ada di draft PR #276.
- **Tes compat R-02 (`compat/legacy-fixes.mjs`, bagian pembayaran) memerlukan PR #276** digabung. Sampai itu, bagian R-02 akan gagal pada backend Node di `master`.
- Dua puluh dua commit semula menjadi 18; tidak ada konflik, dan tidak ada berkas di luar `backend-rust/` dan `docs/rust-migration/` yang berubah.
- **Tiga commit TAHAP 2 (rate limit, `GET /api/company/info`, perbaikan urutan kunci JSON) tidak ada di branch ini.** Commit itu masih di laptop dan perlu diterapkan ulang (`git cherry-pick`) di atas branch ini.
- Catatan rate limit: pembatas Tahap 2 hidup di memori proses. Saat Node dan Rust sama-sama melayani rute yang sama, tiap proses menghitung sendiri, sehingga klien dapat mencapai sampai dua kali batas. Selesaikan sebelum cutover rute publik.
- Belum dibandingkan untuk `company/info`: respons 404 dan 500, dan jendela 60 detik rate limit (butuh MariaDB; belum dikerjakan).

Verifikasi rebase (Linux, Rust 1.97 dari sandbox, bukan 1.100.1 yang dikunci repo): 22 tes lulus, 8 dilewati (butuh database/router). Tidak ada tes dengan database atau RouterOS di sini.
