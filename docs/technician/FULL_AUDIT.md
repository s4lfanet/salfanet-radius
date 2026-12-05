# Audit APK Teknisi (tinjauan statis)

Cakupan: kode `mobile/technician_app`, rute backend `api/technician/*`, `api/attendance/me*`, `api/tracking/*`. Metode: membaca kode dan hasil CI. Tidak ada uji di perangkat dan tidak ada uji penetrasi.

## Fungsi
Beranda, Absen, Riwayat, Kasbon, Tiket (ambil, status, balas, foto), Pelanggan (cari, detail, lokasi GPS, telepon, WhatsApp, navigasi), Jaringan (online, offline, terisolir), GenieACS (daftar, detail, reboot, Wi-Fi), tugas cabut ONT, Daftar pelanggan baru, Notifikasi, Profil, Pengaturan. Kesamaan dengan web: `TECHNICIAN_WEB_APK_FEATURE_PARITY.md`.

## Keamanan
- Sesi: cookie `technician-token` (PersistCookieJar), alamat server disimpan lokal. Server dapat diubah pengguna (`server_settings_screen`); URL wajib `http(s)://`.
- Log: `debugPrint` hanya memuat jenis error atau pesan sistem, tanpa token, kata sandi, atau koordinat.
- Izin Android: lokasi (halus dan kasar), kamera, notifikasi, layanan latar depan lokasi, boot, abaikan optimasi baterai, instal paket (pembaruan aplikasi). Semuanya dipakai fitur yang ada.
- Temuan A (rendah): `android:allowBackup` tidak diatur sehingga bawaan Android (aktif). Cookie sesi berada di berkas aplikasi. Saran: set `allowBackup="false"` pada rilis berikutnya. Belum diubah karena menyentuh konfigurasi rilis.
- Temuan B (sedang, backend): `api/technician/genieacs/devices/[deviceId]` mewajibkan router/area untuk teknisi, padahal teknisi tidak punya area. Diubah di PR #134: pemeriksaan lingkup hanya bila parameter dikirim, sama seperti daftar perangkat. Artinya teknisi aktif dapat membuka dan me-reboot perangkat mana pun; keputusan pembatasan per area tetap ada di admin.
- Pelacakan lokasi: hanya bila server mengizinkan (profil, persetujuan, absen terbuka, bukan istirahat). Titik disimpan 90 hari.

## Performa (tinjauan)
- Daftar memakai `ListView.separated/builder` (lazy). Monitor dibatasi 300 sesi di server; filter Online di klien.
- Beranda memuat tiga permintaan paralel dan dibatasi 30 detik antar muat ulang; Absen 15 detik.
- Belum diukur: waktu mulai, memori, jank. Perlu profiling di perangkat (`flutter run --profile`).

## Aksesibilitas dan responsif
- Target sentuh minimal 48dp, kartu KPI mengikuti skala teks, widget test menjaga tidak overflow. Kontras palet mengikuti token Azure Ocean. Belum diuji dengan TalkBack.

## Pembaruan: lokasi GPS pelanggan
Teknisi tidak boleh mengubah koordinat pelanggan. `PATCH /api/technician/customers/[id]/location` sekarang mengembalikan 403; tombol di APK dan portal web teknisi dihapus. Koordinat tetap bisa dilihat dan dipakai untuk navigasi, dan diisi saat mendaftarkan pelanggan baru. Perubahan lokasi pelanggan hanya oleh admin.
