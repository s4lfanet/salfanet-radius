# 06 — Paritas fitur

Aturan: perubahan tahap ini hanya tampilan. Tidak ada perubahan API, logika, izin, atau alur.

| Tahap | Cakupan | Fitur terdampak | Cara cek |
|---|---|---|---|
| 1 | `shared_ui` (`ColoredStatCard`, `QuickActionTile`, `FadeSlideIn`) | Tidak ada: hanya dekorasi dan offset animasi. API widget tidak berubah. | `flutter analyze` + `flutter test` + build 5 APK di CI |

Matriks per fitur (auth, billing, voucher, absensi, OLT, updater, nama/ikon aplikasi, dll.) diisi saat tiap APK dikerjakan.

## Status audit (11 Des 2026)

Matriks per fitur **belum diisi**. Yang ada hanya jaminan umum: perubahan 2.0.9 hanya menyentuh tampilan (warna, tata letak, kolom menu, label), tanpa menyentuh API, logika, izin, ID aplikasi, penandatanganan, atau updater; semua build CI lolos. Alur berikut ditonton lewat rekaman layar HP (Admin, Teknisi, Kolektor, Agen, Pelanggan) dan terlihat berjalan: buka beranda, daftar pelanggan, detail pelanggan, menu Lainnya/Akun, form Buat Tiket, detail OLT/ONU, daftar tagihan, absen. Ini pengamatan sekilas, bukan uji fitur.
