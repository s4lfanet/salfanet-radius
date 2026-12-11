# 07 — Audit pola generik

| Pola | Temuan | Tindakan |
|---|---|---|
| Gradien berlebihan | `ColoredStatCard` dan `QuickActionTile` bergradien di setiap kartu | Diganti tinted rata (tahap 1) |
| Bayangan berwarna | `QuickActionTile` | Dihapus (tahap 1) |
| Gradien hero | `HeroCard`, `PremiumBackdrop` | Dipertahankan: satu per layar |
| Warna hardcode | 104 di lima APK, terbanyak di Pelanggan | Dikerjakan per APK |
| Grafik/tren palsu | Belum ditemukan di dashboard; dicek ulang per APK | - |
| Komponen ganda | APK Pelanggan punya `StatusColors` dan badge status sendiri, berbeda nilai dengan `SemanticColors` bersama (mis. merah B42318 vs B91C1C) | `StatusColors` mendelegasikan ke `SemanticColors`; badge tagihan/tiket diganti `StatusChip` |
| Dua hero di satu layar | Dashboard Admin punya hero pelanggan dan hero pendapatan | Pendapatan jadi satu-satunya hero; pelanggan jadi kartu statistik |
| Teks generik | Subjudul "Kelola jaringan, pelanggan, dan operasional ISP Anda." di dashboard Admin | Dihapus |
| Kartu asimetris | Kartu metrik jaringan Admin bisa beda tinggi | `IntrinsicHeight` + stretch per baris (2 kartu, murah) |
| Teks generik | Subjudul "Kelola penagihan…" (Kolektor) dan "Kelola voucher, transaksi, dan saldo Anda." (Agen) | Dihapus |
| Nominal terpotong | Caption kartu statistik 1 baris dengan elipsis, nominal di kartu sepertiga lebar terpotong | Caption 2 baris; baris kartu disamakan tinggi |
| Gradien + bayangan di ikon | `RoleIconTile` (semua daftar dan menu) | Warna solid |
| Badge tanpa fungsi | Badge merah jumlah submenu di kategori menu Admin | Dihapus (jumlah tetap dibacakan pembaca layar) |
