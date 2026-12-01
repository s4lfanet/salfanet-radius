# Laporan Performa (Fase 13)

Status: AUDIT STATIS SELESAI, PENGUKURAN PENDING MANUAL VERIFICATION. Tidak ada klaim peningkatan performa.

Alasan: sandbox tidak memiliki Flutter SDK, emulator, ataupun perangkat, sehingga startup, jank, memori, dan frekuensi request tidak dapat diukur. Satu-satunya data terukur: semua build APK release sukses di CI.

Yang perlu diukur di perangkat sebelum mengoptimasi: cold/warm start, frame timing dashboard admin, jumlah request saat pindah tab (tab memakai IndexedStack sehingga semua tab dibangun di awal), ukuran APK per ABI.

## Audit statis (kode, tanpa perangkat)
- Controller/timer/subscription: dipindai di empat aplikasi; setiap `Timer.periodic`, `AnimationController`, `TextEditingController`, dan `ScrollController` yang dibuat di widget memiliki `dispose/cancel` pasangannya. Satu-satunya yang tanpa pasangan adalah listener `push_service.dart`, sengaja hidup selama aplikasi berjalan (singleton).
- Polling: detail tiket admin memuat ulang tiap 20 detik dan berhenti saat widget dibuang; tidak diubah (kebutuhan data segar).
- Daftar: seluruh daftar utama memakai `ListView.builder/separated` dan pagination bawaan; tidak ada daftar yang membangun semua item sekaligus.
- Temuan yang belum diubah: tab utama memakai `IndexedStack`, sehingga semua tab (dan request awalnya) dibangun saat aplikasi dibuka. Memuat tab secara malas akan mengurangi request awal, tetapi mengubah waktu data dimuat; perlu pengukuran dan persetujuan sebelum diubah.
