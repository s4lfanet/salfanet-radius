# Design tokens — Premium Colorful (usulan, belum diterapkan)

Semua rasio kontras di bawah dihitung dengan skrip (WCAG 2.x), bukan perkiraan. Teks normal ≥ 4,5:1.

## 1. RoleColorTokens

| Role | primary (L) | primary (D) | brandDeep | container (L) | onContainer (L) | container (D) | onContainer (D) | bg gelap bertint |
|---|---|---|---|---|---|---|---|---|
| Admin | `#465FFF` | `#98A6FF` | `#2F3FB8` | `#E3E8FF` | `#1B2470` | `#232C6B` | `#DDE3FF` | `#12182B` |
| Teknisi | `#0369A1` | `#4FC3F7` | `#064B73` | `#E0F2FE` | `#0C4A6E` | `#0C3A58` | `#BAE6FD` | `#0E1A2B` |
| Kolektor | `#B45309` | `#FBBF24` | `#7C3A06` | `#FEF3C7` | `#78350F` | `#4A2A0A` | `#FDE68A` | `#171A20` |
| Agen | `#047857` | `#34D399` | `#065F46` | `#D1FAE5` | `#064E3B` | `#0B3D2E` | `#A7F3D0` | `#0D1B26` |
| Pelanggan | `#465FFF` | `#98A6FF` | `#2F3FB8` | `#E3E8FF` | `#1B2470` | `#232C6B` | `#DDE3FF` | `#12182B` |

Catatan: Admin dan Pelanggan sama-sama #465FFF sesuai brief; beda diberikan lewat struktur dashboard, bukan warna.

## 2. SemanticColorTokens (fg / container / onContainer)

| Semantik | Light | Dark |
|---|---|---|
| success | `#047857` / `#D1FAE5` / `#064E3B` | `#34D399` / `#0B3D2E` / `#A7F3D0` |
| warning | `#B45309` / `#FEF3C7` / `#78350F` | `#FBBF24` / `#4A2A0A` / `#FDE68A` |
| danger | `#B91C1C` / `#FEE2E2` / `#7F1D1D` | `#F87171` / `#4C1414` / `#FECACA` |
| info | `#1D4ED8` / `#DBEAFE` / `#1E3A8A` | `#60A5FA` / `#16264F` / `#BFDBFE` |
| neutral | `#475569` / `#E2E8F0` / `#1E293B` | `#94A3B8` / `#1E293B` / `#CBD5E1` |

## 3. SurfaceTokens (hierarki, tidak lagi satu warna)

| Token | Light | Dark |
|---|---|---|
| background | `#F1F4F9` | `#0B1120` |
| surfaceContainerLow | `#F7F9FC` | `#0F1626` |
| surface (kartu konten) | `#FFFFFF` | `#131B2C` |
| surfaceContainer | `#EEF2F7` | `#18223A` |
| surfaceContainerHigh | `#E6EBF2` | `#1E2A45` |
| surfaceContainerHighest | `#DCE3EC` | `#26345A` |
| onSurface | `#0F172A` | `#E6EAF2` |
| onSurfaceVariant | `#4B5768` | `#A3AEC2` |
| outlineVariant | `#CBD5E1` | `#33415C` |

Saat ini kelima tema memetakan surfaceContainerLowest/Low/(Container) ke satu warna yang sama; usulan ini memisahkannya agar kartu konten, panel, dan chip punya lapisan berbeda.

## 4. TypographyTokens

Tetap Plus Jakarta Sans. Skala yang ada dipertahankan (24/20/17/14.5/14/13/12/11); tambahan: `figureLarge` 28/w800 untuk angka hero, `figureMedium` 20/w800 untuk statcard, keduanya dengan `FontFeature.tabularFigures()` agar angka rupiah sejajar dan `FittedBox(scaleDown)` agar nominal panjang tidak terpotong.

## 5. Spacing / Radius / Motion

- Spacing: pakai `Gap` yang ada (4/8/12/16/24), dipindah ke shared_ui.
- Radius: control 12, card 16, hero 20, pill 999 (sama dengan sekarang; tidak membesar).
- Motion: pakai `AppMotion` yang ada (150/250/300 ms, menghormati reduced motion); tambahan hanya `countUp` 400 ms untuk angka statcard.

## 6. Aturan penggunaan (hybrid)

- Hero: brand solid, atau dua-nada brand → brandDeep (maks. 1 per layar).
- Statcard: container semantik + onContainer; ikon di kapsul berwarna fg.
- Kartu konten: `surface` netral + garis 1px.
- Aksi utama: FilledButton brand solid. Filter terpilih: primaryContainer.
- Status: container semantik + ikon/teks (tidak hanya warna).
- Dilarang: gradient di setiap kartu, glow, shadow tebal, radius > 20.

## 7. Hasil uji kontras (73 pasangan, 0 gagal)

| Pasangan | fg | bg | rasio | minimum |
|---|---|---|---|---|
| Admin hero: putih di brand | `#FFFFFF` | `#465FFF` | 4.84 | 4.5 |
| Admin hero gelap: teks gelap di brand dark | `#0B1120` | `#98A6FF` | 8.28 | 4.5 |
| Admin primary teks di surface (L) | `#465FFF` | `#FFFFFF` | 4.84 | 4.5 |
| Admin primary di surface (D) | `#98A6FF` | `#1B2339` | 6.86 | 4.5 |
| Admin onContainer (L) | `#1B2470` | `#E3E8FF` | 11.25 | 4.5 |
| Admin onContainer (D) | `#DDE3FF` | `#232C6B` | 10.04 | 4.5 |
| Admin teks di background (D) | `#E6EAF2` | `#12182B` | 14.62 | 4.5 |
| Teknisi hero: putih di brand | `#FFFFFF` | `#0369A1` | 5.93 | 4.5 |
| Teknisi hero gelap: teks gelap di brand dark | `#0B1120` | `#4FC3F7` | 9.4 | 4.5 |
| Teknisi primary teks di surface (L) | `#0369A1` | `#FFFFFF` | 5.93 | 4.5 |
| Teknisi primary di surface (D) | `#4FC3F7` | `#172538` | 7.72 | 4.5 |
| Teknisi onContainer (L) | `#0C4A6E` | `#E0F2FE` | 8.24 | 4.5 |
| Teknisi onContainer (D) | `#BAE6FD` | `#0C3A58` | 8.98 | 4.5 |
| Teknisi teks di background (D) | `#E6EAF2` | `#0E1A2B` | 14.5 | 4.5 |
| Kolektor hero: putih di brand | `#FFFFFF` | `#B45309` | 5.02 | 4.5 |
| Kolektor hero gelap: teks gelap di brand dark | `#0B1120` | `#FBBF24` | 11.28 | 4.5 |
| Kolektor primary teks di surface (L) | `#B45309` | `#FFFFFF` | 5.02 | 4.5 |
| Kolektor primary di surface (D) | `#FBBF24` | `#21252C` | 9.21 | 4.5 |
| Kolektor onContainer (L) | `#78350F` | `#FEF3C7` | 8.15 | 4.5 |
| Kolektor onContainer (D) | `#FDE68A` | `#4A2A0A` | 10.37 | 4.5 |
| Kolektor teks di background (D) | `#E6EAF2` | `#171A20` | 14.45 | 4.5 |
| Agen hero: putih di brand | `#FFFFFF` | `#047857` | 5.48 | 4.5 |
| Agen hero gelap: teks gelap di brand dark | `#0B1120` | `#34D399` | 9.79 | 4.5 |
| Agen primary teks di surface (L) | `#047857` | `#FFFFFF` | 5.48 | 4.5 |
| Agen primary di surface (D) | `#34D399` | `#152633` | 8.05 | 4.5 |
| Agen onContainer (L) | `#064E3B` | `#D1FAE5` | 8.57 | 4.5 |
| Agen onContainer (D) | `#A7F3D0` | `#0B3D2E` | 9.51 | 4.5 |
| Agen teks di background (D) | `#E6EAF2` | `#0D1B26` | 14.49 | 4.5 |
| Pelanggan hero: putih di brand | `#FFFFFF` | `#465FFF` | 4.84 | 4.5 |
| Pelanggan hero gelap: teks gelap di brand dark | `#0B1120` | `#98A6FF` | 8.28 | 4.5 |
| Pelanggan primary teks di surface (L) | `#465FFF` | `#FFFFFF` | 4.84 | 4.5 |
| Pelanggan primary di surface (D) | `#98A6FF` | `#1B2339` | 6.86 | 4.5 |
| Pelanggan onContainer (L) | `#1B2470` | `#E3E8FF` | 11.25 | 4.5 |
| Pelanggan onContainer (D) | `#DDE3FF` | `#232C6B` | 10.04 | 4.5 |
| Pelanggan teks di background (D) | `#E6EAF2` | `#12182B` | 14.62 | 4.5 |
| success fg di surface (L) | `#047857` | `#FFFFFF` | 5.48 | 4.5 |
| success onContainer (L) | `#064E3B` | `#D1FAE5` | 8.57 | 4.5 |
| success fg di container (L) | `#047857` | `#D1FAE5` | 4.84 | 4.5 |
| success fg di surface (D) | `#34D399` | `#131B2C` | 8.95 | 4.5 |
| success onContainer (D) | `#A7F3D0` | `#0B3D2E` | 9.51 | 4.5 |
| success fg di container (D) | `#34D399` | `#0B3D2E` | 6.35 | 4.5 |
| warning fg di surface (L) | `#B45309` | `#FFFFFF` | 5.02 | 4.5 |
| warning onContainer (L) | `#78350F` | `#FEF3C7` | 8.15 | 4.5 |
| warning fg di container (L) | `#B45309` | `#FEF3C7` | 4.51 | 4.5 |
| warning fg di surface (D) | `#FBBF24` | `#131B2C` | 10.3 | 4.5 |
| warning onContainer (D) | `#FDE68A` | `#4A2A0A` | 10.37 | 4.5 |
| warning fg di container (D) | `#FBBF24` | `#4A2A0A` | 7.73 | 4.5 |
| danger fg di surface (L) | `#B91C1C` | `#FFFFFF` | 6.47 | 4.5 |
| danger onContainer (L) | `#7F1D1D` | `#FEE2E2` | 8.2 | 4.5 |
| danger fg di container (L) | `#B91C1C` | `#FEE2E2` | 5.3 | 4.5 |
| danger fg di surface (D) | `#F87171` | `#131B2C` | 6.22 | 4.5 |
| danger onContainer (D) | `#FECACA` | `#4C1414` | 10.24 | 4.5 |
| danger fg di container (D) | `#F87171` | `#4C1414` | 5.36 | 4.5 |
| info fg di surface (L) | `#1D4ED8` | `#FFFFFF` | 6.7 | 4.5 |
| info onContainer (L) | `#1E3A8A` | `#DBEAFE` | 8.49 | 4.5 |
| info fg di container (L) | `#1D4ED8` | `#DBEAFE` | 5.49 | 4.5 |
| info fg di surface (D) | `#60A5FA` | `#131B2C` | 6.77 | 4.5 |
| info onContainer (D) | `#BFDBFE` | `#16264F` | 10.38 | 4.5 |
| info fg di container (D) | `#60A5FA` | `#16264F` | 5.8 | 4.5 |
| neutral fg di surface (L) | `#475569` | `#FFFFFF` | 7.58 | 4.5 |
| neutral onContainer (L) | `#1E293B` | `#E2E8F0` | 11.87 | 4.5 |
| neutral fg di container (L) | `#475569` | `#E2E8F0` | 6.15 | 4.5 |
| neutral fg di surface (D) | `#94A3B8` | `#131B2C` | 6.71 | 4.5 |
| neutral onContainer (D) | `#CBD5E1` | `#1E293B` | 9.85 | 4.5 |
| neutral fg di container (D) | `#94A3B8` | `#1E293B` | 5.71 | 4.5 |
| teks utama di background (L) | `#0F172A` | `#F1F4F9` | 16.19 | 4.5 |
| teks redup di surface (L) | `#4B5768` | `#FFFFFF` | 7.34 | 4.5 |
| teks redup di surfaceContainer (L) | `#4B5768` | `#EEF2F7` | 6.53 | 4.5 |
| teks utama di background (D) | `#E6EAF2` | `#0B1120` | 15.62 | 4.5 |
| teks redup di surface (D) | `#A3AEC2` | `#131B2C` | 7.69 | 4.5 |
| teks redup di surfaceContainer (D) | `#A3AEC2` | `#18223A` | 7.07 | 4.5 |
