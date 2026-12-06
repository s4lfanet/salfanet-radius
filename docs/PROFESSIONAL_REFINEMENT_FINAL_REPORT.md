# Laporan Akhir (tahap 1)

Status: **sebagian**. Tahap 1 selesai; tahap berikutnya ada di `PROFESSIONAL_REFINEMENT_PLAN.md`.

## Angka (web, `frontend/src`)

| Item | Sebelum | Sesudah |
|------|---------|---------|
| `bg-gradient-to` | 172 | 18 |
| `shadow-xl/2xl` | 25 | 1 |
| shadow glow arbitrer (`shadow-[0_6/16/24px…]`) | 129 | 4 |
| `bg-clip-text` | 9 | 0 |
| `blur-3xl` dekoratif | 8 | 0 |
| baris dengan emoji | 124 | 46 (template pesan, peta, ikon tab) |

File diubah: 168. APK diperiksa: admin, agen, kolektor, pelanggan, teknisi, `shared_ui` (audit statis). APK diubah: admin 1.0.62+63, agen 1.4.12+20, kolektor 1.5.3+28, teknisi 1.10.5+18. Pelanggan tidak berubah.

## Belum
Lihat `PROFESSIONAL_REFINEMENT_PLAN.md`. Hasil uji ada di `PROFESSIONAL_REFINEMENT_TEST_REPORT.md`.

## Kesiapan merge
Menunggu CI dan tinjauan visual Anda di mode terang dan gelap.

## Tahap 2 sampai 4 (PR #148, #149, dan PR ini)
- Komentar yang mengulang kode: 1107 dihapus. Teks UI: 9 diringkas. File tak terpakai: 10 dihapus.
- Aksesibilitas web: 103 tombol hanya-ikon diberi `aria-label` (Bahasa Indonesia, dari jenis ikon); fokus keyboard default untuk tombol, tautan, dan elemen `tabindex` (`:where()`, specificity nol). Reduced motion sudah ada di `globals.css`.
- Aksesibilitas APK: target sentuh tombol ikon pada `detail.dart` 44 menjadi 48dp (admin, agen, kolektor); satu `IconButton` compact di agen dikembalikan ke ukuran standar. Versi: admin 1.0.63, agen 1.4.13, kolektor 1.5.4.

## Belum dikerjakan dan alasannya
- Token warna (±490 hex): sebagian besar ada di konfigurasi chart, peta, dan style inline. `globals.css` punya override mode terang per kelas palet, jadi penggantian otomatis bisa mengubah tampilan. Perlu dilihat per halaman.
- Kartu bersarang, stat card tidak simetris, header tinggi: tidak bisa dideteksi dari kode secara andal; perlu tinjauan visual.
- Hapus 8 dependency frontend: menunggu `pnpm remove` di lingkungan dengan akses CDN. `cross-env` dipakai script build, jangan dihapus.
- Flutter analyze/test/build: berjalan di CI saat build rilis.

## Audit rujukan dokumen
42 rujukan file di `docs/*.md` menunjuk path yang sudah tidak ada: 36 di `ROADMAP_RESTRUCTURING.md` dan 6 di dokumen roadmap lain. Semuanya catatan riwayat (file yang dipindah atau dihapus pada restrukturisasi), jadi dibiarkan. Satu rujukan di dokumen aktif (`ISOLATION_SYSTEM.md`, lokasi pengaturan isolasi) diperbaiki ke `backend/src/server/services/isolation.service.ts`.

## Koreksi
Pedoman pengembangan awalnya ditulis ke `AGENTS.md`, tetapi file itu ada di `.gitignore` sehingga tidak pernah ter-commit. Isinya dipindahkan ke bagian "Standar kualitas UI dan kode" di `docs/DEVELOPMENT.md`.

## Token warna dan kartu bersarang (tahap 9)

**Kartu bersarang.** Dideteksi dari DOM hasil render (elemen berborder, bulat, dan berlatar di dalam elemen serupa) pada 162 halaman admin dan portal. Hanya 18 halaman yang punya elemen bersarang, dan hampir semuanya pola yang disengaja: kotak peringatan `PageGuide` (amber) di dalam kartu konten, ubin pilihan (pilih metode bayar/tipe), dan panel filter di dalam kartu tabel. Tidak ada kartu-dalam-kartu yang perlu dibongkar, jadi tidak ada perubahan. Pengukuran memakai data kosong; halaman dengan data nyata bisa berbeda.

**Hex hardcoded.** ±644 hex di tsx ternyata bukan UI bertema: template cetak invoice/riwayat (HTML mandiri tanpa variabel CSS, disalin di `admin/invoices`, `admin/pppoe/users`, `customer/history`), warna data (tipe kartu OLT, diagram splitter/jointer, peta), dan halaman isolir mandiri. Menggantinya dengan token tema justru merusak dokumen cetak dan diagram, jadi tidak dilakukan. Yang diubah: pada template cetak, gradient dan bayangan besar diganti solid/dihapus (kertas tidak membutuhkan bayangan).

**Catatan.** Template cetak yang sama disalin di 3 file. Menyatukannya menjadi satu modul bersama masuk akal tetapi mengubah kode dokumen pelanggan; belum dilakukan.
