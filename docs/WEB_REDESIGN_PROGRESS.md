# Progres Redesign Web — Azure Ocean

Status per fase, ditulis apa adanya (diperbarui 2 Desember 2026).

| Fase | Status | Catatan |
|---|---|---|
| 0 Audit & inventaris | Selesai | 185 halaman dipetakan dari source (`WEB_FRONTEND_PAGE_INVENTORY.md`) |
| 1 Design system & tema | Selesai | Token terang/gelap, Plus Jakarta Sans, mode Terang/Gelap/Sistem tanpa kedip |
| 2 Layout admin | Selesai | Sidebar berkelompok + ciut + cari menu, header breadcrumb + tema + notifikasi + menu pengguna |
| 3 Dashboard admin | Selesai | Sesuai referensi dengan data API yang ada |
| 4 Komponen bersama | Selesai untuk `ui/*`, `cyberpunk/*`, `components/ao/*`, grafik | 81 halaman pengimpor `cyberpunk` dan semua pemakai `ui/*` ikut berubah tanpa disentuh |
| 5 Tabel & filter | Selesai | 77 dari 78 file tabel memakai `ao-table`/`ui/table`; toolbar cari + filter + aksi massal di dalam satu kartu daftar (Pelanggan, Tagihan) |
| 6 Semua halaman | Berjalan | Semua halaman memakai token, font, kartu, tombol, form, dialog baru. Tata letak ditata ulang: dashboard admin, login, beranda 4 role, Data Pelanggan, Tagihan. Kelompok berikutnya: Transaksi/Pembayaran, Tiket, Jaringan, Laporan, Pengaturan |
| 7 Semua role | Selesai | Chrome dan beranda agen, kolektor, pelanggan, teknisi disusun ulang |
| 8 Responsif | Selesai | 185 route × 6 lebar (1.110 pemeriksaan), 3 temuan diperbaiki |
| 9 Sinkron tema | Selesai | Satu sumber (`useTheme` + skrip `<head>`), sidebar/header/konten/grafik/modal ikut token yang sama |
| 10 Animasi & performa | Sebagian | Transisi 150–250ms, `prefers-reduced-motion`, glow/blur dekoratif dihapus; audit ukuran bundle belum |
| 11 Uji regresi | Sebagian | Dibandingkan dengan build sebelum redesign memakai data uji; uji dengan data asli di server dan HP belum |

## Tahap 2 (beranda role + pembersihan lintas halaman)

- Beranda kolektor: 4 StatCard (belum dibayar, sudah lunas, setoran, isolir) + kartu tagihan bergaya hero; komponen bersama kolektor (`components/collector/ui.tsx`) memakai kartu, tombol, chip, dan ikon Azure Ocean sehingga 10 halaman kolektor ikut berubah.
- Beranda agen: kartu saldo hero dengan tombol Deposit bergradasi, 5 StatCard komisi/voucher/penjualan.
- Beranda teknisi: 4 StatCard tugas, bar filter dan kartu tiket baru, warna status tanpa hex.
- Beranda pelanggan: hero sambutan + status, kartu paket dan masa aktif dengan ikon berwarna, tombol Perpanjang bergradasi, tagihan belum dibayar sebagai kartu bertint; judul tanpa huruf kapital semua.
- Lintas 145 file: teks 9–10px dinaikkan ke 11px (1.726 tempat), label kapital berjarak lebar dirapatkan (196), border 2px berwarna menjadi 1px (100), `font-black` menjadi `font-bold`, warna latar ungu-hitam hardcoded diganti token kartu.
- Filter status yang tadinya digeser ke samping di HP kini turun baris: tiket pelanggan, tiket teknisi, bukti transfer kolektor, setoran kolektor admin, filter instalatur.
- Dicek tanpa overflow horizontal di 390px dan 1280px: Data Pelanggan, Tagihan, Sesi PPPoE, Router, Profil Perusahaan, dan 4 beranda role.

Masih tersisa: kartu statistik dan header di dalam halaman admin lain masih pola lama per halaman (label kapital, warna per halaman), tabel `<table>` mentah, dan warna hex di halaman OLT/isolir.

## Tahap 3 (halaman admin)

- Judul halaman admin diseragamkan (22–24px, tebal, tanpa teks gradasi): 112 file.
- 162 wadah kartu `bg-card rounded border` di 70 file menjadi `ao-card` (radius 18px, bayangan lembut).
- Kartu statistik di dalam halaman: label abu tenang tanpa huruf kapital, angka `tabular-nums`.
- 249 judul kolom tabel tidak lagi huruf kapital semua, ditulis tebal dan abu.
- Kelas rusak sisa redesign lama (`drop-`, `hover:` kosong) dihapus di 86 tempat.
- Warna hex yang tersisa di detail OLT (warna jenis kartu perangkat), halaman isolir, dan logo payment gateway sengaja dipertahankan karena mewakili perangkat/merek, bukan tema.

## Tahap 4 (form, filter, dialog)

- 77 kolom isian (input/select/textarea) di halaman: latar kartu, radius 10px, fokus cincin primer lembut, hover border primer.
- 153 tombol aksi utama memakai gradasi primer dengan teks putih dan radius 12px; sisa kelas gradasi lama yang bentrok dibuang.
- 75 latar gelap dialog buatan halaman memakai scrim yang sama; 31 kotak dialog memakai radius 20px, border, dan bayangan Azure Ocean.
- 69 label form tidak lagi biru/kapital, memakai abu redup 12–14px.
- Perbaikan: aturan lama di globals.css mengubah `bg-slate-950/…` menjadi abu terang di tema terang, sehingga latar dialog sejak tahap 1 tidak meredupkan halaman. Sekarang hanya slate-950 solid yang dipetakan ulang.

## Tahap 6 (ukuran layar lain, tabel, pembersihan CSS)

- Penelusuran 185 route di 320px (gelap), 768px (terang), 1024px (gelap), 1920px (terang): 740 pemeriksaan, tanpa halaman yang melebar.
- 90 tabel `<table>` buatan halaman di 74 file memakai `ao-table`: header abu lembut, judul kolom seragam, hover baris.
- `globals.css`: 111 aturan override lama yang class-nya sudah tidak dipakai di kode dihapus. Ukuran 87 KB → 70 KB, `!important` 396 → 273. Dicek dengan membandingkan 44 screenshot sebelum/sesudah per piksel: perbedaan hanya jam berjalan dan pengalihan login, bukan tampilan.

## Fase 6, kelompok 1: Data Pelanggan dan Tagihan

- Komponen bersama baru di `components/ao`: `ActionButton` (primary/outline/success/danger/ghost) dan `SearchField`, untuk dipakai di halaman daftar berikutnya.
- Data Pelanggan (`admin/pppoe/users`): header memakai `PageHeader` dengan tombol aksi seragam; 4 kartu statistik memakai `StatCard`; cari, filter, aksi massal, dan tombol kirim notifikasi dipindah ke dalam satu kartu "Daftar Pengguna" bersama tabel; status pengguna tampil sebagai pil berwarna dengan label Indonesia (Aktif/Isolir/Blokir/Stop); latar neon dihapus; loading memakai skeleton; tabel kosong memakai `EmptyState`.
- Tagihan (`admin/invoices`): header hanya berisi Import CSV dan Generate Tagihan; ekspor Excel/PDF beserta periodenya pindah ke toolbar daftar; tab Tertunda/Lunas/Semua menjadi segmented control dengan jumlah; navigasi bulan dan pencarian dalam satu baris; broadcast tagihan muncul di bar seleksi; `StatCard` untuk statistik; skeleton dan `EmptyState`.
- Logika, query, handler, permission tidak diubah; hanya susunan dan class.
- Dicek: build produksi, typecheck (tanpa error baru), lint, screenshot terang/gelap di 390, 768, 1440 px tanpa overflow dan tanpa error. Sebelum/sesudah: `docs/screenshots/web-azure-ocean/before-after/pages1-*.jpg`.
