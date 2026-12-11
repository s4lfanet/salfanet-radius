# 06 — Paritas fitur

Aturan: perubahan penyempurnaan UI hanya tampilan. Tidak ada perubahan API, logika, izin, atau alur.

## Bukti dari diff (baseline `9b452ee` sampai 2.0.9)

File `lib/` yang berubah (selain detail ONU Admin dari PR terpisah): hanya widget bersama (`entity_tile`, `menu_grid`, `premium_components`, `role_icon_tile`, `result_screen`), tema warna status Pelanggan (`feature_colors.dart`), dan layar dashboard/menu/daftar/tagihan/tiket/beranda. **Tidak ada** file di jalur `api/`, `provider`, `models/`, `auth`, `push`, updater, `android/`, `ios/`, gradle, atau keystore yang berubah. ID aplikasi dan penandatanganan tidak tersentuh.

## Matriks

| Fitur | Admin | Teknisi | Kolektor | Agen | Pelanggan | Dasar penilaian |
|---|---|---|---|---|---|---|
| Login/auth | tak berubah | tak berubah | tak berubah | tak berubah | tak berubah | tidak ada file auth di diff |
| Dashboard | tampilan | tampilan | tampilan | tampilan | tampilan | data dan pemanggilan API tak berubah |
| Menu/navigasi | kolom + badge | tak berubah | spasi | tak berubah | tak berubah | rute tak berubah |
| Tagihan/pembayaran | tampilan daftar | - | tampilan daftar | - | tampilan kartu/status | logika bayar tak berubah |
| Tiket | tak berubah | tak berubah | - | - | lencana status | - |
| Absensi | - | kartu status | tak berubah | - | - | logika absensi tak berubah |
| Push/updater | tak berubah | tak berubah | tak berubah | tak berubah | tak berubah | tidak ada file push/updater di diff |
| Nama dan ikon aplikasi | tak berubah | tak berubah | tak berubah | tak berubah | tak berubah | tidak ada file android/ios di diff |

Keterbatasan: dinilai dari diff dan build CI, ditambah rekaman layar HP 11 Des 2026 yang memperlihatkan alur utama berjalan. Bukan uji fungsional per fitur.
