# Spesifikasi Desain Premium — Native APK Salfanet Radius

> PHASE 1 — spesifikasi, belum ada kode diubah. Dasar: `NATIVE_APK_UX_AUDIT.md`. Mockup acuan: gambar "Rancangan Redesain Native APK" dari pengguna. Sumber praktik: skill Flutter (`flutter/agent-plugins`, `thienqo/flutter-skills`), docs.flutter.dev (Material, Adaptive, Accessibility).

## 1. Prinsip desain
1. **Perluas sistem yang ada, jangan membuat yang baru.** Token `AppTheme`, `Tone`, `Gap`, `StatusColors`, `FeatureColors`, dan `ThemeController` tetap menjadi fondasi.
2. **Premium = presisi, bukan dekorasi.** Hierarki lewat ukuran, bobot, spasi; satu aksi utama per layar; kartu hanya untuk grup yang memang berdiri sendiri.
3. **Role = aksen identitas**, bukan cat seluruh layar. Latar netral, aksen role pada elemen aktif, hero, dan tombol utama.
4. **Semua state dirancang**: memuat (skeleton bila struktur stabil), kosong, error, offline, sukses, disabled.
5. **Fitur tidak boleh hilang.** Pemindahan fitur hanya setelah peta navigasi disetujui (lihat §10).

## 2. Token warna

Warna role (`RoleBrand`) — baru, ditambahkan sebagai `ThemeExtension`, tidak menggantikan `ColorScheme`:

| Role | Seed target | Varian tombol berisi (kontras ≥4,5 dengan teks) | Teks pada tombol | Catatan |
|---|---|---|---|---|
| Admin | `#465FFF` | `#3C4FE0` (6,2 dengan putih) | putih | seed asli 4,84 — lolos, varian dipakai agar kuat di mode gelap |
| Agent | `#10B981` | `#047857` (5,48) untuk tombol/teks; seed dipakai untuk ikon & grafik | putih | seed + putih hanya 2,54 → dilarang untuk teks |
| Collector | `#F59E0B` | seed `#F59E0B` untuk latar tombol dengan **teks `#1F1300`** (≥8) ; `#B45309` untuk teks/ikon di atas latar terang | gelap | seed + putih hanya 2,15 → dilarang |
| Customer | `#8B5CF6` bila tanpa logo | `#7C3AED` (5,70) | putih | **diturunkan dari logo operator bila tersedia** (fitur white-label dipertahankan); violet hanya fallback |

Warna semantik tetap dari `StatusColors` (success, warning, danger, info) dengan pasangan terang/gelap; status tidak boleh hanya warna (wajib ikon/teks).

Permukaan (Light / Dark) mengikuti `ColorScheme` yang sudah dibangun `AppTheme.schemeFor`: `background`, `surface`, `surfaceContainerLow/High`, `outlineVariant`, `onSurface`, `onSurfaceVariant`. Mode gelap memakai permukaan bertingkat (bukan hitam murni) dan aksen role diterang­kan satu langkah tonal.

## 3. Tipografi
Plus Jakarta Sans (sudah dibundel). Skala (sp, line-height, bobot) — disetel lewat `TextTheme`, bukan literal `fontSize` di widget:

| Peran | Ukuran / tinggi baris | Bobot | Penggunaan |
|---|---|---|---|
| Display | 36 / 1,1 | 800 | angka hero (sisa hari, saldo) |
| Headline | 24 / 1,25 | 700 | judul layar besar, nominal tagihan |
| Title | 18 / 1,3 | 700 | judul kartu, app bar |
| Body | 14 / 1,45 | 500 | isi |
| Label | 12,5 / 1,3 | 600 | tombol kecil, chip, tab |
| Caption | 11,5 / 1,3 | 500 | keterangan, timestamp |

Aturan: ukuran proporsional (tidak berlebihan), mendukung `TextScaler` penuh (batas atas agen tetap 1,3 dan tidak diperketat), tanpa tinggi tetap pada wadah teks.

## 4. Spasi, radius, elevasi
- Spasi kelipatan 4 dp (token `Gap`: xs 4, sm 8, md 12, lg 16, xl 24, page 16); margin halaman 16.
- Radius: kartu 16 (`AppRadius.card` = 16, rentang target 16–20), hero 24 (`AppRadius.hero`), kontrol/tombol 12 (`AppRadius.control`, rentang target 12–16), chip/badge pil (`AppRadius.pill`). Satu keluarga, bukan radius besar seragam.
- Elevasi ringan: permukaan dibedakan lewat tonal container + `outlineVariant` 1 dp; bayangan hanya pada sheet/dialog dan hero (≤ blur 12, alpha ≤0,08). Tanpa gradien dekoratif; gradien hanya satu tempat (hero Admin bila disetujui).

## 5. Ikon
Material Symbols *rounded* yang sudah dipakai; ukuran 20/24; ikon ambigu wajib berlabel/tooltip.

## 6. Komponen (reuse vs baru)

| Komponen | Status sekarang | Rencana |
|---|---|---|
| Primary/Secondary/Outlined/Text/Icon Button | tema global (`FilledButton`, dll.) | atur ulang di tema; tinggi 48; varian on-color per role |
| Card, Section Header, List Tile | `Card`, `EntityTile`, `SectionLabel` per app | satukan ke satu implementasi gaya; `EntityTile` dipertahankan |
| Statistic Card | `_MetricCard`, `StatBlock`, `_HeroStat` (privat per app) | komponen bersama `StatTile` dengan tren opsional |
| Status Badge | chip kustom di tiap app | komponen bersama `StatusBadge(tone, icon, text)` |
| Search Field, Filter Chips | `SearchBar`/`FilterGrid` (agent) | standarkan |
| Text Input, Dropdown, Date Picker | `InputDecorationTheme` + `FormScreen` | pertahankan, rapikan tema |
| Bottom Sheet, Confirmation Dialog | `confirmAction`, sheet manual | satu `AppSheet` (handle, judul, aksi) dan `confirmAction` yang sama |
| Loading / Empty / Error / Success | `LoadingView`, `ErrorView`, `ResultScreen` | tambah `Skeleton` + empty state berisi aksi |
| App Bar, Bottom Navigation | `AppBar`, `NavigationBar` | satu gaya; tambah `NavigationRail` untuk lebar ≥ 840 |
| Snackbar/Toast | `showToast` | pertahankan, samakan gaya |

Komponen ditempatkan di **paket bersama** `mobile/shared_ui` (path dependency) agar keempat app tidak lagi menyalin file — lihat rencana implementasi untuk risiko.

## 7. Light / Dark / System
- Tiga mode lewat `ThemeController` (sudah ada di Admin/Agent/Collector); **tambahkan ke Customer** (`ThemeController` + penyimpanan `AppStorage`) tanpa mengganggu `BrandThemeProvider`.
- Preferensi tersimpan; perubahan lewat `ChangeNotifier` tanpa restart.
- Larangan warna keras di widget; gunakan `ColorScheme`/`Tone`/`StatusColors`.
- Semua layar diuji pada kedua mode (matriks QA).

## 8. Responsif
- Titik putus berbasis lebar jendela (bukan perangkat): kompak < 600, sedang 600–839, luas ≥ 840.
- Kompak: `NavigationBar`. Sedang/luas: `NavigationRail`, konten dibatasi lebar 720–960, daftar+detail dua panel di daftar utama (Pelanggan, Tagihan, Tiket).
- Tidak ada `RenderFlex overflow`: wadah teks tanpa tinggi tetap, `Wrap`/`Flexible` untuk baris statistik; uji teks 1,5× dan 2×.

## 9. Aksesibilitas
Target sentuh ≥ 48 dp; kontras teks ≥ 4,5 (besar/ikon ≥ 3); status bukan hanya warna; `Semantics` untuk kartu kustom; tooltip semua `IconButton`; `MediaQuery.disableAnimationsOf` menurunkan/menghapus gerak; urutan fokus = urutan visual; uji TalkBack.

## 10. Navigasi per role (usulan — butuh persetujuan)

Prinsip: maksimal 5 tab, tidak ada fitur yang dihapus, permission & route lama tetap, tidak membuat fitur baru yang tidak ada di backend.

### Admin (`mobile/admin_app`)
`Beranda · Pelanggan · Jaringan · Tiket · Lainnya`
- Jaringan: tab baru berisi pintasan ke **fitur yang sudah ada** — Status OLT, Alert OLT, Peta Jaringan, Sesi Online, Router/NAS, GenieACS, Topologi/Fiber. Tampil bila user punya salah satu permission terkait.
- Tiket: `TicketListScreen` (sudah ada).
- **Tagihan** pindah dari tab ke pintasan dashboard + kelompok "Keuangan" di Lainnya (tetap dapat dijangkau, route lama utuh). *Alternatif:* pertahankan Tagihan dan gabungkan Jaringan+Tiket — keputusan pengguna.
- Lainnya tetap terkelompok (Operasional, Keuangan, Jaringan, Hotspot/Agen, Pesan, Tim, Pengaturan) dengan pencarian menu.
- Dashboard: urutan prioritas — pendapatan/hero, pelanggan aktif/tidak aktif, tagihan belum bayar, registrasi baru, tiket terbuka, status layanan, aktivitas terbaru; statistik lain di bawah "Selengkapnya".

### Agent (`mobile/agent_app`)
`Beranda · Voucher · Transaksi · Saldo · Akun`
- Transaksi = riwayat penjualan voucher/sesi yang **sudah ada** (digabung dari `VouchersScreen` riwayat + `SessionsScreen`; tidak ada endpoint baru).
- Saldo = `DepositScreen` + saldo (sudah ada; tanpa top-up baru).
- Tiket dan Notifikasi pindah ke Akun (tetap dijangkau) dan lonceng di app bar.

### Collector (`mobile/collector_app`)
`Beranda · Tagihan · Pelanggan · Setoran · Akun`
- **Rute tidak dibuat** (tidak ada fiturnya). Pelanggan menampung filter Isolir (layar `IsolirScreen` tetap, jadi segmen/tab di Pelanggan).
- Setoran = `SettlementsScreen`; Koleksi/Bukti/Cabut ONT di Akun.

### Customer (`mobile/customer_app`)
`Beranda · Tagihan · Paket · Bantuan · Akun`
- Paket = hub layanan: Perpanjang, Upgrade, Top Up, Suspend (layar sudah ada) + WiFi.
- Bantuan = Tiket + Panduan + Speed Test.
- Akun = Profil, Ajak Teman, tema, Pembaruan Aplikasi, Keluar.
- WiFi tetap muncul di beranda (kartu ringkas) dan di Paket.

## 11. Animasi
Subtle dan ringan: transisi halaman (`PageTransitionsTheme` shared-axis ringan), `AnimatedSwitcher` pada konten tab, ripple/scale 0,98 pada kartu yang bisa diketuk, skeleton pada daftar, expand/collapse `AnimatedSize`. Durasi umpan balik 100–200 ms, transisi layar 250–300 ms; semua gerak non-esensial menghormati reduced motion. Tidak ada animasi pada properti layout di subtree besar.

## 12. Contoh struktur beranda
- **Admin:** App bar (logo, nama, lonceng, avatar) → hero pendapatan (bulan/hari) → baris `StatTile` (pelanggan aktif · tidak aktif · tagihan belum bayar) → aksi cepat (Pelanggan, Tagihan, Pembayaran, Jaringan) → ringkasan hari ini → aktivitas terbaru.
- **Agent:** sapaan → kartu saldo + tombol Deposit → aksi cepat (Buat Voucher, Riwayat, Deposit, Cetak) → statistik penjualan (7 hari) → promo → aktivitas.
- **Collector:** sapaan → filter periode → target/tertagih/belum + progres → daftar pelanggan prioritas → ringkasan setoran.
- **Customer:** (sudah ada di master) hero sisa hari + Perpanjang/Isi Saldo → tagihan belum lunas → Menu cepat → WiFi → promo → detail akun.
