# 10 — Progres implementasi

| Tahap | Isi | Status |
|---|---|---|
| 1 | Audit, inventaris, dokumentasi; `shared_ui`: kartu statistik dan aksi cepat tanpa gradien, offset animasi tetap | TESTED (analyze + test + golden di CI run 48578041102; golden diperiksa, lihat screenshots/compare_*) |
| 2 | APK Pelanggan: dashboard (kartu tagihan dan status koneksi tinted semantik); `StatusColors` lokal kini mengambil nilai dari `SemanticColors` bersama (satu sumber warna status untuk 5 APK); status tagihan, detail tagihan, dan tiket memakai `StatusChip` bersama (kontras teks ≥ 8:1, sebelumnya teks berwarna di latar 12%); nominal tagihan tabular | IN PROGRESS |
| 3 | APK Admin: dashboard satu hero (pendapatan) di atas, statistik pelanggan jadi 3 kartu tinted sama tinggi (2 baris saat teks besar), subjudul generik dihapus, spasi ganda setelah tren dihapus, kartu metrik jaringan sama tinggi | IN PROGRESS |
| 4 | APK Teknisi: kartu absensi di Beranda jadi panel status (warna semantik + chip teks): Belum absen (amber), Bertugas (hijau), Istirahat (amber), Selesai (biru), Tanpa jadwal / belum ada profil (netral); pelacakan lokasi diberi ikon. Data dan logika absensi tidak diubah | IN PROGRESS |
| 5 | APK Kolektor | NOT STARTED |
| 6 | APK Agen | NOT STARTED |
| 7 | Menu, form, dialog, detail lintas APK | NOT STARTED |
