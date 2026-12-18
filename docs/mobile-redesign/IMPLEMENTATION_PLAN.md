# Rencana Implementasi dan Status 14 Fase

| Fase master prompt | Status | Bukti / catatan |
|---|---|---|
| 1 Audit | Selesai | `NATIVE_APK_UX_AUDIT.md`, `UI_AUDIT.md` (diperbarui) |
| 2 Arah visual | Selesai (arah sudah dipilih) | `DESIGN.md` |
| 3 Anti-AI-slop | Selesai | `AI_SLOP_AUDIT.md` |
| 4 Design system | Selesai untuk token/komponen | 553 literal `fontSize` hanya memakai ±12 nilai yang seragam (12,5/13/12/15/14/…); sengaja tidak dimigrasi, lihat UI_AUDIT temuan 3 |
| 5 Dashboard per role | Selesai (uji perangkat belum) | `PHASE_9_14_PROGRESS.md` |
| 6 Menu Lainnya | Selesai | `MenuGrid` |
| 7 Navigasi M3 | Selesai | `adaptiveNavScaffold` |
| 8 List/form/detail | Sebagian | form/filter/dialog belum distandarkan lintas app |
| 9 Terang/gelap, WCAG | Sebagian | kontras diuji otomatis; `Colors.white/black` sudah diaudit (1 bug diperbaiki) |
| 10 Motion | Hampir selesai | reduced-motion kini juga di splash (2.0.24) |
| 11 Performa | **Belum** | butuh profiling di perangkat |
| 12 Batas perubahan | Dipatuhi | tidak ada perubahan backend/bisnis |
| 13 QA | Sebagian | lihat `QA_REPORT.md` |
| 14 Audit independen | Sebagian | `FINAL_AUDIT.md` |

## Sisa pekerjaan (urut nilai)
1. Keputusan produk: batas `TextScaler` 0,85–1,0 (UI_AUDIT temuan 5).
2. Profiling di perangkat nyata (oleh Tian) dan screenshot layar sungguhan.
3. Uji fungsional per fitur di perangkat/server uji (matriks paritas fitur per role sudah ada di `flutter-ui-refinement/06-feature-parity.md`, tapi buktinya hanya render otomatis, bukan fungsi).
4. Opsional: migrasi literal `fontSize` ke `TextTheme` bila ingin satu sumber ukuran huruf.
