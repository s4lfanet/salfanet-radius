# 01 — Audit UI Flutter

Baseline: master `9b452ee`, 10 Des 2026. Lima APK + `shared_ui`, sekitar 270 file Dart dan 60 ribu baris.

## Batasan lingkungan audit

- Flutter SDK tidak bisa dipasang di sandbox pengerja (unduhan dari `storage.googleapis.com` diblokir proxy). `flutter analyze`, `flutter test`, golden, dan build APK dijalankan lewat GitHub Actions (`build-apk.yml`).
- Tidak ada emulator atau perangkat. Profiling DevTools dan uji di HP belum bisa dilakukan; status layar paling tinggi TESTED (lolos CI), bukan VERIFIED.
- Golden `shared_ui` dibuat ulang lewat input `update_goldens` di workflow, lalu gambarnya diperiksa sebelum dipakai sebagai baseline baru.

## Temuan utama

1. **Komponen premium hanya di dashboard dan menu.** Di kelima APK, `HeroCard`/`ColoredStatCard`/`QuickActionTile` hanya muncul di dashboard; daftar, detail, form, dan dialog memakai widget lokal masing-masing aplikasi.
2. **Gradien di setiap kartu.** `ColoredStatCard` dan `QuickActionTile` memakai gradien, dan `QuickActionTile` juga bayangan berwarna, sehingga semua kartu bersaing dengan `HeroCard`. Diperbaiki di tahap 1 (lihat 04-color-system.md).
3. **Offset animasi masuk proporsional.** `FadeSlideIn` menggeser 4% tinggi anak; untuk section setinggi 1000 dp itu 40 dp. Diganti 8 dp tetap (tahap 1).
4. **APK Pelanggan paling banyak warna hardcode** (84), terutama di dashboard, tiket, dan layar paket. Prioritas tahap 2.
5. **`IntrinsicHeight` di `MenuGrid` dan dua dashboard** (kolektor, agen). Belum diprofil; tidak diganti tanpa bukti (lihat 08-performance-report.md).
6. **Kontras warna semantik memenuhi target.** Semua pasangan `fg`/`container` ≥ 4,5:1 dan `onContainer`/`container` ≥ 8:1 di terang dan gelap (lihat 04-color-system.md).
