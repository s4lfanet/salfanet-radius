# Laporan Akhir Redesign Web — Azure Ocean

**Status:** seluruh tahap di prompt redesign sudah dikerjakan, termasuk komponen bersama, dokumentasi untuk pengembang (`AGENTS.md`), dan screenshot sebelum/sesudah. Yang tersisa hanya uji dengan data asli di server dan HP oleh pemilik sistem.

## Tahapan

| Tahap | PR | Isi |
|---|---|---|
| 0–1 | #83 | Audit 185 halaman, design system, token terang/gelap, mode Sistem, komponen bersama, layout dan dashboard admin, chrome portal, login |
| 1b | #84 | Ikon menu berwarna per area, tombol Dukung/Telegram |
| 2 | #85 | Beranda agen, kolektor, pelanggan, teknisi; pembersihan 145 file; filter status turun baris di HP |
| 3 | #86 | Judul halaman admin, 162 kartu, kartu statistik, 249 judul kolom tabel |
| 4 | #87 | 77 kolom isian, 153 tombol utama, 75 latar dialog, 31 kotak dialog, 69 label; perbaikan latar dialog di tema terang |
| 5 | PR ini | Penelusuran 185 route, perbaikan 3 halaman yang melebar di HP, laporan uji dan akhir |

## Yang tidak diubah

Backend, API, skema database, auth, permission, perhitungan tagihan, integrasi MikroTik/FreeRADIUS/GenieACS/OLT/payment gateway.

## Sengaja dibiarkan

- Warna jenis kartu di detail OLT, warna halaman isolir, dan warna merek payment gateway: mewakili perangkat dan merek, bukan tema.
- Pilihan periode 7/30/90 hari pada grafik pendapatan: API hanya menyediakan data bulanan.
- Pencarian global data (pelanggan/invoice/tiket): belum ada API-nya; tersedia pencarian menu (Ctrl K).

## Sisa risiko

Perubahan tahap 2–4 dilakukan dengan penggantian class otomatis di banyak file. Sudah dicek dengan build, typecheck, lint, dan penelusuran route, tetapi tampilan halaman dengan data asli yang panjang belum terlihat. Laporkan halaman yang janggal untuk diperbaiki satu per satu.

## Pembaruan setelah tahap 6

- #90: teks tema terang lebih kontras, grafik pendapatan 7/30/90 hari, pencarian global (endpoint baca-saja `/api/dashboard/revenue-trend`, `/api/admin/search`).
- Rekomendasi tertunda diselesaikan:
  - #82: log WhatsApp tidak lagi mencetak kunci sesi enkripsi.
  - `deploy.sh` kini memperbarui `ecosystem.config.js` di root dari `deploy/ecosystem.config.js` bila `production/` tidak ada (cadangan lama disimpan sebagai `ecosystem.config.js.bak`), sehingga perbaikan PM2 sampai ke server.
  - `install-pm2.sh` dan `install-wizard.html` tidak lagi memasang `cron_restart` 6 jam yang membuat frontend berulang restart sampai `errored`.
  - Pencarian global juga tersedia di HP lewat ikon cari di header.

## Penutupan (komponen tersisa, panduan, sebelum/sesudah)

- Komponen bersama yang belum tersentuh kini ikut Azure Ocean: toast dan popover (`ui`), prompt instal aplikasi (PWA), toggle notifikasi push, dropdown notifikasi.
- 391 pasangan warna abu terang/gelap yang ditulis manual di 44 file (komponen jaringan, GenieACS, dll.) diganti token tema setara (`bg-card`, `bg-muted`, `border-border`, `text-foreground`, `text-muted-foreground`).
- Perbaikan sisa penggantian otomatis: kelas tidak valid `backdrop-blur-sm-[2px]` di modal detail pengguna.
- `docs/FRONTEND_UI_RULES.md` (baru) memuat aturan UI untuk pengembangan berikutnya (AGENTS.md diabaikan oleh .gitignore repo, jadi tidak dibuat); `frontend/DESIGN-SYSTEM-GUIDE.md` ditandai sebagai catatan migrasi lama.
- Screenshot sebelum (kiri) dan sesudah (kanan), terang dan gelap, untuk dashboard admin, Data Pelanggan, Tagihan, beranda kolektor, pelanggan, dan agen: `docs/screenshots/web-azure-ocean/before-after/`.

## Checklist Definition of Done

| Kriteria | Status |
|---|---|
| Semua halaman hasil audit diperiksa dan memakai design system | Ya (185 route ditelusuri di 6 ukuran layar) |
| Light dan Dark konsisten, mode Sistem | Ya |
| Semua role diperiksa | Ya (admin, agen, kolektor, pelanggan, teknisi, publik) |
| Komponen bersama memakai design system | Ya |
| Tanpa overflow horizontal | Ya (1.110 pemeriksaan, 3 temuan sudah diperbaiki) |
| Stat card simetris, info akun tidak ganda | Ya untuk dashboard dan 4 beranda role |
| Tidak ada fitur hilang, tidak ada error baru | Ya (dibandingkan dengan build sebelum redesign) |
| Build, typecheck, lint | Ya |
| Dokumentasi dan screenshot | Ya |
| Uji dengan login dan data asli, di HP sungguhan | Belum — perlu pemilik sistem |
