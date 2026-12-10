# 07 — Audit pola generik

| Pola | Temuan | Tindakan |
|---|---|---|
| Gradien berlebihan | `ColoredStatCard` dan `QuickActionTile` bergradien di setiap kartu | Diganti tinted rata (tahap 1) |
| Bayangan berwarna | `QuickActionTile` | Dihapus (tahap 1) |
| Gradien hero | `HeroCard`, `PremiumBackdrop` | Dipertahankan: satu per layar |
| Warna hardcode | 104 di lima APK, terbanyak di Pelanggan | Dikerjakan per APK |
| Grafik/tren palsu | Belum ditemukan di dashboard; dicek ulang per APK | - |
| Komponen ganda | APK Pelanggan punya `StatusColors` dan badge status sendiri, berbeda nilai dengan `SemanticColors` bersama (mis. merah B42318 vs B91C1C) | `StatusColors` mendelegasikan ke `SemanticColors`; badge tagihan/tiket diganti `StatusChip` |
