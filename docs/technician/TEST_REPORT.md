# Laporan uji APK Teknisi (redesain)

## Otomatis (CI `build-apk.yml`, job technician_app)
- `flutter analyze` dan `flutter test`.
- `test/azure_widgets_test.dart`: palet, `statusTone`, StatCard tanpa overflow (138dp lebar, 221dp tinggi seperti grid Beranda, teks 2x, terang dan gelap), StatusBadge, CardTile, QuickActionCard minimal 48dp.
- `test/models_test.dart`: model sesi.

## Manual di perangkat
Belum dilakukan. Daftar yang perlu dicek pengguna: Beranda pada 320dp dan tablet, mode gelap, font besar, bar navigasi, daftar Tiket/Pelanggan/Kasbon/Riwayat/Notifikasi, Pengaturan.
