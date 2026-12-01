# Audit UX/UI Native APK Salfanet Radius

> PHASE 0 — berdasarkan pembacaan kode di commit `68b7965` (master). Tidak ada kode yang diubah. Pasangan dokumen: `NATIVE_APK_SCREEN_INVENTORY.md`.

## 1. Kondisi saat ini (fakta terukur)

| Aspek | Admin | Agent | Collector | Customer |
|---|---|---|---|---|
| Versi | 1.0.54 | 1.4.4 | 1.4.9 | 1.2.0 |
| Warna utama | `#2563EB` (`core/theme/app_theme.dart:16`) | `#0E6B73` teal + aksen `#F2B01E` (`:14-16`) | `#2563EB` (identik admin) | diturunkan dari logo operator (`core/theme/brand_theme_provider.dart`) |
| Font | PlusJakartaSans (bundled) | sama | sama | sama |
| Material 3 | ya | ya | ya | ya |
| Tema Terang/Gelap/Sistem + tersimpan | ya (`core/theme/theme_controller.dart`, `AppStorage`) | ya | ya | **tidak ada pilihan pengguna** — hanya mengikuti sistem (`main.dart:68-69`, tak ada `themeMode`) |
| Bottom nav | 4 tab, difilter permission | 5 tab | 5 tab | 5 tab |
| Widget bersama | `core/widgets/*` (5 file) | 7 file | 5 file | 1 file (`state_views.dart`) |
| Test | 9 file test | tidak ada | tidak ada | 2 file test |

## 2. Temuan utama

### A. Identitas warna role tidak sesuai target dan ada kegagalan kontras
- `admin_app` dan `collector_app` memakai **file tema yang identik** (selisih 0 baris pada `app_theme.dart`) sehingga kolektor tidak punya identitas sendiri.
- Warna target pada master prompt bila dipakai langsung sebagai latar tombol berisi teks putih:

| Role | Hex | Kontras dengan putih | Kontras dengan `#111827` | Kesimpulan |
|---|---|---|---|---|
| Admin | `#465FFF` | 4,84 | 3,67 | lolos untuk teks putih (AA 4,5) |
| Agent | `#10B981` | **2,54** | 6,99 | **gagal** dengan teks putih; pakai teks gelap atau emerald lebih tua (`#047857` = 5,48) |
| Collector | `#F59E0B` | **2,15** | 8,26 | **gagal** dengan teks putih; wajib teks gelap pada tombol, atau amber tua (`#B45309` = 5,02) untuk teks/ikon |
| Customer | `#8B5CF6` | 4,23 | 4,19 | **sedikit di bawah** AA untuk teks kecil; pakai `#7C3AED` (5,70) untuk tombol berisi |

  Implikasi: warna role dipakai sebagai **aksen identitas** dengan varian "on-color" yang dihitung (bukan semua teks putih). Ini sejalan dengan prinsip master prompt bahwa warna role bukan berarti seluruh app didominasi warna tersebut.
- **Konflik arsitektur (perlu keputusan):** Customer sengaja memakai warna dari logo operator karena Salfanet Radius dipasang berbagai ISP (komentar di `brand_theme_provider.dart`). Menetapkan violet tetap akan menghapus fitur white-label tersebut.

### B. Tema
- Customer tidak punya pemilih tema; Admin/Agent/Collector punya (lewat Profil & Tampilan). Syarat master prompt "Light/Dark/System tersimpan" belum terpenuhi di Customer.
- Hardcoded color nyaris nol di Admin/Agent/Collector (hanya 1 di Agent, serta 1 buatan saya di `messaging_resources.dart:560` — `Colors.green.shade700`, harus diganti token). Customer memakai token `StatusColors`/`FeatureColors` (hasil grep "Colors.success/invoice" adalah token, bukan warna keras).
- Tidak ada `PageTransitionsTheme` kustom; transisi mengikuti default Android.

### C. Duplikasi dan konsistensi kode UI
- `core/widgets/{dialogs,entity_tile,state_views}.dart` **identik** antara admin dan collector; `detail.dart` dan `result_screen.dart` hanya berbeda 6–10 baris. Agent memiliki salinan sendiri plus `filter_grid.dart` dan `underline_tabs.dart`.
- Tema (`app_theme.dart`) disalin 3x dengan perbedaan hanya palet. Perubahan desain harus diulang di 4 tempat → risiko drift.
- Tidak ada paket bersama (`mobile/shared`); keempat app berdiri sendiri.
- Tidak ada skeleton loader; state memuat berupa spinner (`LoadingView`).

### D. Navigasi
- **Admin:** hanya 4 tab. Tiket, jaringan (OLT/peta), dan seluruh operasional lain tersembunyi di `Lainnya` (±100 entri, 17+ grup, `more_menu_screen.dart`). Admin yang membuka OLT atau tiket butuh 2–3 ketukan.
- **Agent:** tab "Sesi" dan "Tiket" menempati slot utama sementara **Deposit/saldo hanya bisa diakses dari dashboard**, padahal target menaruh Saldo sebagai tab.
- **Collector:** tab "Isolir" adalah fitur sekunder; **Setoran** (inti pekerjaan kolektor) ada di Menu. Fitur "Rute" yang diusulkan master prompt **tidak ada** di app maupun backend → tidak boleh dibuat.
- **Customer:** WiFi mendapat tab sendiri; Perpanjang/Upgrade/Top Up tersebar di Lainnya dan dashboard. Tab "Paket" dan "Bantuan" yang diusulkan belum ada sebagai layar, tetapi dapat dirakit dari layar yang ada.
- Semua app menunjukkan label tab selalu tampil dan indikator aktif Material 3 (baik); tidak ada `NavigationRail` untuk tablet.

### E. Responsif dan aksesibilitas
- Tablet: tiap app hanya punya ±1 `LayoutBuilder` dan 4–8 `ConstrainedBox/maxWidth`; tidak ada layout dua-panel/NavigationRail. Tampilan tablet berupa versi ponsel yang melebar.
- Perbaikan PR #62 sudah ada: tooltip pada semua `IconButton`, target 48dp pada tombol dialog/aksi, skala teks agen dilonggarkan ke 1,3. Masih tersisa: pemeriksaan kontras otomatis, `Semantics` pada kartu kustom, dan dukungan *reduced motion*.
- Tidak ada pengujian overflow otomatis di agent/collector.

### F. Kualitas dan risiko proses
- CI (`.github/workflows/build-apk.yml`) hanya menjalankan `flutter build apk`; **tidak ada `flutter analyze` maupun `flutter test`**. Lingkungan kerja AI juga tidak memiliki Flutter SDK, sehingga build percobaan CI adalah satu-satunya pemeriksaan kompilasi.
- Test hanya di Admin (9) dan Customer (2); Agent dan Collector tanpa test.
- Redesign 4 app ±49.600 baris Dart tanpa uji visual otomatis berisiko tinggi untuk regresi.

## 3. Kekuatan yang harus dipertahankan
- Sistem token sudah ada (`AppTheme`, `Tone`, `Gap`, `StatusColors`, `FeatureColors`) → jangan buat sistem tema kedua (sesuai instruksi).
- Arsitektur `CrudConfig` Admin: satu komponen menggerakkan puluhan layar; modernisasi di satu tempat berdampak luas.
- Plus Jakarta Sans sudah dibundel (tidak diunduh saat runtime).
- Pemisahan permission pada tab dan menu Admin.
- Beranda Customer terbaru (sisa hari besar, aksi cepat, tagihan prioritas) dan perbaikan aksesibilitas PR #62 harus dipertahankan.

## 4. Daftar masalah terurut prioritas
1. Kontras tombol berwarna role (Agent, Collector, Customer) — blocker visual jika warna target dipakai mentah.
2. Konflik white-label Customer vs warna violet tetap — butuh keputusan.
3. Tema tersalin 3x; tidak ada paket bersama — risiko drift.
4. Customer tanpa pemilih tema.
5. Admin: akses operasional (OLT, Tiket, jaringan) terlalu dalam.
6. Agent: Saldo/Deposit bukan tab; Collector: Setoran bukan tab.
7. Tidak ada dukungan tablet (NavigationRail/dua panel).
8. Tidak ada skeleton, transisi kustom, atau reduced motion.
9. Tidak ada analyze/test di CI; Agent/Collector tanpa test.
