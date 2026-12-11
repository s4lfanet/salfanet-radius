# 03 — Design system

Sumber tunggal: `mobile/shared_ui/lib/src/`. Tidak ada sistem tema kedua.

| File | Isi |
|---|---|
| `tokens.dart` | `AppMotion` (durasi, reduced motion), `AppSizes` (target sentuh 48 dp) |
| `design_tokens.dart` | `RoleColorTokens`, `SemanticColors` (`SemanticPair` fg/container/onContainer), `SurfaceTokens`, `salfanetBrand` |
| `premium_components.dart` | `HeroCard`, `ColoredStatCard`, `ProgressCard`, `QuickActionTile`, `StatusChip`, `PremiumBackdrop`, `AnimatedValueText`, `FadeSlideIn` |
| `menu_grid.dart` | `MenuGrid`, `MenuTile` |
| `page_transitions.dart` | `SalfanetPageTransitionsBuilder` |

## Aturan pakai

- Satu `HeroCard` per layar, satu-satunya kartu bergradien.
- Statistik memakai `ColoredStatCard` dengan `StatTone` (makna), bukan hex.
- Status selalu teks + warna (`StatusChip`), tidak warna saja.
- Angka uang dan statistik memakai `_Figure`: tabular, mengecil bila panjang, tidak terpotong.
