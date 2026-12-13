# 10 — Progres implementasi

| Tahap | Isi | Status |
|---|---|---|
| 1 | Audit, inventaris, dokumentasi; `shared_ui`: kartu statistik dan aksi cepat tanpa gradien, offset animasi tetap | TESTED (analyze + test + golden di CI run 48578041102; golden diperiksa, lihat screenshots/compare_*) |
| 2 | APK Pelanggan: dashboard (kartu tagihan dan status koneksi tinted semantik); `StatusColors` lokal kini mengambil nilai dari `SemanticColors` bersama (satu sumber warna status untuk 5 APK); status tagihan, detail tagihan, dan tiket memakai `StatusChip` bersama (kontras teks ≥ 8:1, sebelumnya teks berwarna di latar 12%); nominal tagihan tabular | TESTED (CI) |
| 3 | APK Admin: dashboard satu hero (pendapatan) di atas, statistik pelanggan jadi 3 kartu tinted sama tinggi (2 baris saat teks besar), subjudul generik dihapus, spasi ganda setelah tren dihapus, kartu metrik jaringan sama tinggi | TESTED (CI) |
| 4 | APK Teknisi: kartu absensi di Beranda jadi panel status (warna semantik + chip teks): Belum absen (amber), Bertugas (hijau), Istirahat (amber), Selesai (biru), Tanpa jadwal / belum ada profil (netral); pelacakan lokasi diberi ikon. Data dan logika absensi tidak diubah | TESTED (CI) |
| 5 | APK Kolektor: dashboard tanpa subjudul generik, kartu Hari Ini/Terisolir dan Tunai/Transfer sama tinggi, spasi ganda dihapus; filter Tagihan dibungkus (tanpa geser mendatar). Shared: caption `ColoredStatCard` 2 baris agar nominal di kartu sepertiga lebar tidak terpotong | TESTED (CI) |
| 6 | APK Agen: dashboard tanpa subjudul generik, kartu Voucher terjual/Penjualan sama tinggi | TESTED (CI) |
| 7 | Lintas APK, ditemukan lewat tangkapan layar nyata (workflow `ui-screenshots`, font asli, terang/gelap, 360 dp): chip filter terpilih Admin/Kolektor/Agen berlabel putih di atas isi pucat → isi warna utama; subjudul daftar dipotong 1 baris (keterangan pelunas hilang) → 2 baris; ikon daftar dan menu (`RoleIconTile`) bergradien + bayangan → solid; menu di HP 360 dp hanya 2 kolom karena ambang memakai lebar layar bukan lebar grid → 3 kolom (2 kolom di bawah 300 dp atau teks ≥ 1,3×); badge merah jumlah submenu di kategori Admin (terbaca seperti notifikasi) dihapus, jumlah tetap di hint pembaca layar; ikon menu sebaris rata atas saat label tetangga turun 2–3 baris; jarak di bawah pencarian menu Kolektor | TESTED (CI + tangkapan layar diperiksa) |
| 8 | Form, dialog, bottom sheet, layar detail per APK | SEBAGIAN: komponen bersama dengan data contoh ditinjau di render CI (Admin, Kolektor, Agen, Teknisi, Pelanggan); layar nyata dengan data API belum |

### Tahap 8

- Admin, Kolektor, Agen: tangkapan layar detail, dialog konfirmasi, dan bottom sheet (terang/gelap) dirender di CI dan ditinjau. Tata letak, pil status, tombol aksi, dan kontras terbaca di kedua mode; tidak ada perubahan UI yang diperlukan.
- Teknisi: detail tiket (NoticeBox, SectionCard, InfoRow, StatusBadge, CardTile) dan dialog reboot ditinjau; terbaca di kedua mode.
- Pelanggan: layar kosong, error, dan StatBlock ditinjau. Tombol "Coba Lagi" tampak selebar layar di tangkapan karena tes tidak memakai padding `ScrollableCenter` (28 dp) seperti di aplikasi; bukan masalah pada aplikasi.
- Yang dirender hanya komponen bersama dengan data contoh di kode tes. Layar nyata dengan data API (form pelanggan, tiket, top-up, dll.) belum ada tangkapannya. Status: DITINJAU DARI RENDER CI, belum diuji di perangkat.
- Pelanggan, daftar tiket (data contoh lewat provider palsu di kode tes): kartu, pil status, dan teks terbaca di kedua mode. Tombol "Tiket Baru" (FloatingActionButton.extended) tergambar dengan bingkai hitam tebal di tangkapan layar terang dan gelap. Tidak ada kode tema atau layar yang membuat bingkai itu, dan mematikan sorotan fokus papan ketik di tes tidak menghilangkannya. **Terjawab dari rekaman layar HP (11 Des 2026, APK 2.0.9)**: tombol "+ Tiket Baru" Pelanggan tampil normal (pil terang berbayangan lembut, tanpa bingkai hitam), begitu juga FAB "+ Pelanggan" dan "+ Tiket" di Admin. Bingkai hitam adalah artefak render tes, bukan masalah di aplikasi. Tidak ada perubahan kode.

## Phase 2 (production hardening), mulai 13 Des 2026

Baseline: master `12190280`, APK 2.0.17+117, branch `feature/flutter-ui-production-hardening`. Lingkungan kerja ini tidak punya Flutter SDK, perangkat, atau emulator: `flutter analyze`, `flutter test`, golden, profiling, dan TalkBack tidak bisa dijalankan di sini. Semua itu diserahkan ke CI atau ditandai BLOCKED. Belum ada layar yang VERIFIED.

Pemeriksaan statis (hasil nyata, tanpa benchmark):

- Inventaris dipindai ulang: 13 file layar yang belum tercatat ditambahkan ke `02-screen-inventory.md` (AUDITED).
- `Timer.periodic`: 21 pemakaian di kelima APK dan layanan push diperiksa. Semua timer layar dibatalkan di `dispose`. Tidak ada temuan.
- Reduced motion: carousel promo (Pelanggan, Agen) sudah berhenti bila animasi dikurangi. Komponen bersama memakai `AppMotion`/`disableAnimations`. Teknisi dan Kolektor belum punya pemeriksaan sendiri karena tidak memakai animasi mandiri; belum dibuktikan lewat uji.
- `IntrinsicHeight`: 9 pemakaian (Admin 3, Kolektor 3, Agen 2, shared_ui 1). Dibiarkan; mengubahnya butuh bukti profiling (BLOCKED).

Perubahan:

| # | Perubahan | Status |
|---|---|---|
| 1 | Teknisi: `Pill` memetakan `Colors.blue` ke nada `info` (sebelumnya jatuh ke teks biru mentah dengan kontras rendah di mode terang; dipakai status insiden "lainnya") | IMPLEMENTED (belum dijalankan di CI) |
| 2 | Agen: tombol hapus lampiran tiket diperbesar ke target 48 dp dan diberi label pembaca layar "Hapus lampiran" (sebelumnya sekitar 20 dp tanpa label) | IMPLEMENTED (belum dijalankan di CI) |
| 3 | Versi seluruh APK dinaikkan ke 2.0.18+118 dan shared_ui 2.0.18, sesuai aturan rilis | IMPLEMENTED |

APK Pelanggan (13 Des 2026, lanjutan):

| # | Perubahan | Status |
|---|---|---|
| 4 | Dashboard: polling 30 detik kini berhenti saat tab lain dibuka (TickerMode) atau aplikasi di latar belakang; sebelumnya jalan terus karena layar tetap hidup di `LazyIndexedStack` | IMPLEMENTED (belum diukur; BLOCKED tanpa perangkat) |
| 5 | Upgrade Paket: error memakai `AppErrorState` dengan tombol coba lagi (sebelumnya teks polos), dan ada state kosong bila tidak ada paket lebih tinggi (sebelumnya hanya judul) | IMPLEMENTED |
| 6 | Bahasa awam: "Reboot Perangkat (ONT)" jadi "Mulai Ulang Modem" (dialog, tombol, notifikasi ikut), "Nama WiFi (SSID)" jadi "Nama WiFi", pesan "Gateway tidak memberi halaman pembayaran" diganti kalimat yang bisa ditindaklanjuti | IMPLEMENTED |

Hasil audit statis APK Pelanggan: tidak ada warna Material mentah di UI (hanya `PdfColors` di PDF), tidak ada pesan error mentah di layar (semua lewat `ApiException.message`). Layar tanpa pull-to-refresh: hub, speedtest, upgrade, renewal, topup, referral; belum dinilai perlu atau tidak.

Lintas APK (13 Des 2026, lanjutan, ditemukan saat audit Admin):

| # | Perubahan | Status |
|---|---|---|
| 7 | Transisi halaman (`SalfanetPageTransitionsBuilder`, `shared_ui`): akar masalah laporan "judul dan konten bertumpuk" (Keuangan ke Pembayaran Manual) adalah halaman lama memudar (interval 0 sampai 0,5) bersamaan dengan halaman baru muncul (0 sampai 0,85), jadi pada sekitar 25% transisi keduanya semi-transparan sekaligus. Kini berurutan: lama memudar 0 sampai 0,3, baru muncul 0,3 sampai 1. Dampaknya: ada jeda singkat (sekitar 75 ms dari durasi rute bawaan) tanpa konten saat latar saja yang terlihat, sesuai pola fade-through Material | IMPLEMENTED; test regresi baru `halaman lama dan baru tidak pernah terlihat bersamaan` (belum dijalankan lokal, hasilnya menunggu CI). Reproduksi di emulator/perangkat: BLOCKED |

Audit statis APK Admin: layar daftar memakai `DataStateView` (loading, error dengan coba lagi, kosong dengan penjelasan) secara konsisten, termasuk Pembayaran Manual. Polling: daftar PPPoE sudah dibatasi `TickerMode`; polling QRIS 5 detik dan status build 10 detik hanya berjalan saat layar terbuka dan dibatalkan di `dispose`. Tidak ada temuan lain yang cukup kuat untuk diubah tanpa melihat layarnya.

APK Teknisi dan Kolektor (13 Des 2026, lanjutan):

| # | Perubahan | Status |
|---|---|---|
| 8 | Teknisi: lencana angka notifikasi memakai `#B91C1C` (kontras terukur 6,47:1 dengan teks putih) menggantikan `#EF4444` (3,76:1, di bawah 4,5:1 untuk teks 10 sp) | IMPLEMENTED |
| 9 | Kolektor: subjudul tagihan belum lunas di detail pelanggan tidak lagi menampilkan teks tanggal ISO mentah bila `period` kosong; kini "Jatuh tempo <tanggal>" | IMPLEMENTED |

Audit statis Teknisi: semua layar daftar punya state error/kosong/refresh, tombol lonceng sudah 48 dp dengan label pembaca layar, tidak ada warna hex di luar tema selain lencana di atas. Absensi, GPS, kamera, selfie, dan tracking tidak disentuh. Audit Agen: belum dilakukan.

APK Agen, Pelanggan, dan Kolektor (13 Des 2026, lanjutan):

| # | Perubahan | Status |
|---|---|---|
| 10 | WebView pembayaran (Agen dan Pelanggan): callback `onProgress`, `onPageStarted`, dan `onWebResourceError` kini memeriksa `mounted` sebelum `setState` (sebelumnya bisa memicu "setState() called after dispose" bila halaman menutup saat memuat); pesan error tidak lagi menampilkan kode teknis WebView, diganti kalimat tindakan | IMPLEMENTED |
| 11 | Pelanggan, Speed Test: sebelumnya tanpa penanganan gagal muat (layar kosong bila offline); kini ada `AppErrorState` dengan tombol coba lagi, dan `setState` dijaga `mounted` | IMPLEMENTED |

Audit statis Agen: tombol kirim (isi saldo, generate voucher) sudah menonaktifkan diri saat sibuk; daftar punya state error/kosong/refresh. Audit Kolektor: statcard memakai `ColoredStatCard`/`_Figure` bersama dengan `FittedBox` skala turun dan angka tabular, jadi nominal tidak terpotong; tata letak sudah diuji lebar 320-600 dp dan teks 2x di CI (data contoh). Tidak ada perubahan lain yang terbukti perlu.

Kontras terukur (13 Des 2026): test `contrast_audit_test.dart` ditambahkan di `shared_ui` (6 test, lima role, terang dan gelap). Detail angka dan empat batas yang diketahui ada di `09-regression-testing.md`. Warna merek tidak diubah.

Matriks feature parity (13 Des 2026): bagian baru di `06-feature-parity.md` memuat 69 fitur menu lintas role dengan layar, berkas sumber, izin API (Admin), dan bukti test otomatis. Hasil: Admin 14 layar dirender di test, 5 hanya tombol menu, 19 tanpa bukti; Pelanggan 8 dari 11 layar dirender; Teknisi, Kolektor, dan Agen hanya punya bukti tombol menu tampil. Tidak ada test fungsional ujung-ke-ujung (login, simpan, bayar, setor, absensi); semuanya NOT TESTED.

Belum dikerjakan di tahap ini: peninjauan layar per layar untuk 104 layar berstatus AUDITED, kontras terukur, uji text scaling dan viewport baru, golden layar baru, profiling, dan matriks feature parity penuh.

Test render layar tambahan (13 Des 2026): 8 layar baru di Teknisi, Kolektor, dan Agen (lihat `06-feature-parity.md`), 24 kombinasi viewport/skala/tema per layar, tanpa overflow. Tidak ada perubahan kode produksi dari tahap ini.

Test render tahap 5 (13 Des 2026, malam): 4 layar Admin baru (Registrasi, Permintaan Suspend, Ajak Teman, Setoran Kolektor), 24 kombinasi per layar, lolos di CI. Tidak ada perubahan kode produksi.

Test render tahap 5 (lanjutan): Status OLT, Jaringan, GenieACS, Payment Gateway, Sistem dan Pembaruan; lolos di CI, termasuk menu Jaringan pada teks 2x (tinggi kartu tetap 76 dp tidak overflow). Tidak ada perubahan kode produksi.

Laporan akhir Fase 2 dengan hitungan layar dan bukti: lihat `16-laporan-akhir-fase-2.md`.
