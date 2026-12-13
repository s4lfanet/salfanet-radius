# 05 — Sistem gerak

Durasi dari `AppMotion`: tekan 120 ms, masuk 260 ms, standar 250 ms, halaman 300 ms. Semua lewat `AppMotion.safe`, jadi nol saat reduced motion aktif.

- `FadeSlideIn`: sekali per widget (rebuild tidak mengulang), naik 8 dp tetap (sebelumnya 4% tinggi anak), jeda bertahap untuk daftar. Controller dibuang di `dispose`; jeda memakai cek `mounted`.
- `AnimatedValueText`: hanya beranimasi saat nilai berubah, tidak saat pertama tampil.
- `_Pressable`: skala 0,97 + getar ringan `selectionClick`.
- `ProgressCard`: bilah progres beranimasi dari 0 ke nilai.

Belum diaudit: semua `AnimationController` di luar `shared_ui` (tahap berikutnya per APK).

## Audit controller dan reduced motion (11 Des 2026, hasil baca kode)

- Semua `AnimationController` (splash 5 APK, `menu_grid`, `premium_components`, `skeleton`) dibuang di `dispose`.
- Semua `Timer.periodic` di 5 APK punya `cancel()` di file yang sama.
- Komponen `shared_ui` (skeleton, kartu, menu, transisi halaman) menghormati `disableAnimations`.
- Celah ditemukan dan diperbaiki: carousel promo Pelanggan dan Agen berputar otomatis tiap 5 detik tanpa memeriksa reduced motion. Sekarang tidak berputar otomatis bila pengguna meminta animasi dikurangi.
- Belum diperiksa: splash screen (animasi satu kali, dampak kecil).


- Transisi halaman (13 Des 2026): fade-through kini berurutan, halaman lama memudar pada 0 sampai 0,3 dan halaman baru muncul pada 0,3 sampai 1 dari durasi rute, sehingga tidak ada saat kedua halaman semi-transparan bersamaan (sebelumnya penyebab laporan konten bertumpuk). Dijaga oleh test regresi di `shared_ui/test/page_transitions_test.dart`.
