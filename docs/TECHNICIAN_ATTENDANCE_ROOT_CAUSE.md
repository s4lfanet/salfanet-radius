# Absensi APK Teknisi: analisis akar masalah

Status: **akar masalah tunggal belum terbukti.** Audit kode tidak menemukan ketidakcocokan kontrak antara APK dan backend. Dokumen ini mencatat apa yang sudah dicek, cacat yang ditemukan dan diperbaiki, serta bukti yang masih dibutuhkan dari perangkat.

Basis: master `fb29147`, APK Teknisi `1.2.0+3`.

## Sudah dicek dan cocok

| Bagian | Hasil |
|---|---|
| Sesi | Login memasang cookie `technician-token` dengan `path: '/'`. `PersistCookieJar` mengirimnya ke `/api/attendance/*` dan `/api/tracking/*`. |
| Pemetaan karyawan | `employeeFromRequest`: akun Kelola Teknisi lewat `employee.technicianId`, akun Admin & Role (TECHNICIAN) lewat `employee.adminUserId`. Tanpa profil: 404 "Profil karyawan belum dibuat". |
| Kontrak check-in/out | APK mengirim multipart `lat`, `lng`, `accuracy`, `mock`, `photo`, sesuai `readPoint`. |
| Tipe foto | dio 5.11.1 menebak MIME dari nama file. `selfie.jpg` menjadi `image/jpeg`, diterima backend. |
| Waktu shift | `wibDateString`/`shiftWindow` menghitung dalam WIB. Shift lewat tengah malam dan siaga 24 jam ditangani lewat pengecekan hari kemarin. |
| Duplikasi | Kunci unik (employee, tanggal) dan `updateMany ... checkOutAt: null` mencegah dobel check-in dan check-out. |

## Cacat yang ditemukan dan diperbaiki

| ID | Severity | Masalah | Perbaikan |
|---|---|---|---|
| ATT-1 | P1 | Galat kamera (izin ditolak, tidak ada kamera) adalah `PlatformException`. Galat itu tidak tertangkap, jadi tombol absen kembali diam tanpa pesan. | Ditangkap, lalu pesan Bahasa Indonesia ditampilkan. |
| ATT-2 | P1 | Galat Geolocator selain timeout (`LocationServiceDisabledException`, `PermissionDeniedException`) juga lolos tanpa pesan. | `readPosition` memetakan semua galat ke pesan yang jelas. |
| ATT-3 | P1 | Hanya satu percobaan GPS akurasi tinggi selama 25 detik. Di dalam gedung sering gagal "Lokasi belum terbaca". | Akurasi tinggi 20 detik, lalu akurasi sedang 15 detik, lalu posisi terakhir yang berumur di bawah 2 menit. Geofence dan tanda `LOW_ACCURACY` tetap diperiksa server. |
| ATT-4 | P2 | Tab Absen dan Beranda hidup di `IndexedStack` dan hanya dimuat sekali. Statusnya bisa basi (jadwal baru, jendela absen sudah buka). | Dimuat ulang saat tab dibuka, dengan jeda minimum 15/30 detik. |
| ATT-5 | P2 | Tombol istirahat hanya tampil bila pelacakan aktif. Backend `/api/tracking/break` tidak mensyaratkan pelacakan. | Tombol selalu tampil saat bertugas. |
| ATT-6 | P2 | Respons 409 (sudah tercatat) tidak memuat ulang status. | Status dimuat ulang setelah 409. |
| ATT-7 | P2 | Pembatalan foto selfie diam saja. | Pesan "Foto selfie dibatalkan. Absen belum tercatat." |

## Bukti yang masih dibutuhkan

Kasus yang masih mungkin menjadi penyebab, dan cara membedakannya di HP:

1. **"Profil karyawan belum dibuat. Hubungi admin"**: akun teknisi belum dibuatkan profil di Kepegawaian > Karyawan. Ini data, bukan bug.
2. **"Belum ada jadwal shift untuk Anda hari ini"**: profil tidak punya shift default dan tidak ada di roster, atau shift-nya nonaktif.
3. **"Absen masuk belum dibuka untuk shift ini"**: absen sebelum jam buka (`checkInOpenMinutes`).
4. **"Anda X m dari ...":** geofence aktif dan posisi di luar radius.
5. **Tombol berputar lalu diam**: ATT-1/ATT-2, diperbaiki di sini.

Uji di perangkat nyata (tanggung jawab pemilik): check-in dan check-out dengan dan tanpa selfie, tolak izin kamera, matikan GPS, di dalam gedung, dan shift lewat tengah malam.
