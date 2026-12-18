# Risk Register

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Reuse koneksi MikroTik menahan socket mati | Aksi ke router gagal | health check + reconnect + timeout, flag OFF default |
| Hapus indeks `radacct` | Login/accounting lambat | jangan hapus tanpa EXPLAIN dan persetujuan; expand-contract |
| Mengubah jadwal job | Telat isolir/invoice | hanya job non-finansial dulu |
| Dua pool Prisma disatukan | Pool tunggal jenuh | ukur koneksi aktif sebelum/sesudah |
| Klaim performa tanpa baseline | Keputusan salah | tidak ada klaim sebelum ukur |
| Status Rust tak terlihat | Duplikasi/menimpa pekerjaan lokal | minta branch/folder dulu; tidak menyentuh pekerjaan lokal |
