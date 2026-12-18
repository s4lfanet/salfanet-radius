# Peta Layar

Inventaris lengkap 124 layar: `docs/NATIVE_APK_SCREEN_INVENTORY.md` (diukur pada commit lama; jumlah file kini lebih besar — lihat UI_AUDIT). Status redesain per layar: `docs/NATIVE_APK_SCREEN_REDESIGN_MATRIX.md`.

| App | Navigasi bawah | Catatan |
|---|---|---|
| Admin | Beranda · Pelanggan · Tagihan · Lainnya (difilter `user.can(permission)`) | "Lainnya" = `MenuGrid` terkelompok; master-detail ≥ 840 dp untuk tiket/pelanggan/tagihan |
| Agen | Beranda dan menu agen | dashboard role agen |
| Kolektor | Beranda dan menu kolektor | stat card simetris |
| Teknisi | Beranda dan menu lapangan | |
| Pelanggan | Beranda, tagihan, bantuan | warna dapat diturunkan dari logo operator |

Daftar tab persisnya per app tidak diverifikasi ulang hari ini; sumber: `features/shell/main_shell.dart` tiap app.
