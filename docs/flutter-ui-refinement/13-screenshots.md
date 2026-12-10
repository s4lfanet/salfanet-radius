# 13 — Tangkapan layar nyata

Dibuat oleh workflow `.github/workflows/ui-screenshots.yml` dari `mobile/*/test/screenshots_test.dart` (tag `screenshots`, tidak ikut build biasa). Memakai font aplikasi (Plus Jakarta Sans) dan ikon Material, lebar 360 dp, terang dan gelap. Hasil di `screenshots/apps/<aplikasi>/`.

Isi saat ini: menu Lainnya/Akun/Menu kelima APK, dan contoh daftar tagihan (filter, baris status, keadaan kosong) di Admin, Kolektor, Agen. Data contoh hanya di test, tidak di kode produksi.

Ini bukan pengganti uji di perangkat: tidak ada status bar, gestur, kinerja, atau data server nyata.
