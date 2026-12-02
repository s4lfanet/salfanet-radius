# Azure Ocean — Design System Web Salfanet RADIUS

Satu sumber kebenaran: variabel CSS di `frontend/src/app/globals.css` (blok `:root:not(.dark)` untuk terang, `.dark` untuk gelap) yang dipetakan ke utilitas Tailwind lewat `@theme inline`. Komponen tidak menulis hex sendiri; pakai class token (`bg-card`, `text-muted-foreground`, `border-border`, `bg-primary`) atau utilitas `ao-*` di bawah.

## Warna

### Brand dan semantik (sama di kedua mode)

| Token | Hex | Pemakaian |
|---|---|---|
| Primary | `#465FFF` | aksi utama, menu aktif, fokus |
| Primary hover | `#3641F5` | hover tombol utama |
| Primary light | `#818CF8` | aksen di mode gelap |
| Secondary | `#0EA5E9` | info, gradasi ocean |
| Indigo | `#6366F1` | ujung gradasi primer |
| Success | `#10B981` | aktif, lunas, online |
| Warning | `#F59E0B` | isolir, menunggu, jatuh tempo |
| Danger | `#EF4444` | belum bayar, offline, hapus |
| Purple | `#8B5CF6` | pendapatan |

### Permukaan

| Peran | Terang | Gelap |
|---|---|---|
| Background (`--background`) | `#F1F4FC` | `#0B1220` |
| Surface (`--card`) | `#FFFFFF` | `#141E30` |
| Surface sekunder / elevated (`--muted`, `--secondary`) | `#F8FAFC` | `#1B2940` |
| Border (`--border`) | `#E2E8F0` | `#29364D` |
| Teks utama (`--foreground`) | `#0F172A` | `#F8FAFC` |
| Teks sekunder | `#475569` | `#CBD5E1` |
| Teks redup (`--muted-foreground`) | `#64748B` | `#94A3B8` |

Mode gelap memakai navy, bukan hitam. Struktur layout identik di kedua mode.

### Gradasi

- Primer: `linear-gradient(135deg, #465FFF 0%, #6366F1 100%)` → `ao-gradient-primary`
- Ocean: `linear-gradient(135deg, #2563EB 0%, #0EA5E9 100%)` → `ao-gradient-ocean`
- Latar halaman: putih → biru muda → lavender yang sangat tipis (terang), navy → indigo tipis (gelap) → `ao-page-bg`

Gradasi hanya untuk: menu aktif, tombol utama, banner sambutan, kartu sorotan, tab terpilih, isian area grafik, wadah ikon. Kartu biasa tetap polos.

### Warna semantik kartu statistik (`StatCard tone`)

`blue` pelanggan · `emerald` aktif/lunas · `red` belum bayar · `violet` pendapatan · `amber` tiket/menunggu · `sky` sesi/jaringan. Terang: latar pastel tipis; gelap: navy bertint.

## Tipografi

Plus Jakarta Sans (`--font-jakarta`) untuk seluruh UI; Geist Mono untuk kode/log.

| Peran | Ukuran | Berat |
|---|---|---|
| Judul halaman | 24–30px (`clamp`) | 700 |
| Judul seksi | 18–20px | 600 |
| Judul kartu | 14–16px | 600 |
| Body | 13–14px | 400/500 |
| Caption | 11–12px | 500 |
| Nilai KPI | 24–32px | 700, `tabular-nums` |

Angka uang, statistik, dan tabel memakai `tabular-nums`. Label tidak ditulis huruf kapital semua kecuali singkatan.

## Ruang dan bentuk

- Skala jarak: 4, 8, 12, 16, 20, 24, 32, 40px.
- Radius: kartu 16–20px (`rounded-2xl`), tombol 10–12px (`rounded-xl`), input 10px, modal 20px, badge pill.
- Padding kartu 16–24px.
- Bayangan rendah: `--shadow-ao-sm`, `--shadow-ao-md` (biru sangat tipis di terang, hitam tipis di gelap).

## Gerak

150–250ms, `ease-out`. Hover hanya mengubah warna/border/bayangan, bukan posisi besar. `prefers-reduced-motion: reduce` mematikan animasi dan transisi. `animate-pulse` hanya untuk skeleton, tidak untuk badge.

## Komponen bersama

| Komponen | Lokasi |
|---|---|
| Button, Card, Badge, Input, Textarea, Select, Tabs, Table, Dialog, AlertDialog, Switch, Checkbox, Toast | `components/ui/*` |
| CyberCard, CyberButton, CyberBadge, CyberInput, CyberTable, SimpleModal, CyberToast (nama lama dipertahankan agar halaman tidak perlu diubah) | `components/cyberpunk/*`, kini memakai token Azure Ocean |
| PageHeader, StatCard, SectionCard, EmptyState, ErrorState, Skeleton, QuickActionCard, StatusDot | `components/ao/*` |
| ChartCard, grafik Recharts | `components/charts/*` dengan palet brand dan grid ikut tema |

## Tema

Mode `light`, `dark`, `system` disimpan di `localStorage.theme`. Skrip di `<head>` menerapkan kelas `dark` sebelum render pertama, jadi tidak ada kilatan tema salah. `useTheme()` mengembalikan `{ mode, isDark, setMode, toggleTheme }` dan mengikuti perubahan tema OS saat mode `system`.

## Aturan untuk halaman baru

1. Pakai token/class di atas; jangan menulis hex.
2. Bungkus konten dengan `PageHeader` + kartu `SectionCard`/`Card`.
3. Tabel: `ui/table` atau `CyberTable`; uang rata kanan dengan `tabular-nums`.
4. Filter status di mobile harus *wrap*, bukan scroll horizontal.
5. Target sentuh minimal 44px di mobile.
