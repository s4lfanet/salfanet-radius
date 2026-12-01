# Progres Fase 9–14

Status: implementasi dan verifikasi dicatat terpisah. Tidak ada Flutter SDK di sandbox; verifikasi kompilasi lewat CI (`Build Native APKs`).

## Fase 9
- Dibuat: `mobile/shared_ui` (token, `adaptiveNavScaffold`, `SkeletonList`, `ResponsiveContainer`, `ListDetailLayout`, 5 widget test).
- Dimigrasikan: 4 salinan `adaptive_nav.dart` dihapus (−4 file duplikat); `LoadingView` admin/agen/kolektor kini memakai `SkeletonList` (−±210 baris duplikat); customer: daftar tagihan/tiket/notifikasi memakai `SkeletonList`.
- CI: job `shared_ui` (pub get, analyze, test) wajib lulus sebelum build APK.
- Belum dipindah: EntityTile, StatusPill, SectionHeader, EmptyState/ErrorView, dialog (terikat `Tone`/`Gap` per aplikasi).
- Hasil build: lihat bagian bawah setelah run CI selesai.

## Baseline CI (run 46573186900, sebelum perbaikan tes)
| App | analyze | test |
|---|---|---|
| shared_ui | 0 isu | 5 lulus |
| admin | 8 isu (info/warning lama), 0 error | 100 lulus, 27 gagal |
| agen | 20 isu (info/warning lama), 0 error | 8 lulus (tes tema baru) |
| kolektor | 0 isu | 8 lulus (tes tema baru) |
| customer | 6 isu (deprecated Radio), 0 error | 51 lulus, 7 gagal |

Penyebab kegagalan: (1) harness tes admin tidak menyediakan `AuthProvider` yang dibaca `DetailHeader/ActionBar` (sudah ada sebelum Fase 9, tes lama); (2) harness customer belum menyediakan `ThemeController` (akibat Fase 4); (3) tes menu admin mengasumsikan menu datar, padahal kategori Lainnya tertutup; (4) tes boot customer mencari teks lama "Selamat Datang".

## Setelah perbaikan harness (run 46575944759)
admin 124 lulus / 3 gagal, customer 57 lulus / 1 gagal; ketiganya adalah ekspektasi teks tes, bukan perilaku aplikasi (diperbaiki di commit berikutnya).

## Fase 12 (sebagian)
- Bottom sheet dibatasi 640dp, form admin dibatasi 760dp, daftar dibatasi 760dp di tablet.
- Belum: master-detail nyata di daftar pelanggan/tagihan/tiket (`ListDetailLayout` sudah tersedia), uji text scale 2.0x, uji viewport 320–1280.

## Belum dikerjakan
Fase 11 (form/filter/dialog standar penuh), Fase 13 (performa, perlu perangkat), golden test, integration test, analyze/test blocking di CI (menunggu baseline bersih).

## Tahap lanjutan
- Fase 10/12: master-detail nyata di tiket admin (tablet >= 840dp: daftar di kiri, percakapan di kanan; ponsel tidak berubah).
- Fase 11: konfirmasi "Buang perubahan?" saat keluar dari form admin yang sudah diubah; submit sudah terkunci saat menyimpan (`_saving`).
- Lint: dihapus impor tak terpakai, kurung kurawal interpolasi, variabel tak terpakai (admin/agen).
- Fase 13: audit statis (lihat laporan performa).

## Perbaikan build rilis (run 46583763956)
- Build rilis kolektor gagal 6 kali karena Maven Central membalas HTTP 429 (Too Many Requests) saat Gradle mengunduh Kotlin; bukan kesalahan kode. Job dijalankan ulang dan sukses; keempat APK terbit.
- Pencegahan: workflow kini menyimpan cache Gradle per aplikasi (`~/.gradle/caches`, `wrapper`) sehingga unduhan Maven jauh berkurang. Terbukti berjalan di run 46587112678 (semua job sukses).

## Hasil run 46587112678 (branch feature/native-apk-hardening)
| App | analyze | test |
|---|---|---|
| shared_ui | 0 isu | 5 lulus |
| admin | 7 isu (info/warning lama), 0 error | 127 lulus; skala teks 1.5x/2.0x pada 4 tab: 8 lulus |
| agen | 16 isu, 0 error | 8 lulus |
| kolektor | 0 isu | 8 lulus |
| customer | 6 isu, 0 error | 58 lulus |
Build 4 APK: sukses (trial).

## Pembaruan: Beranda sesuai mockup, tipografi, master-detail

- Tipografi: skala kompak di admin, kolektor, customer (body 13.5, judul 14.5–17, display 30); batas skala teks sistem 0.9–1.3 di semua aplikasi.
- Beranda: admin (Total Pelanggan, Aksi Cepat, Ringkasan Pendapatan), agen (Top Up di kartu saldo, 4 aksi cepat, Statistik Penjualan), kolektor (Target/Terbayar/Belum, ring progres, pintasan), customer (sapaan + ID, Sisa Masa Aktif).
- Master-detail di layar lebar (>=840dp): tiket, pelanggan, dan tagihan admin. Ponsel tidak berubah.
- Lint: curly braces, `context.mounted`, `TickerMode.valuesOf`, dependensi `image`/`pdf` eksplisit. Lint `value` -> `initialValue` dan `RadioGroup` sengaja ditunda karena dapat mengubah perilaku form dan perlu uji perangkat.
- Versi dinaikkan agar updater APK mendeteksi rilis baru (admin 1.0.56, agen 1.4.6, kolektor 1.4.11, customer 1.2.2).
- Belum: grafik tren di Beranda (API belum menyediakan deret waktu), lazy loading tab (perlu persetujuan), baseline performa terukur dan uji perangkat (verifikasi manual).

## Penyelesaian fase 9–14 (PR berikutnya)
| Fase | Status | Bukti |
|---|---|---|
| 9 Fondasi UI bersama | Sebagian besar | `shared_ui` kini berisi token, `adaptiveNavScaffold`, `SkeletonList`, `ResponsiveContainer`, `ListDetailLayout`, `LazyIndexedStack`, `SectionHeader`, `RoleIconTile`; 3 salinan SectionHeader dan 3 salinan RoleIconTile dihapus. `EntityTile`, `StatusPill`, `EmptyState`/`ErrorView` tetap per aplikasi karena terikat `Tone`/`Gap`/palet masing-masing |
| 10 Redesain layar | Selesai untuk Beranda, navigasi, daftar, detail | Beranda 4 role sesuai mockup; detail tagihan/pelanggan memakai `DetailHeader`/`DetailSection` |
| 11 Konsistensi UX | Sebagian | konfirmasi buang perubahan, skeleton, `confirmAction`, komponen filter/empty/error seragam per aplikasi; belum satu paket lintas aplikasi |
| 12 Responsif & aksesibilitas | Selesai di level komponen | tes 320–1280dp, skala teks 1.0/1.3/2.0, target sentuh Android dan label di 4 aplikasi; master-detail tiket/pelanggan/tagihan admin |
| 13 Performa | Sebagian | lazy loading tab; `shouldRepaint` pada grafik; pengukuran frame/memori di perangkat belum dilakukan |
| 14 QA/CI/Docs | Sebagian | analyze (error) dan tes memblokir CI; golden test `shared_ui` dengan baseline dari CI Linux; integration test belum |

Catatan jujur:
- Integration test membutuhkan emulator/perangkat; runner CI saat ini tidak menjalankannya.
- Golden test baru mencakup komponen `shared_ui`; layar penuh belum.
- Semua verifikasi visual di perangkat tetap PENDING MANUAL VERIFICATION.
- Baseline golden diperbarui lewat workflow dispatch dengan input `update_goldens=true`; CI meng-commit PNG ke branch.

