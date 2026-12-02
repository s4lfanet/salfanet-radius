# Progres Redesign Web — Azure Ocean

Branch `feature/web-azure-ocean-redesign`. Status per fase, ditulis apa adanya.

| Fase | Status | Catatan |
|---|---|---|
| 0 Audit & inventaris | Selesai | 185 halaman dipetakan dari source (`WEB_FRONTEND_PAGE_INVENTORY.md`) |
| 1 Design system & tema | Selesai | Token terang/gelap, Plus Jakarta Sans, mode Terang/Gelap/Sistem tanpa kedip |
| 2 Layout admin | Selesai | Sidebar berkelompok + ciut + cari menu, header breadcrumb + tema + notifikasi + menu pengguna |
| 3 Dashboard admin | Selesai | Sesuai referensi dengan data API yang ada |
| 4 Komponen bersama | Selesai untuk `ui/*`, `cyberpunk/*`, `components/ao/*`, grafik | 81 halaman pengimpor `cyberpunk` dan semua pemakai `ui/*` ikut berubah tanpa disentuh |
| 5 Tabel & filter | Sebagian | `ui/table` dan `CyberTable` seragam; 72 file dengan `<table>` mentah tetap memakai gaya per halaman (warna mengikuti token) |
| 6 Semua halaman | Sebagian | Semua halaman memakai token, font, latar, kartu, tombol, input, modal baru. Tata letak per halaman (selain dashboard admin dan login) belum ditata ulang satu per satu |
| 7 Semua role | Sebagian | Chrome agen, kolektor, pelanggan, teknisi diperbarui (menu aktif, tema 3 mode, latar). Beranda tiap role memakai desain #79 + token baru, belum disusun ulang |
| 8 Responsif | Sebagian | Dashboard admin dicek di 390px dan 1440px tanpa overflow horizontal; viewport lain belum difoto |
| 9 Sinkron tema | Selesai | Satu sumber (`useTheme` + skrip `<head>`), sidebar/header/konten/grafik/modal ikut token yang sama |
| 10 Animasi & performa | Sebagian | Transisi 150–250ms, `prefers-reduced-motion`, glow/blur dekoratif dihapus; audit bundle belum |
| 11 Uji regresi | Sebagian | Lihat `WEB_REDESIGN_TEST_REPORT.md` |
