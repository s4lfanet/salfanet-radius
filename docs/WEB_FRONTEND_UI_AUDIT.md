# Audit UI Web Frontend — Salfanet RADIUS

Branch: `feature/web-azure-ocean-redesign` (dari `master` setelah #79–#82).
Cakupan: hanya `frontend/` (Next.js). Bukan APK Flutter, bukan Salfanet NMS.
Angka di bawah dihitung dari source code dengan `grep`, jadi sifatnya indikatif.

## 1. Arsitektur

| Aspek | Temuan |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, React Compiler |
| Styling | Tailwind CSS 4 (`@theme` di `src/app/globals.css`), token shadcn (`--background`, `--card`, `--primary`, …) |
| Komponen dasar | `src/components/ui/*` (shadcn + Radix) dan `src/components/cyberpunk/*` (CyberCard, CyberButton, CyberBadge, CyberInput, CyberTable, CyberToast, SimpleModal) |
| State/data | TanStack Query (`useApiQuery`), Zustand (`useAppStore`), `apiAdmin` fetch wrapper |
| Auth | NextAuth (admin) + sesi terpisah per portal (agen, kolektor, teknisi, pelanggan) |
| Grafik | Recharts 3, di-*lazy load* lewat `components/charts/index.tsx` |
| Peta | Leaflet + react-leaflet |
| i18n | `useTranslation` (kamus sendiri) |
| Tema | `hooks/useTheme.ts` (hanya terang/gelap, kunci `localStorage.theme`) + skrip anti-kedip di `app/layout.tsx` |
| Font | Geist, Geist Mono, Outfit via `next/font/google` |

## 2. Halaman dan role

185 file `page.tsx` (lihat `WEB_FRONTEND_PAGE_INVENTORY.md`):

| Role | Halaman | Layout |
|---|---:|---|
| Admin (dan role admin kustom lewat permission) | 123 | `app/admin/AdminClientLayout.tsx` (1309 baris) |
| Agen | 5 | `app/agent/AgentLayoutClient.tsx` |
| Kolektor | 10 | `app/collector/CollectorPortalLayout.tsx` |
| Pelanggan | 17 | `app/customer/CustomerClientLayout.tsx` |
| Teknisi | 13 | `app/technician/TechnicianPortalLayout.tsx` |
| Publik/Auth (login, daftar, e-voucher, bayar, isolir, offline) | 17 | `app/layout.tsx` saja |

Tidak ditemukan role "superadmin" atau multi-tenant di frontend: satu instalasi = satu perusahaan (`company`). Akses admin diatur permission granular (`dashboard.view`, `customers.view`, `settings.view`, …) yang dimuat dari `/api/admin/users/{id}/permissions`. Karena itu identitas "tenant" di sidebar = nama perusahaan dari `/api/company/info`.

## 3. Temuan utama

1. **Dua sistem komponen paralel.** `ui/*` (shadcn) dan `cyberpunk/*` dipakai bersamaan; 81 file mengimpor `cyberpunk`, 23 memakai `SimpleModal`, 8 memakai `ui/dialog`. Fungsi sama, tampilan beda.
2. **Lapisan override CSS besar.** `globals.css` 2.627 baris dengan 392 `!important`. Banyak aturan berbentuk `[class*="bg-[#0a0520"]` untuk menutup warna neon lama per role. Rapuh: mengganti satu class di halaman bisa lolos dari override.
3. **Warna hardcoded.** ±651 hex di file `.tsx`, 74 class arbitrer `bg-[#…]`, ±580 `bg-gray-*` dan ±1.040 `text-gray-*`. Terbanyak: `admin/olt/[id]` (95), `isolated` (83), `admin/pppoe/users` (57), `admin/invoices` (54), `customer/history` (42).
4. **Gaya "cyberpunk" sisa.** 324 label `uppercase tracking-…`, 126 `animate-pulse` (termasuk badge yang berkedip terus), garis neon, *scan line* dan *glow orb* di layout admin.
5. **Tema dua mode saja.** Tidak ada mode Sistem. `useTheme` default ke gelap saat SSR lalu mengoreksi di `useLayoutEffect`; skrip awal sudah mencegah kedip, tapi hook dan skrip menyimpan logika terpisah.
6. **Sidebar admin** padat (teks 12px, ikon 16px, label kategori 9px), tidak bisa diciutkan di desktop, tanpa pencarian menu. Header tanpa breadcrumb/pencarian.
7. **Dashboard admin**: 12 kartu statistik dengan bobot sama (tidak ada hierarki), tidak ada grafik tren pendapatan meski API `/api/dashboard/analytics` sudah mengirim `financial.incomeExpense` 6 bulan.
8. **Tabel**: 72 file memakai `<table>` mentah dengan padding/heading berbeda-beda; hanya 7 memakai `ui/table`.
9. **State**: skeleton hanya di 2 file; empty state ditulis ulang per halaman (8 file memakai pola bersama).
10. **Aksesibilitas**: 41 halaman punya `aria-label`. Banyak tombol ikon tanpa label; teks 9–10px di sidebar/badge di bawah batas nyaman.
11. **Grafik**: palet Recharts hardcoded (`#0d9488` teal sebagai primer) tidak sejalan dengan brand `#465FFF`; grid memakai abu tetap, tidak ikut tema.
12. **Responsif**: layout sudah punya drawer mobile; risiko utama ada di tabel lebar dan filter status yang memaksa scroll horizontal.

## 4. Kekuatan yang dipertahankan

- Token shadcn sudah dipakai luas (`bg-card` ±1.064, `border-border` ±1.923), jadi perubahan token langsung menjangkau mayoritas halaman.
- Permission per menu dan per badge sudah benar dan tidak disentuh.
- Polling, React Query, dan lazy load grafik sudah efisien.

## 5. Prioritas (dipakai di rencana implementasi)

1. Token Azure Ocean + mode Sistem (dampak terbesar, risiko kecil).
2. Komponen bersama (`ui/*`, `cyberpunk/*`) dibuat memakai token yang sama, jadi 81+ halaman ikut berubah tanpa disentuh satu per satu.
3. Layout admin (sidebar/header) dan dashboard admin sesuai referensi.
4. Layout portal role lain dan halaman publik/auth.
5. Halaman dengan hex terbanyak dibersihkan bertahap.
