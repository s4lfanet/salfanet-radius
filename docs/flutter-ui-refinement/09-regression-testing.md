# 09 — Uji regresi

| Tahap | flutter analyze | flutter test (shared_ui) | Golden | Build APK |
|---|---|---|---|---|
| 1 | CI | CI | Dibuat ulang di CI, diperiksa manual | CI, 5 APK |

Hasil per tahap dicatat di 10-implementation-progress.md dengan nomor run CI.

## Tahap 1, hasil

- CI run 48578041102 (input `update_goldens`): `flutter analyze` dan `flutter test` shared_ui lulus, 10 golden premium dibuat ulang.
- Golden sebelum dan sesudah disimpan di `screenshots/before/` dan `screenshots/after/`; perbandingan kolektor terang dan gelap di `screenshots/compare_kolektor_*.png`. Teks di golden tampil sebagai kotak (font uji Ahem), yang dinilai hanya warna, bentuk, dan tata letak.
- Temuan dari golden: dua kartu statistik bersebelahan bisa beda tinggi bila hanya satu yang punya caption. Dashboard yang memakai `IntrinsicHeight` + stretch tidak terkena; komponen dibiarkan, dicatat untuk tahap kolektor/agen.

## Tahap 2–6, hasil

- Commit dashboard Pelanggan, Admin, dan Teknisi: `shared_ui` analyze + test lulus dan kelima APK lolos analyze + build release di CI.
- Commit Kolektor/Agen mengubah caption `ColoredStatCard` (2 baris, line-height 1,2), sehingga golden premium berbeda 8,87%. Perbedaan diperiksa: hanya tinggi baris caption, tidak ada regresi lain. Golden dibuat ulang lewat `update_goldens` (commit `test(shared_ui): perbarui baseline golden`).

## Audit kontras terukur (13 Des 2026)

Test baru `shared_ui/test/contrast_audit_test.dart` menghitung rasio kontras token bersama untuk kelima role di mode terang dan gelap (rumus luminansi WCAG). Angka di bawah dihitung dari nilai token dan dicocokkan dengan assertion test; hasil lulus/gagal test mengikuti CI.

Yang lulus (assert 4,5:1 untuk teks, 3:1 untuk komponen non-teks):

- Teks merek di atas kartu (`surface`): semua role, terang dan gelap (terendah Admin terang 4,84:1).
- Teks merek mode gelap di semua lapisan surface (terendah 4,73:1 di `surfaceContainerHighest`).
- Warna merek sebagai komponen non-teks di semua lapisan: terendah 3,74:1 (Admin terang di `surfaceContainerHighest`).
- Teks semantik (sukses, peringatan, bahaya, info, netral) di atas kartu dan latar halaman: terendah 4,55:1 (terang, latar halaman).
- Teks sekunder `onSurfaceVariant`: terendah 5,36:1 (gelap, `surfaceContainerHigh`).
- Garis kontrol (`outline`) terhadap kartu dan latar: terendah 3,29:1 (terang, latar halaman); gelap 3,47:1 sampai 3,98:1.

Pembaruan 13 Des 2026 (malam), APK 2.0.21: batas di bawah 4,5:1 yang dicatat sebelumnya sudah ditangani. Teks bermerek di mode terang kini memakai token `textLight` (Admin/Pelanggan `#3C51D9`, Kolektor `#994708`, Agen `#047253`, Teknisi tetap `#0369A1`), sedangkan warna isi `light` (hero, ikon menu) tidak berubah. Dihitung dari nilai token: terendah 4,59:1 (Agen/Teknisi di `surfaceContainerHighest`), Admin/Pelanggan 4,82:1, Kolektor 4,98:1. Teks peringatan terang `#AB4F09` 4,85:1 di wadah netral. Test `contrast_audit_test.dart` sekarang menegaskan 4,5:1 untuk teks merek di semua lapisan surface, semua role, terang dan gelap.

Mode gelap: tangga surface (low, container, high, highest, garis, tepi kontrol) kini diturunkan dari surface tiap role dan dicatat di `RoleColorTokens`. Sebelumnya Teknisi, Kolektor, dan Agen memakai lapisan bernuansa biru Admin. Test menegaskan urutan kecerahan lapisan, selisih rona dengan surface maksimal 12°, teks utama 7:1 dan teks sekunder 4,5:1 di semua lapisan, serta tepi kontrol 3:1.

Belum diukur: warna kustom per layar di luar token, dan tampilan sebenarnya di perangkat. Baseline golden `premium_*` berubah dan dibuat ulang lewat workflow `update_goldens`.

Cakupan: hanya token tema. Kontras di atas gradien hero diuji di `premium_components_test.dart` (titik awal dan akhir). Kontras di atas gambar atau konten dinamis, serta komponen dengan warna kustom di tiap layar, belum diukur.


## Audit regresi fitur terbaru (13 Des 2026)

Cakupan: cetak invoice (A4, thermal, Bluetooth), pesan WhatsApp invoice, logo dan nama perusahaan pada cetakan, pembayaran lewat WebView, dan notifikasi. Dasar audit: daftar berkas yang diubah di PR #252 (36 berkas, 13 berkas kode Dart) dibandingkan dengan lokasi kode fitur, ditambah berkas test yang ada. Tidak ada perangkat atau server uji, jadi tidak ada alur yang dijalankan.

| Fitur | Lokasi kode | Disentuh Phase 2? | Bukti otomatis | Status |
|---|---|---|---|---|
| Susunan invoice A4 (link bayar, rekening, escape nama, stempel lunas) | `shared_ui/lib/src/invoice_print.dart` | Tidak | `shared_ui/test/invoice_print_test.dart` (HTML dibangun dari data contoh) | TESTED (unit, bukan cetak nyata) |
| Struk thermal, perintah ESC/POS 58 dan 80 mm | sama | Tidak | sama | TESTED (byte perintah, bukan printer nyata) |
| Pesan WhatsApp invoice dan normalisasi nomor 62 | sama | Tidak | sama | TESTED (teks pesan) |
| Logo data URI pada HTML cetak | sama | Tidak | sama | TESTED (HTML) |
| Lembar cetak dan kirim WA di Admin | `admin_app/lib/features/print/invoice_print.dart`, `invoices/invoice_detail_screen.dart` | Tidak | tidak ada test widget | NOT TESTED |
| Lembar cetak dan struk di Kolektor | `collector_app/lib/features/print/*`, `customers/customers_screen.dart`, `collections/collections_screen.dart` | Hanya `customers_screen.dart` (subjudul tagihan) | tidak ada test widget untuk menu cetak | NOT TESTED; perubahan hanya teks subjudul, pemanggil `_invoiceMenu` dan `openInvoiceWhatsApp` tidak berubah (dibaca dari diff) |
| Printer Bluetooth, izin, dan koneksi | paket cetak | Tidak | tidak mungkin tanpa perangkat | BLOCKED |
| WebView pembayaran (Agen dan Pelanggan) | `*/payment_webview_screen.dart` | Ya: penjagaan `mounted` dan teks galat | tidak ada | NOT TESTED; risiko perubahan kecil, tetapi tidak dibuktikan |
| Speedtest Pelanggan | `speedtest_screen.dart` | Ya: status gagal dan tombol coba lagi | tidak ada | NOT TESTED |
| Nada notifikasi | `res/raw/notif_simple.ogg`, `push_service.dart` | Tidak | tidak ada | Tidak berubah (berkas identik di lima aplikasi, 0,7 detik) |

Kesimpulan jujur: dari diff, Phase 2 tidak mengubah logika cetak, kirim WhatsApp, atau nada notifikasi. Namun "kode tidak berubah" bukan bukti fitur berjalan. Lapisan data dan penyusun dokumen punya unit test; lapisan layar (lembar cetak, menu tagihan, WebView) belum punya test widget dan belum pernah dijalankan di perangkat. Langkah berikutnya yang menutup celah: test widget untuk `showInvoicePrintSheet` dengan penyedia data palsu, dan uji manual cetak Bluetooth di perangkat.


## Golden komposisi dashboard (13 Des 2026, malam)

`shared_ui/test/dashboard_golden_test.dart` merender komposisi dashboard (hero, dua kartu statistik, progres, tiga aksi cepat, chip status) dari komponen bersama untuk kelima role. Baseline dibuat di CI Linux lewat workflow `update_goldens`, 20 gambar di `shared_ui/test/goldens/dashboard_*`:

- 320 dp, teks 1,5x, terang dan gelap, tiap role (tinggi 1500 dp agar seluruh isi masuk).
- 412 dp, teks 1x, terang dan gelap, tiap role.
- Tanpa gambar: pengecekan tanpa overflow di 320, 360, dan 412 dp pada teks 1x, 1,5x, dan 2x, terang dan gelap, tiap role (30 test).

Batas: ini komposisi komponen bersama dengan data contoh, bukan tangkapan dashboard tiap aplikasi dengan data API. Golden dashboard per aplikasi belum ada (workflow `update_goldens` hanya membuat ulang baseline `shared_ui`; golden per aplikasi butuh perluasan workflow). Golden tidak menggantikan pemeriksaan visual di perangkat.
