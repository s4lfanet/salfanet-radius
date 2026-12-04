# Audit pelacakan GPS APK Teknisi

Sumber: `lib/core/location/tracking_controller.dart`, `/api/tracking/status|consent|break|ping`, `tracking.service.ts`.

## Cara kerja

- Server yang memutuskan. `GET /api/tracking/status` memberi `active` dan `reason` (NO_CONSENT, DISABLED, NOT_ON_SHIFT, ON_BREAK). APK menyalakan atau mematikan stream sesuai jawaban itu.
- Stream Geolocator berjalan dengan foreground notification ("Lokasi dikirim selama shift berlangsung") dan interval 60 detik.
- Titik disimpan di file lokal (maks. buffer), dikirim per 3 titik atau tiap 2 menit, maks. 100 per batch.
- Respons ping `trackingActive: false` (istirahat, absen pulang, persetujuan dicabut, shift habis) langsung menghentikan stream dan membuang buffer.
- Logout dan sesi kedaluwarsa (401) memanggil `reset()`: stream berhenti dan buffer dihapus.
- Sinkronisasi dijalankan saat tab Absen dimuat (buka aplikasi, kembali ke aplikasi, buka tab, setelah absen/istirahat/persetujuan).

## Temuan

| ID | Severity | Masalah | Status |
|---|---|---|---|
| TRK-1 | P2 | Galat Geolocator saat memulai (misal izin belum dideklarasikan, platform error) tidak tertangkap di `sync()`. | Diperbaiki: ditangkap, status jadi NO_PERMISSION. |
| TRK-2 | P2 | Batch yang ditolak server dengan 400/422 tetap di buffer dan dicoba ulang selamanya, sehingga titik baru tertahan di belakangnya. | Diperbaiki: batch itu dibuang. Galat jaringan/5xx tetap disimpan untuk dicoba lagi. |
| TRK-3 | P3 | Beranda tidak menampilkan status pelacakan. | Diperbaiki: kartu absensi di Beranda menampilkan pelacakan aktif/tidak. |

## Batasan yang tidak dijanjikan

- Force-stop dari pengaturan Android menghentikan pelacakan sampai aplikasi dibuka lagi.
- Restart HP: pelacakan baru berjalan lagi setelah aplikasi dibuka.
- Penghemat baterai pabrikan (Xiaomi, Oppo, Vivo) dapat menunda lokasi walau foreground service aktif.

## Uji perangkat (manual, pemilik)

Minimalkan aplikasi, layar mati, internet putus lalu kembali, GPS dimatikan, izin lokasi dicabut, battery saver, istirahat lalu lanjut, absen pulang, logout.
