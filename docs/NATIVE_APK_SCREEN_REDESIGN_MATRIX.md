# Matriks Redesain Layar

Status implementasi dan verifikasi dipisah. Verifikasi visual di perangkat: PENDING MANUAL VERIFICATION untuk semua baris.

| Role | Area | Status implementasi | Komponen bersama | Catatan |
|---|---|---|---|---|
| Admin | Dashboard | IMPLEMENTED (PR #65) | hero gradien, stat tile | indigo #465FFF |
| Admin | Navigasi 5 tab + Jaringan | IMPLEMENTED (PR #64) | adaptiveNavScaffold | izin tetap |
| Admin | Semua daftar CRUD (±54 konfigurasi) | IMPLEMENTED via `CrudListScreen`/`EntityTile` | EntityTile, SkeletonList, lebar maks 760dp | satu perubahan berlaku ke seluruh daftar |
| Admin | Form generik | IMPLEMENTED (lebar maks 760dp) | ResponsiveContainer | |
| Admin | Bottom sheet detail | IMPLEMENTED (lebar maks 640dp) | tema | |
| Agen | Dashboard, Voucher, Saldo, Sesi, Akun | IMPLEMENTED (PR #65/#66) | hero, EntityTile | Tiket di Akun |
| Agen | Cetak voucher/Bluetooth | TIDAK DIUBAH | | PENDING MANUAL VERIFICATION |
| Kolektor | Dashboard hero progres, Setoran, Akun | IMPLEMENTED | | Isolir di Akun |
| Kolektor | Cetak struk | TIDAK DIUBAH | | PENDING MANUAL VERIFICATION |
| Customer | Dashboard, Paket, Bantuan, Akun, tema | IMPLEMENTED | FeatureIconTile, SkeletonList | |
| Customer | Pembayaran/QRIS/WebView | TIDAK DIUBAH | | PENDING MANUAL VERIFICATION |

Detail pelanggan dan detail tagihan admin memakai `DetailHeader`/`DetailSection` (angka utama, status, bagian info) dan master-detail di tablet. Beranda keempat role mengikuti mockup (sapaan, kartu utama, aksi cepat, ringkasan); grafik tren hanya di admin dan kolektor karena API agen dan customer belum menyediakan data per waktu.

Masih memakai pola lama yang konsisten dengan tema: alur pembayaran customer (QRIS/WebView) dan login/OTP.
