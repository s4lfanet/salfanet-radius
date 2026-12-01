# salfanet_shared_ui

Fondasi UI bersama untuk admin, agen, kolektor, dan customer. Hanya bergantung pada Flutter;
semua warna dibaca dari `Theme.of(context)` sehingga warna role dan branding dinamis customer tidak berubah.

| Komponen | Fungsi |
|---|---|
| `WindowSize`, `Breakpoints` | compact < 600, medium 600–839, expanded >= 840 |
| `AppSizes`, `AppMotion` | ukuran baku dan durasi animasi; `AppMotion.reduced` |
| `adaptiveNavScaffold` | NavigationBar (ponsel) / NavigationRail (tablet) |
| `SkeletonList` | placeholder loading, hormati reduced motion |
| `ResponsiveContainer` | batasi lebar konten di tablet |
| `ListDetailLayout` | master-detail dua panel di tablet |

Pakai: `salfanet_shared_ui: { path: ../shared_ui }` di pubspec aplikasi.
