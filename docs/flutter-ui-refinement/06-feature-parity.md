# 06 — Paritas fitur

Aturan: perubahan tahap ini hanya tampilan. Tidak ada perubahan API, logika, izin, atau alur.

| Tahap | Cakupan | Fitur terdampak | Cara cek |
|---|---|---|---|
| 1 | `shared_ui` (`ColoredStatCard`, `QuickActionTile`, `FadeSlideIn`) | Tidak ada: hanya dekorasi dan offset animasi. API widget tidak berubah. | `flutter analyze` + `flutter test` + build 5 APK di CI |

Matriks per fitur (auth, billing, voucher, absensi, OLT, updater, nama/ikon aplikasi, dll.) diisi saat tiap APK dikerjakan.
