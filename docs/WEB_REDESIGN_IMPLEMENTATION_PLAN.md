# Rencana Implementasi Redesign Web — Azure Ocean

Branch `feature/web-azure-ocean-redesign`. Satu commit per fase. Tidak ada perubahan backend, API, skema, auth, permission, atau perhitungan billing.

| Fase | Isi | Cara verifikasi |
|---|---|---|
| 0 | Audit, inventaris halaman, design system, rencana | dokumen di `docs/` |
| 1 | Token Azure Ocean (terang/gelap), Plus Jakarta Sans, mode Sistem, utilitas `ao-*`, reduced motion | typecheck tidak bertambah error, build |
| 2 | Komponen bersama: `ui/*`, `cyberpunk/*`, `components/ao/*`, palet grafik | typecheck, build |
| 3 | Layout admin: sidebar berkelompok + bisa diciutkan + pencarian menu, header dengan breadcrumb, pemilih tema 3 mode, notifikasi | build, screenshot |
| 4 | Dashboard admin: banner sambutan + periode, StatCard, tren pendapatan 6 bulan (data `financial.incomeExpense`), status pelanggan, ringkasan jaringan dari data yang ada, aksi cepat sesuai permission, aktivitas | build, screenshot |
| 5 | Layout & beranda portal agen, kolektor, teknisi, pelanggan; halaman login/daftar/bayar | build, screenshot |
| 6 | Tabel & filter: gaya header/baris seragam, filter status *wrap* di mobile | build |
| 7 | Pembersihan halaman dengan hex terbanyak, override CSS lama yang tidak lagi diperlukan | build |
| 8 | Laporan uji & laporan akhir, PR | CI `Check Web Frontend` |

## Strategi

- **Token dulu, halaman kemudian.** ±1.000 pemakaian `bg-card` dan ±1.900 `border-border` membuat perubahan token menjangkau hampir semua halaman tanpa mengubah logika.
- **Nama komponen lama tetap.** `CyberCard` dkk. tidak diganti nama agar 81 halaman yang mengimpornya tidak perlu disentuh; isinya dibuat memakai token baru.
- **Data asli saja.** Tidak ada angka atau persentase pertumbuhan yang tidak dikirim API. Grafik tren memakai data bulanan yang sudah ada; tidak ada filter 7/30/90 hari karena API belum menyediakan data harian.
- **Permission tetap.** Aksi cepat dan menu memakai daftar permission yang sama dengan sidebar.

## Batasan lingkungan

- Tidak ada server backend/database di sandbox, jadi halaman yang butuh login tidak bisa dibuka sungguhan. Screenshot halaman dalam memakai data contoh hanya di harness uji lokal (tidak di-commit sebagai data aplikasi); halaman publik/login bisa dibuka langsung.
- Uji fungsi MikroTik, FreeRADIUS, GenieACS, OLT, dan pembayaran tidak dijalankan (tidak menyentuh perangkat produksi). Logika tidak diubah.
