# Roadmap Optimasi (usulan, menunggu persetujuan)

Prasyarat semua langkah: **baseline terukur di staging** (Phase 3). Tanpa itu, tidak ada klaim peningkatan.

| Prioritas | Langkah | File yang akan diubah | Manfaat (belum terbukti) |
|---|---|---|---|
| 0 | Siapkan staging + data sintetis; pasang `pidstat`/`smem`/slow query log di staging; ukur baseline | tidak ada kode | dasar semua keputusan |
| 1 | Pakai singleton Prisma di `freeradius.service.ts` | `backend/src/server/services/radius/freeradius.service.ts` | kurangi koneksi MySQL ganda |
| 2 | Sebar offset menit job periodik | pengaturan jadwal cron (data, bukan kode) | kurangi lonjakan serentak |
| 3 | Reuse koneksi MikroTik per router dengan batas konkurensi, di balik feature flag default OFF | `backend/src/server/services/mikrotik/*` | kurangi connect/handshake berulang |
| 4 | EXPLAIN kueri teratas; tinjau indeks `radacct` (hanya usulan, tanpa hapus) | `schema.prisma` (expand dulu) | tulis accounting lebih ringan |
| 5 | Logger terstruktur bertahap (bukan massal) | berkas bertrafik tinggi dulu | log lebih kecil |
| 6 | Dedup polling frontend lewat react-query | `frontend/src/**` | kurangi request ganda |
| 7 | Lanjutkan workspace Rust lokal `backend-rust/` (bukan membuat baru): push branch, tambah CI, uji di staging dengan MySQL asli, lalu cutover endpoint GET satu per satu lewat Nginx | `backend-rust/` (laptop Tian) | belum ada angka; baseline `11-benchmark-baseline.md` masih kosong |

## Rencana uji dan rollback (ringkas)
Uji: unit + regresi billing/auth/tenant yang sudah ada, perbandingan respons API lama/baru, soak di staging. Rollback tiap langkah: revert commit atau matikan feature flag; tidak ada migrasi destruktif pada langkah 1–3 dan 5–6.
