# Laporan Uji Redesign Web — Azure Ocean

## Lingkungan

- Sandbox tanpa backend dan database. Paket `xlsx` dari CDN SheetJS dan Google Fonts diblokir, jadi build lokal memakai `xlsx@0.18.5` dari npm dan berkas font lokal (hanya di sandbox, tidak di-commit).
- Halaman admin dibuka dengan sesi NextAuth uji (JWT ditandatangani secret uji) dan semua panggilan `/api/*` dijawab data uji oleh Playwright. Nama seperti "Pelanggan Uji A" adalah data uji, bukan data aplikasi.

## Hasil

| Pemeriksaan | Hasil |
|---|---|
| `tsc --noEmit` | 0 error baru. Error lama turun dari 12 ke 5 (semuanya sudah ada sebelum redesign) |
| ESLint pada file yang diubah | 0 error, 17 peringatan (sebagian besar lama) |
| `next build --webpack` lokal | Berhasil |
| CI `Check Web Frontend` (Turbopack) | Dijalankan di PR |
| Dashboard admin 1440px terang/gelap | Tanpa overflow horizontal, 0 error console |
| Dashboard admin 390px terang/gelap | Tanpa overflow horizontal, 0 error console |
| Data Pelanggan (1280px) dan Tagihan (gelap) | Tampil dengan token baru, 0 error console |
| Login admin terang/gelap | Tampil, 0 error console |

Screenshot: `docs/screenshots/web-azure-ocean/`.

## Belum diuji

- Seluruh 185 route di semua viewport (320–1920px).
- Login sungguhan per role, permission, dan alur form (butuh backend + database).
- Transaksi, MikroTik, FreeRADIUS, GenieACS, OLT: tidak diuji dan tidak disentuh; logika tidak berubah.
- Uji visual di HP sungguhan.
