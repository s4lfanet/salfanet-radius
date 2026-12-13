# 04 — Sistem warna

## Peran warna

Hijau sukses/aktif/lunas, merah gagal/offline/bahaya, amber peringatan/tertunda, biru informasi, netral pendukung. Palet role tetap: Admin #465FFF, Teknisi #0369A1, Kolektor #B45309, Agen #047857, Pelanggan #465FFF (warna isi). Untuk teks dan ikon di mode terang dipakai nada `textLight`: Admin/Pelanggan #3C51D9, Teknisi #0369A1, Kolektor #994708, Agen #047253. Mode gelap punya tangga surface per role (`darkLow` sampai `darkHighest`, `darkBorder`) yang satu rona dengan surface role itu.

## Kontras terukur (WCAG, dihitung dari nilai token)

| Mode | Tone | fg / container | onContainer / container |
|---|---|---|---|
| Terang | success | 4,84 | 8,57 |
| Terang | warning | 4,51 | 8,15 |
| Terang | danger | 5,30 | 8,20 |
| Terang | info | 5,49 | 8,49 |
| Terang | neutral | 6,15 | 11,87 |
| Gelap | success | 6,35 | 9,51 |
| Gelap | warning | 7,73 | 10,37 |
| Gelap | danger | 5,36 | 10,24 |
| Gelap | info | 5,80 | 10,38 |
| Gelap | neutral | 5,71 | 9,85 |

Semua ikon (`fg` di atas `container`) ≥ 3:1 dan semua teks (`onContainer`) ≥ 4,5:1.

## Perubahan tahap 1

- `ColoredStatCard`: gradien diganti latar tinted rata (`container`) dengan border tipis. Kartu statistik tidak lagi bersaing dengan `HeroCard`.
- `QuickActionTile`: kapsul gradien + bayangan berwarna diganti kapsul tinted dengan ikon berwarna `fg`. Tidak ada bayangan.
- `HeroCard` dan `PremiumBackdrop` tetap bergradien: satu titik penekanan per layar.
