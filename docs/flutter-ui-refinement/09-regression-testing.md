# 09 — Uji regresi

| Tahap | flutter analyze | flutter test (shared_ui) | Golden | Build APK |
|---|---|---|---|---|
| 1 | CI | CI | Dibuat ulang di CI, diperiksa manual | CI, 5 APK |

Hasil per tahap dicatat di 10-implementation-progress.md dengan nomor run CI.

## Tahap 1, hasil

- CI run 48578041102 (input `update_goldens`): `flutter analyze` dan `flutter test` shared_ui lulus, 10 golden premium dibuat ulang.
- Golden sebelum dan sesudah disimpan di `screenshots/before/` dan `screenshots/after/`; perbandingan kolektor terang dan gelap di `screenshots/compare_kolektor_*.png`. Teks di golden tampil sebagai kotak (font uji Ahem), yang dinilai hanya warna, bentuk, dan tata letak.
- Temuan dari golden: dua kartu statistik bersebelahan bisa beda tinggi bila hanya satu yang punya caption. Dashboard yang memakai `IntrinsicHeight` + stretch tidak terkena; komponen dibiarkan, dicatat untuk tahap kolektor/agen.

## Tahap 2–6, hasil

- Commit dashboard Pelanggan, Admin, dan Teknisi: `shared_ui` analyze + test lulus dan kelima APK lolos analyze + build release di CI.
- Commit Kolektor/Agen mengubah caption `ColoredStatCard` (2 baris, line-height 1,2), sehingga golden premium berbeda 8,87%. Perbedaan diperiksa: hanya tinggi baris caption, tidak ada regresi lain. Golden dibuat ulang lewat `update_goldens` (commit `test(shared_ui): perbarui baseline golden`).
