# Rencana Implementasi Redesign Native APK

> PHASE 2 — rencana, belum ada kode diubah. Bergantung pada `NATIVE_APK_SCREEN_INVENTORY.md`, `NATIVE_APK_UX_AUDIT.md`, `NATIVE_APK_PREMIUM_DESIGN_SPEC.md`. **Implementasi menunggu persetujuan pengguna.**

## 1. Keputusan yang dibutuhkan sebelum mulai
| # | Keputusan | Rekomendasi |
|---|---|---|
| K1 | Warna Customer: violet tetap (`#8B5CF6`) atau tetap diturunkan dari logo operator? | Pertahankan logo operator; violet hanya fallback (white-label ISP tidak hilang) |
| K2 | Paket bersama `mobile/shared_ui` untuk komponen+tema, atau tetap salin per app? | Paket bersama (mengakhiri duplikasi 3×); lebih lama di awal, jauh lebih aman untuk drift |
| K3 | Navigasi Admin: `Beranda·Pelanggan·Jaringan·Tiket·Lainnya` (Tagihan jadi pintasan) atau pertahankan Tagihan? | Jaringan+Tiket, Tagihan via dashboard dan menu Keuangan |
| K4 | Agent tab `Transaksi`/`Saldo`: boleh digabung dari layar yang ada? | Ya, tanpa endpoint baru |
| K5 | Collector tanpa tab `Rute` (fitur tidak ada) | Ganti `Setoran`; Isolir jadi segmen di Pelanggan |
| K6 | Tablet: `NavigationRail` + dua panel di daftar utama | Ya, bertahap setelah ponsel stabil |
| K7 | Tambahkan `flutter analyze` + `flutter test` ke CI | Ya (lingkungan AI tidak punya Flutter SDK; CI satu-satunya pemeriksa) |

## 2. Batasan (tidak boleh diubah)
- Backend: `backend/**`, semua endpoint, method, kontrak request/response, database, perhitungan tagihan, pembayaran, autentikasi, permission.
- Lapisan data: `core/api/**`, `models/**`, provider/state (`*_provider.dart`), `core/storage/**`, `core/push/**`, `core/update/**`, `core/qris/**`, `core/location/**`, `core/files.dart`, `core/guides/**` (kecuali pembungkus tampilan).
- Integrasi: FCM, QRIS, WebView pembayaran, GPS/launcher navigasi, printer Bluetooth (`features/print/**` logika ESC/POS dan izin), PDF, upload file, App Updater, deep link.
- Nama rute/route lama dan permission string (`customers.view`, `invoices.view`, dst.).

## 3. File yang akan diubah (lapisan presentasi saja)
**Tema & komponen** (`core/theme/**`, `core/widgets/**`) di keempat app, lalu dialihkan ke `mobile/shared_ui/lib/**` (baru).
**Shell/navigasi:** `features/shell/main_shell.dart` ×4, `features/more/*` ×4 (Admin: `more_menu_screen.dart`).
**Dashboard:** `features/dashboard/dashboard_screen.dart` ×4 (+ `promo_carousel.dart` customer/agent).
**Daftar/detail utama:** Admin `pppoe/*`, `invoices/*`, `tickets/*`, `core/crud/crud_list_screen.dart`, `core/forms/form_screen.dart`; Agent `vouchers/*`, `deposit/*`, `sessions/*`, `tickets/*`; Collector `billing/*`, `customers/*`, `collections/*`, `settlements/*`, `isolir/*`, `proofs/*`, `ont/*`; Customer `invoices/*`, `payment/*`, `renewal/*`, `topup/*`, `upgrade/*`, `wifi/*`, `tickets/*`, `referral/*`, `speedtest/*`, `suspend/*`.
**Pengaturan tema:** Customer — tambah `core/theme/theme_controller.dart` + opsi di Profil (mengikuti pola app lain).
**Dokumentasi/CI:** `docs/**`, `.github/workflows/build-apk.yml` (job analyze/test), `README`/CHANGELOG, versi `pubspec.yaml`.

## 4. File yang tidak boleh diubah
Seluruh daftar di §2, plus `android/**` (kecuali versi/izin yang memang diperlukan komponen), `assets/guides.json`, `test/**` yang sudah ada (hanya ditambah, tidak dihapus/dilemahkan).

## 5. Komponen yang dibuat (`mobile/shared_ui`)
`RoleBrand` (ThemeExtension), `AppTheme.build(role, scheme)`, `StatTile`, `StatusBadge`, `SectionHeader`, `AppSheet`, `Skeleton`/`SkeletonList`, `EmptyState` (dengan aksi), `AdaptiveScaffold` (NavigationBar ↔ NavigationRail), `ListDetailLayout`, `reducedMotion(context)`, `confirmAction` terpadu. Tiap komponen dengan golden/widget test.

## 6. Urutan implementasi (satu PR per langkah, tiap langkah dibuild uji)
| Langkah | Isi | Hasil yang diverifikasi |
|---|---|---|
| 0 | CI: tambah `flutter analyze` + `flutter test` (tidak memblokir dulu, laporan baseline) | baseline peringatan tercatat |
| 1 | `shared_ui` + token role + tema Terang/Gelap/Sistem (Customer ikut) | 4 app build; kontras lolos tes otomatis |
| 2 | Komponen bersama + state views (skeleton, empty, error) | widget test + 4 app build |
| 3 | Navigasi + Menu per role (§10 spesifikasi) | uji navigasi, permission, route lama |
| 4 | Admin: dashboard → pelanggan → tagihan → tiket → jaringan → Lainnya | test admin (9 file) lulus + baru |
| 5 | Agent | build + uji manual alur voucher/cetak/deposit |
| 6 | Collector | build + uji penagihan, GPS, kuitansi thermal |
| 7 | Customer | build + uji bayar/QRIS/WebView/perpanjang |
| 8 | Tablet (rail + dua panel), reduced motion, QA akhir | matriks QA §8 |

Checkpoint commit per app setelah uji; branch `feature/native-apk-premium-redesign`; tidak ada force push; merge ke master hanya atas persetujuan.

## 7. Risiko regresi
| Risiko | Dampak | Mitigasi |
|---|---|---|
| `CrudListScreen`/`SettingsFormScreen` dipakai puluhan layar | kerusakan massal | ubah bertahap, uji layar sampel per grup, test `forms_test`/`layout_test` sudah ada |
| Paket bersama (path dependency) | CI/`pubspec` gagal resolve, build bercabang | uji build 4 app di langkah 1 sebelum lanjut; fallback salin per app |
| Perubahan navigasi Admin | permission/route lama bergeser | peta navigasi dulu, uji `user.can()` per tab, pertahankan semua entri menu |
| Pindah tab (Agent/Collector/Customer) | pengguna kehilangan jalur | semua layar lama tetap dijangkau (Akun/Menu), catat di changelog |
| Warna role gagal kontras | tombol sulit dibaca | on-color dihitung; tes kontras otomatis |
| White-label Customer | logo operator kehilangan efek | keputusan K1 |
| Tanpa Flutter SDK di lingkungan AI | error kompilasi baru ketahuan di CI | trial build CI tiap langkah; langkah kecil |
| Cetak Bluetooth/GPS/QRIS | integrasi rusak oleh refactor UI | `features/print/**` logika tidak disentuh; uji manual di perangkat |
| Waktu | ±49.600 baris | rilis bertahap per langkah |

## 8. Dependency
- Tidak menambah paket UI baru kecuali disetujui. `shared_ui` hanya memakai `flutter` SDK dan `provider` yang sudah ada.
- Font: Plus Jakarta Sans yang sudah dibundel (aset dipindah ke `shared_ui` atau tetap per app; keputusan di langkah 1).

## 9. Build dan test
```
# CI (saat ini)
flutter build apk --release --split-per-abi --dart-define=API_BASE_URL=...
# ditambah langkah 0
flutter analyze
flutter test
```
Trial: `gh workflow run "Build Native APKs" --ref <branch> -f release=false`. Rilis: `-f release=true` setelah merge.

Matriks uji: Light/Dark/System × layar 360×640, 412×915, tablet 800×1280 × teks 1,0/1,5/2,0; alur: login/OTP, bayar (manual/QRIS/gateway), perpanjang, buat & cetak voucher (A4/thermal), tagihkan + kuitansi thermal, GPS/navigasi, push (FCM) per role, update aplikasi.

## 10. Kriteria penerimaan
1. Semua layar di inventaris dipetakan dan ditangani; tidak ada fitur/entri menu yang hilang.
2. Keempat app: Terang/Gelap/Sistem, preferensi tersimpan, tanpa restart.
3. Tidak ada overflow pada ukuran uji; teks 2× terbaca.
4. Kontras teks ≥ 4,5 dan target sentuh ≥ 48 dp (uji otomatis).
5. Navigasi per role sesuai persetujuan; permission & route lama berfungsi.
6. `flutter analyze` bersih, `flutter test` lulus, 4 APK berhasil dibuild.
7. Kontrak API tidak berubah (tidak ada perubahan di `backend/**` dan `core/api/**`).
8. Cetak, GPS, QRIS, WebView, FCM, updater tetap berfungsi (uji perangkat).
9. Dokumentasi, changelog, dan versi diperbarui.

## 11. Estimasi
Langkah 0–3 ≈ 1 sesi kerja panjang; langkah 4 (Admin) 2–3 sesi; langkah 5–7 masing-masing 1 sesi; langkah 8 1 sesi. Tiap langkah menghasilkan PR + APK uji yang bisa Anda coba.
