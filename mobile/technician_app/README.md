# Salfanet Teknisi (technician_app)

Aplikasi Android native untuk teknisi lapangan. Paket `id.my.salfa.technician_app`. Dibuat dari kerangka
`collector_app` (login, tema, pembaruan aplikasi) dengan layar kepegawaian.

## Isi versi 1

- **Absen:** shift hari ini, absen masuk dan pulang dengan selfie dan lokasi, istirahat, status pelacakan.
- **Riwayat:** 14 catatan absen terakhir.
- **Kasbon:** riwayat, sisa cicilan, dan pengajuan kasbon.
- **Akun:** profil, tema, izin latar belakang, cabut persetujuan pelacakan, cek pembaruan, keluar.

Aplikasi juga memuat Tiket, Pelanggan, Jaringan (filter router/sumber), GenieACS, tugas cabut ONT, Daftar pelanggan baru, dan Notifikasi. Desain: `docs/technician/DESIGN_SYSTEM.md`.

## Pelacakan lokasi

Server yang memutuskan kapan pelacakan berjalan (`GET /api/tracking/status`): profil karyawan bertanda
Pelacakan aktif, persetujuan sudah diberikan, absen masuk terbuka, dan tidak sedang istirahat. Selama itu aplikasi
menjalankan layanan latar depan (`geolocator`) dengan notifikasi tetap, mengirim titik tiap sekitar 60 detik ke
`POST /api/tracking/ping` dalam batch, dan menyimpan titik yang belum terkirim di berkas lokal sampai berhasil.

Batas yang diketahui:

- Bila aplikasi dimatikan paksa dari daftar aplikasi, sebagian HP menghentikan layanan. Teknisi diminta tidak menutup
  paksa dan mengizinkan aplikasi berjalan di latar belakang (Akun, "Izinkan berjalan di latar belakang").
- Titik tidak dikirim saat tidak ada sinyal; semuanya dikirim begitu tersambung lagi (maksimal 2000 titik tertahan).

## API yang dipakai

`/api/technician/auth/*`, `/api/attendance/me` (+ `check-in`, `check-out`), `/api/tracking/*`
(`status`, `consent`, `ping`, `break`), `/api/cash-advance/me`, `/api/public/apk-releases`.

## Build

```
cd mobile/technician_app
flutter pub get
flutter build apk --release --split-per-abi --dart-define=API_BASE_URL=https://domain-anda
```

CI membangunnya bersama aplikasi lain (artifact `salfanet-technician`). Push notification belum ada di versi 1.
