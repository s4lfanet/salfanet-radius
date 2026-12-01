# Progres Fase 9–14

Status: implementasi dan verifikasi dicatat terpisah. Tidak ada Flutter SDK di sandbox; verifikasi kompilasi lewat CI (`Build Native APKs`).

## Fase 9
- Dibuat: `mobile/shared_ui` (token, `adaptiveNavScaffold`, `SkeletonList`, `ResponsiveContainer`, `ListDetailLayout`, 5 widget test).
- Dimigrasikan: 4 salinan `adaptive_nav.dart` dihapus (−4 file duplikat); `LoadingView` admin/agen/kolektor kini memakai `SkeletonList` (−±210 baris duplikat); customer: daftar tagihan/tiket/notifikasi memakai `SkeletonList`.
- CI: job `shared_ui` (pub get, analyze, test) wajib lulus sebelum build APK.
- Belum dipindah: EntityTile, StatusPill, SectionHeader, EmptyState/ErrorView, dialog (terikat `Tone`/`Gap` per aplikasi).
- Hasil build: lihat bagian bawah setelah run CI selesai.
