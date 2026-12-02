# Laporan Akhir Redesign Web — Azure Ocean

**Status:** semua tahap yang bisa dikerjakan tanpa server dan data asli sudah selesai. Uji dengan data asli di server dan HP tetap perlu dilakukan pemilik sistem.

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
