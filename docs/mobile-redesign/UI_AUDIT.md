# UI Audit (terukur, 18 Des 2026)

Diukur dengan `grep` statis atas `mobile/*/lib` pada commit master `f4e267b2`. Ini audit kode, **bukan** audit visual dari perangkat nyata.

| App | File Dart | Baris | Hex `Color(0x…)` di luar tema | `Colors.white/black` | `fontSize:` literal | `AnimationController` |
|---|---|---|---|---|---|---|
| admin_app | 100 | 26.730 | 0 | 16 | 191 | 1 (splash) |
| agent_app | 36 | 7.057 | 1 | 12 | 93 | 1 (splash) |
| collector_app | 43 | 9.128 | 0 | 11 | 110 | 1 (splash) |
| customer_app | 71 | 11.074 | 0 | 6 | 78 | 1 (splash) |
| technician_app | 40 | 7.109 | 1 | 14 | 65 | 1 (splash) |
| shared_ui | 18 | 2.783 | 1 | 6 | 16 | 3 |

## Temuan
1. **Motion**: semua animasi di `shared_ui` (skeleton, `FadeSlideIn`, `MenuGrid`, login) sudah memakai `AppMotion.reduced(context)`. **Splash di kelima app belum** menghormati pengaturan "hapus animasi" — diperbaiki di rilis 2.0.24 (lihat CHANGELOG).
2. **Warna**: hampir tidak ada hex di luar tema. `Colors.white/black` masih dipakai di 6–16 tempat per app (umumnya teks di atas tombol/badge); sudah diperiksa satu per satu: hampir semuanya sah (ikon di atas penanda berwarna, viewer foto hitam, QR putih, ubin logo putih, teks hero). Satu bug nyata ditemukan dan diperbaiki: ikon kirim catatan internal di tiket admin berwarna putih di atas kuning `#FBBF24` pada mode gelap (kontras 1,67:1); kini memakai teks gelap (10,9:1), mode terang tetap putih (5,45:1).
3. **Tipografi**: 553 literal `fontSize:` tersebar (terbanyak di admin, 191), tetapi nilainya hanya sekitar 12 variasi yang konsisten (mis. teknisi: 12,5 ×15, 12 ×13, 15 ×7, 14 ×6, 13 ×6, 11,5 ×5, 20 ×4). Keseragaman ini hasil PR #144. Memindahkannya ke `TextTheme` hanya merapikan sumber, tanpa perubahan tampilan yang terlihat, dan berisiko menggeser tata letak tanpa uji visual, jadi tidak dikerjakan.
4. **Ukuran terkecil**: badge angka 10 sp (teknisi `notification_bell.dart`) dan 10,5 sp (`menu_grid.dart`). Wajar untuk badge, tapi di bawah skala Caption 11,5. Teks 7,5–9 pt di `invoice_pdf.dart` adalah PDF cetak, bukan UI layar.
5. **Skala teks**: keempat app (admin, agen, kolektor, pelanggan) plus teknisi membatasi `TextScaler` ke 0,85–1,0 di `main.dart` (keputusan PR #144, "ukuran huruf seragam"). Artinya pengguna yang membesarkan font sistem **tidak** mendapat teks lebih besar. Ini bertentangan dengan panduan aksesibilitas (uji sampai 1,5–2,0) dan perlu keputusan pemilik produk — tidak diubah diam-diam.
6. Celah yang sudah tercatat sebelumnya (`flutter-ui-refinement/15-audit-terhadap-master-prompt.md`): konsistensi 124 layar, profiling perangkat, golden layar penuh. (Matriks paritas fitur per role sebenarnya sudah ada di `06-feature-parity.md` bagian 13 Des 2026; catatan 'hampir kosong' pada audit 11 Des sudah usang.)
