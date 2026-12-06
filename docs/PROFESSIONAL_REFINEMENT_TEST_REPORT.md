# Laporan Uji

| Pemeriksaan | Hasil |
|-------------|-------|
| `tsc --noEmit` frontend | 11 error, identik dengan master (kebutuhan `xlsx` dari CDN dan tipe `leaflet`/`renewal` yang sudah ada sebelumnya). Tidak ada error baru |
| ESLint frontend | 0 error, 22 warning (hooks deps dan `<img>`, sudah ada sebelumnya) |
| `next build` | Belum dijalankan di sesi ini. CI PR yang menjalankannya |
| Backend build/test | Tidak terdampak (tidak ada file backend diubah). Belum dijalankan |
| `flutter analyze`/`test`/build APK | Tidak dijalankan: Flutter tidak terpasang di sesi ini. CI per app yang menjalankannya |
| Screenshot sebelum/sesudah | Belum diambil |
| Uji visual mode terang/gelap, tablet, perangkat nyata | Belum. Bagian ini perlu dicek manual |

Risiko regresi yang perlu dilihat: ikon putih di dalam kotak berwarna pada mode terang (aturan CSS disesuaikan, tetapi belum dilihat di browser).

## Uji CSS mode terang/gelap (Chrome headless)

CSS asli proyek dikompilasi dengan Tailwind CLI, lalu 18 kelas solid pengganti gradient (`bg-primary`, `bg-brand-500`, `bg-blue-500/600`, `bg-cyan-400/500`, `bg-destructive`, `bg-emerald-400/500/600`, `bg-green-500`, `bg-indigo-600`, `bg-red-500`, `bg-rose-600`, `bg-success`, `bg-teal-500/600`, `bg-warning`) diuji dua kali: ikon `text-white` di dalam kotak, dan tombol `text-white` pada elemen yang sama.

| CSS | Mode terang | Mode gelap |
|-----|-------------|------------|
| Sesudah perbaikan `globals.css` (master saat ini) | semua putih | semua putih |
| Sebelum perbaikan (kontrol negatif, `b27c4ccf`) | ikon di 15+ kelas menjadi gelap (`rgb(15,23,42)`) | semua putih |

Artinya perbaikan aturan di `globals.css` memang diperlukan, dan hasilnya benar. Ini hanya menguji warna teks, bukan tata letak, kartu bersarang, atau kerapian halaman.

## Build rilis
Run 47582584640 (setelah PR #150): `shared_ui` dan kelima APK sukses, termasuk `flutter analyze`/test pada CI.

## Uji visual halaman publik (Chrome headless, `next dev`)
8 halaman publik (`/admin/login`, `/customer/login`, `/technician/login`, `/agent`, `/daftar`, `/isolated`, `/payment/success`, `/payment/pending`) di mode terang dan gelap, viewport 390x844: tanpa overflow horizontal dan tanpa error JS.

Temuan dan perbaikan: label "Panel Admin" dan "Portal Teknisi" pada header brand mobile hampir tak terbaca di mode terang (aturan lama `.text-blue-200` di `globals.css` menggelapkannya menjadi `#2563eb` di atas latar biru). Ditambahkan aturan yang mempertahankan warna terang di dalam latar brand solid. Masalah ini sudah ada sebelum tahap 1.

Belum diuji: halaman setelah login (admin, agen, teknisi, kolektor, pelanggan), karena butuh backend dan data.

## Uji visual halaman admin (Chrome headless, sesi NextAuth uji, API di-mock kosong)
- 70 halaman admin, mobile 390x844, mode terang: tanpa overflow horizontal dan tanpa error JS.
- `/admin/pppoe/users` dan `/admin/invoices`: desktop dan mobile, mode terang dan gelap, ditinjau lewat screenshot.
- Keterbatasan: data dikosongkan, jadi yang teruji hanya kerangka halaman, kartu statistik, filter, tabel kosong, dan empty state. Tampilan dengan data nyata, dashboard (bentuk data tidak ditiru), dan portal agen/teknisi/kolektor/pelanggan belum diuji.

Temuan dan perbaikan dari tinjauan ini (`StatCard` dipakai di 13 tempat):
- Ikon watermark besar di pojok kanan bawah kartu statistik dihapus.
- Latar kartu statistik: gradient diganti warna solid bernuansa tipis dengan border.
- Latar halaman (`--ao-page-bg`): tiga gradient radial/linear diganti warna solid.
- Cincin dekoratif `.ao-hero::after` pada banner welcome dihapus.

## Uji visual portal (Chrome headless, mobile 390x844, terang dan gelap)
Sesi uji: teknisi dan kolektor lewat mock `/api/<role>/auth/session`, agen dan pelanggan lewat token uji di `localStorage`. Semua API di-mock kosong.

| Portal | Halaman | Overflow horizontal | Error JS |
|--------|---------|---------------------|----------|
| Teknisi | 13 | 0 | 0 |
| Kolektor | 10 | 0 | 0 |
| Agen | 5 | 0 | 0 |
| Pelanggan | 16 | 0 | 0 |

Dashboard teknisi dan beranda kolektor ditinjau lewat screenshot. Keterbatasan sama dengan uji admin: data kosong, jadi tampilan dengan data nyata dan bentuk data dashboard (agen dan pelanggan menampilkan state error/kosong) belum teruji. Uji ini tidak menggantikan uji di perangkat nyata.
