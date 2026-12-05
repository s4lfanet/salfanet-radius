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
