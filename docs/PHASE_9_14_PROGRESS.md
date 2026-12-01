
## Pembaruan: Beranda sesuai mockup, tipografi, master-detail

- Tipografi: skala kompak di admin, kolektor, customer (body 13.5, judul 14.5–17, display 30); batas skala teks sistem 0.9–1.3 di semua aplikasi.
- Beranda: admin (Total Pelanggan, Aksi Cepat, Ringkasan Pendapatan), agen (Top Up di kartu saldo, 4 aksi cepat, Statistik Penjualan), kolektor (Target/Terbayar/Belum, ring progres, pintasan), customer (sapaan + ID, Sisa Masa Aktif).
- Master-detail di layar lebar (>=840dp): tiket, pelanggan, dan tagihan admin. Ponsel tidak berubah.
- Lint: curly braces, `context.mounted`, `TickerMode.valuesOf`, dependensi `image`/`pdf` eksplisit. Lint `value` -> `initialValue` dan `RadioGroup` sengaja ditunda karena dapat mengubah perilaku form dan perlu uji perangkat.
- Versi dinaikkan agar updater APK mendeteksi rilis baru (admin 1.0.56, agen 1.4.6, kolektor 1.4.11, customer 1.2.2).
- Belum: grafik tren di Beranda (API belum menyediakan deret waktu), lazy loading tab (perlu persetujuan), baseline performa terukur dan uji perangkat (verifikasi manual).
