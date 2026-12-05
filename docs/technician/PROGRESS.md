# Progres redesain APK Teknisi

| Tahap | PR | Isi | Status |
|---|---|---|---|
| 1 | #130 | Palet Azure Ocean, tema, Beranda, komponen bersama | Merge, build 1.4.0 |
| 2 | #131 | Menu, Pelanggan, Tiket berbasis kartu | Merge, build 1.5.0 |
| 3 | #132 | Kartu di semua daftar, widget test, dokumen | Merge, build 1.6.0 |
| 4 | #133 | Absen, Profil | Merge, build 1.6.1 |
| 5 | #134 | Perbaikan Absen kosong dan detail GenieACS | Merge, build 1.6.2 |
| 6 | #135 | Detail tiket (bubble), form pelanggan baru (seksi), Login gradien, detail GenieACS | Merge, build 1.7.0 |
| 7 | #136 | Filter router, sumber, dan pencarian di tab Online; FULL_AUDIT, BUG_INVENTORY, IMPLEMENTATION_PLAN, FINAL_REPORT | Merge, build 1.8.0 |
| 8 | #137 | Poles tampilan: GenieACS (kartu perangkat, sinyal RX/TX, detail berseksi), detail pelanggan, ukuran lebih ringkas, catatan pelanggan diblokir | Merge, build 1.9.0 |
| 9 | (PR ini) | Ukuran huruf lebih kecil (skala maks 1,0), detail ONT dan pelanggan dirapikan, teknisi tidak bisa mengubah GPS pelanggan (APK, web, backend 403) | Menunggu review |

## Belum dikerjakan
- Penataan ulang tata letak layar Absen, detail tiket, Daftar Pelanggan Baru, Profil, dan Login (sudah ikut tema baru).
- Filter sumber di tab Online.
- Audit performa dan keamanan terpisah.
- Uji di perangkat nyata: tugas pengguna; belum ada yang diklaim lolos.

## Verifikasi
Analyze dan test dijalankan CI (tidak ada Flutter SDK lokal). Lihat `TEST_REPORT.md`.
