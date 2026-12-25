# Aturan UI untuk pengembangan berikutnya

## Frontend web (`frontend/`)

Tampilan web memakai design system **Azure Ocean**. Baca `docs/AZURE_OCEAN_DESIGN_SYSTEM.md` sebelum mengubah UI.

- Warna hanya dari token tema (`bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`, `bg-primary`) atau utilitas `ao-*` di `frontend/src/app/globals.css`. Jangan menulis hex atau pasangan `text-gray-…/dark:text-gray-…` baru.
- Komponen bersama: `components/ao` (PageHeader, SectionCard, StatCard, MiniStat, QuickActionCard, StatusPill, ActionButton, SearchField, EmptyState, ErrorState, Skeleton, ThemeSwitcher, GlobalSearch), `components/ui`, dan `components/cyberpunk` (nama lama, gaya baru).
- Halaman daftar: `PageHeader` (aksi utama paling kanan dengan `ActionButton variant="primary"`), baris `StatCard`, lalu satu kartu daftar berisi cari + filter + bar seleksi + tabel + paginasi. Contoh: `admin/pppoe/users`, `admin/invoices`.
- Kartu: `ao-card`. Tombol utama: `ao-gradient-primary text-white`. Tabel: `ui/table` atau `<table className="ao-table">`. Dialog: `ui/dialog` atau `SimpleModal`.
- Tema Terang/Gelap/Sistem lewat `hooks/useTheme`; jangan membuat toggle tema sendiri.
- Teks minimal 12px (skala huruf: `frontend/DESIGN.md`), angka uang dan statistik `tabular-nums`, filter status di HP harus turun baris (bukan scroll horizontal), target sentuh minimal 44px di HP.
- Angka di UI hanya dari API; jangan menampilkan tren atau persentase yang tidak dihitung dari data.
- Verifikasi: `pnpm --filter @salfanet/frontend typecheck` dan build; workflow `Check Web Frontend` berjalan di setiap PR.

`frontend/DESIGN-SYSTEM-GUIDE.md` adalah catatan migrasi dari tema cyberpunk lama dan tidak lagi menjadi acuan warna.

## APK Flutter (`mobile/`)

Lihat dokumen `docs/NATIVE_APK_*`. Rilis APK dibangun oleh workflow `Build Native APKs`; naikkan `version` di `pubspec.yaml` setiap rilis agar updater mendeteksi pembaruan.
