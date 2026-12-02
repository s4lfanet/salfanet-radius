# Laporan Uji Redesign Web — Azure Ocean

## Lingkungan

- Sandbox tanpa backend dan database. Build lokal memakai `xlsx@0.18.5` dari npm dan font lokal karena CDN SheetJS dan Google Fonts diblokir (hanya di sandbox, tidak di-commit). CI `Check Web Frontend` (Turbopack) membangun kode asli di setiap PR.
- Halaman dibuka dengan sesi uji (JWT secret uji, token portal di localStorage) dan semua `/api/*` dijawab data uji oleh Playwright. Nama seperti "Pelanggan Uji A" adalah data uji.

## Hasil

| Pemeriksaan | Hasil |
|---|---|
| `tsc --noEmit` | 0 error baru; error lama turun dari 12 ke 5 |
| ESLint `src/app`, `src/components` | 0 error |
| `next build` lokal (webpack) | Berhasil |
| CI `Check Web Frontend` di PR #83–#87 | Semua hijau |
| Penelusuran 185 route × 2 (390px terang, 1280px gelap) | 370 pemeriksaan; 3 halaman melebar di 390px, sudah diperbaiki (Panduan GenieACS, Sesi, Setup Isolir MikroTik) dan dicek ulang di 320px dan 390px |
| Layar error di penelusuran | 54 layar; 50 juga muncul di versi sebelum redesign (bentuk data uji tidak cocok dengan halaman), 4 sisanya hanya karena halaman belum selesai dimuat dan normal saat dicek ulang. Tidak ada error baru akibat redesign |
| Dialog Tambah Paket/Area/Kolektor | Terbuka benar di terang dan gelap; latar dialog meredup |
| 4 beranda role, dashboard admin, 8 halaman admin | Tanpa overflow di 390px dan 1280px+, 0 error console |

Screenshot: `docs/screenshots/web-azure-ocean/`.

## Belum diuji (perlu di server dan HP sungguhan)

- Login asli tiap role, permission per akun, dan isi data nyata (angka panjang, nama panjang, daftar ratusan baris).
- Alur form sampai simpan, pembayaran, MikroTik, FreeRADIUS, GenieACS, OLT. Logikanya tidak diubah oleh redesign.
- Peramban dan HP sungguhan (Android/iOS), termasuk zoom dan ukuran teks besar.
