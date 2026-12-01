# Panduan `salfanet_shared_ui`

Lokasi: `mobile/shared_ui`. Dipakai empat aplikasi lewat `salfanet_shared_ui: { path: ../shared_ui }`.

Prinsip: paket hanya bergantung pada Flutter. Tidak ada warna role di dalamnya; semua warna dibaca dari `Theme.of(context)`, jadi indigo/emerald/amber dan branding dinamis customer tetap milik masing-masing aplikasi.

| API | Pakai untuk |
|---|---|
| `WindowSize.of(context)` | compact (<600) / medium (600–839) / expanded (>=840) |
| `AppSizes`, `AppMotion` | target sentuh 48, lebar konten 760, durasi animasi, `AppMotion.reduced` |
| `adaptiveNavScaffold` | tab utama: NavigationBar atau NavigationRail |
| `SkeletonList` | loading daftar; diam saat reduced motion |
| `ResponsiveContainer` | batasi lebar konten di tablet |
| `ListDetailLayout` | master-detail dua panel di tablet |

Menambah komponen: masukkan ke `lib/src`, ekspor di `lib/salfanet_shared_ui.dart`, tambah test di `test/`. Jangan impor kode aplikasi dari paket ini.

Komponen yang masih ada di tiap aplikasi (EntityTile, StatusPill, EmptyState, ErrorView, dialog) bergantung pada `Tone`/`Gap`/`AppTheme` milik aplikasi dan dipindahkan bertahap; lihat NATIVE_APK_PHASE_9_14_PROGRESS.md.
