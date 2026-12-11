# 05 — Sistem gerak

Durasi dari `AppMotion`: tekan 120 ms, masuk 260 ms, standar 250 ms, halaman 300 ms. Semua lewat `AppMotion.safe`, jadi nol saat reduced motion aktif.

- `FadeSlideIn`: sekali per widget (rebuild tidak mengulang), naik 8 dp tetap (sebelumnya 4% tinggi anak), jeda bertahap untuk daftar. Controller dibuang di `dispose`; jeda memakai cek `mounted`.
- `AnimatedValueText`: hanya beranimasi saat nilai berubah, tidak saat pertama tampil.
- `_Pressable`: skala 0,97 + getar ringan `selectionClick`.
- `ProgressCard`: bilah progres beranimasi dari 0 ke nilai.

Belum diaudit: semua `AnimationController` di luar `shared_ui` (tahap berikutnya per APK).
