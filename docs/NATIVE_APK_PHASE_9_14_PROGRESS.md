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
