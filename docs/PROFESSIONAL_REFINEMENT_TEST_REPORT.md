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
