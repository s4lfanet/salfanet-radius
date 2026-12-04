# Desain Sistem APK Teknisi — Azure Ocean

Sumber kebenaran: `mobile/technician_app/lib/core/theme/app_theme.dart` dan `core/widgets/azure.dart`.

## Warna
| Token | Terang | Gelap |
|---|---|---|
| Primary | #465FFF | #7C8FFF |
| Latar | #F1F4FC | #0B1220 |
| Permukaan | #FFFFFF | #141E30 |
| Permukaan 2 | #F8FAFC | #1B2940 |
| Border | #E2E8F0 | #29364D |
| Teks | #0F172A / #475569 | #F8FAFC / #CBD5E1 |

Warna semantik lewat `Tone` (primary, accent/sky, success, warning, danger, neutral, violet) dan `context.tone(...)`. Layar tidak boleh memakai hex mentah atau `Colors.green/red/orange`; `Pill` memetakan warna lama ke tone.

## Bentuk dan jarak
Radius kartu 18, kontrol 12, pil penuh. Jarak lewat `Gap` (4/8/12/16/24). Target sentuh minimal 48dp (tombol 52dp). Animasi 150–250ms dan mengikuti reduced motion.

## Tipografi
Plus Jakarta Sans. Judul halaman 24, bagian 17–18, judul kartu 15, isi 14, caption 12.5, angka KPI 26.

## Komponen bersama (`core/widgets/azure.dart`)
`WelcomeHeader`, `StatCard`, `StatusBadge`, `QuickActionCard`, `CardTile`. Juga `Pill`, `EmptyState`, `ErrorView`, `showToast`, `confirmAction`. `shared_ui` tidak diubah, jadi APK lain tidak terdampak.

## Navigasi
Material 3 NavigationBar, 5 tab: Beranda, Absen, Tiket, Pelanggan, Menu; indikator bulat dan ikon terpilih.

## Responsif
Grid KPI dihitung dari lebar dan skala teks agar tidak overflow pada 320–430dp dan font besar. Widget test memeriksa kartu pada lebar 150dp dengan teks 2x di tema terang dan gelap.
