# 11 — Benchmark Baseline

## Status: BLOCKED — belum ada angka

Di mesin audit (Windows) tidak tersedia MySQL, Docker, FreeRADIUS, perangkat jaringan, maupun data uji; dependensi backend juga tidak di-install. Tidak ada angka yang dilaporkan.

## Yang dibutuhkan

- VM Debian 12/13 dengan spesifikasi setara VPS pelanggan (sebutkan vCPU/RAM)
- MariaDB/MySQL, FreeRADIUS, backend terpasang lewat installer resmi
- Data sintetis atau anonim: ukuran disepakati (mis. jumlah pelanggan, voucher, baris `radacct`)
- MikroTik CHR; simulator atau perangkat OLT; GenieACS

## Tabel pengukuran

| Metrik | Cara ukur | Node.js | Rust |
|---|---|---|---|
| RAM idle / puncak per proses | `pm2 monit`, `/proc/<pid>/status` | — | — |
| CPU | `pidstat 1` selama beban | — | — |
| RPS | `k6` atau `oha`, profil endpoint baca teratas | — | — |
| Latensi p50/p95/p99 | sama | — | — |
| Koneksi DB | `SHOW STATUS LIKE 'Threads_connected'` | — | — |
| Latensi query | slow query log, `long_query_time` rendah | — | — |
| Durasi polling OLT/MikroTik | `cron_history.duration` | — | — |
| Durasi tiap cron | `cron_history.duration` | — | — |
| Generate voucher (N) | waktu request | — | — |
| Sinkron RADIUS (N) | waktu job | — | — |
| Error rate | log + k6 | — | — |

`cron_history` di instalasi produksi sudah menyimpan durasi 30 hari terakhir. Ekspornya (read-only, atas izin) memberi baseline cron nyata tanpa menunggu staging.

Pengukuran Node.js dan Rust harus memakai hardware, data, dan konfigurasi yang sama.
