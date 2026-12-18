# 05 — Cronjob & Background Job Inventory

Sumber: `backend/cron-runner.ts`, `backend/src/server/cron/jobs.ts`, `backend/src/app/api/cron/route.ts`. **28 job**; kedua daftar definisi (runner dan `jobs.ts`) diduplikasi manual.

## Cara eksekusi

```mermaid
sequenceDiagram
    participant R as salfanet-cron (node-cron)
    participant L as tabel cron_lock
    participant A as backend POST /api/cron
    participant H as cron_history
    R->>L: acquire (TTL 10 mnt, heartbeat 3 mnt)
    R->>H: status running
    R->>A: HTTP + x-cron-secret
    Note over A: tidak mengambil lock untuk panggilan ber-secret
    A-->>R: hasil (atau runner timeout, job tetap jalan di A)
    R->>H: success / error
    R->>L: release
```

- Jadwal bisa diubah admin lewat `cronScheduleConfig`. Runner membacanya **saat start** untuk mendaftarkan jadwal; status enabled dicek ulang tiap eksekusi.
- Zona waktu jadwal = `company.timezone`.
- Catch-up saat start hanya untuk `invoice_generate`, `auto_renewal`, `auto_stop`, `radius_reconciliation`, `financial_reconciliation`, dengan jam **hardcoded** (tidak mengikuti jadwal yang diubah admin).
- Retry HTTP hanya sekali dan hanya bila koneksi tidak pernah terbentuk. Tidak ada retry per job.
- Trigger manual dari UI mengambil lock di API (TTL 30 menit).

## Daftar job

Timeout = batas HTTP di runner (default 120 s). "Tulis" = tabel utama yang diubah. Durasi aktual **belum diukur**. Nilai Idempotensi adalah penilaian dari kode; "belum diverifikasi" berarti fungsinya belum dibaca rinci.

| Job | Jadwal default | Timeout (s) | Fungsi | Tulis | Eksternal | Idempotensi | Phase pindah |
|---|---|---:|---|---|---|---|---|
| hotspot_sync | `* * * * *` | 120 | `additional-jobs.ts:21` | hotspotVoucher, radacct | MikroTik, CoA | belum diverifikasi | 5 |
| pppoe_auto_isolir | `0 * * * *` | 120 | `auto-isolir.ts:20` | pppoeUser, rad* | MikroTik, CoA, WA, email | belum diverifikasi | 7 |
| agent_sales | `*/5` | 120 | `additional-jobs.ts:309` | agentSale | — | cek-lalu-buat | 7 |
| invoice_generate | `0 7 * * *` | 300 | `invoice-jobs.ts:33` | invoice | email, push | cek-lalu-buat, tanpa unique (R-13) | 7 |
| invoice_reminder | `0 * * * *` | 3300 | `invoice-jobs.ts:486` | — (log kirim) | WA, email | belum diverifikasi | 7 |
| invoice_status_update | `0 * * * *` | 120 | `invoice-jobs.ts:345` | invoice | WA, email | update bersyarat | 7 |
| invoice_auto_cancel | `0 6 * * *` | 120 | `invoice-jobs.ts:254` | invoice | — | update bersyarat | 7 |
| notification_check | `0 */6` | 180 | `notifications/dispatcher.service.ts` | notifikasi | push | belum diverifikasi | 5 |
| session_monitor | `*/15` | 180 | `additional-jobs.ts:384` | radacct | MikroTik | belum diverifikasi | 5 |
| disconnect_sessions | `*/5` | 120 | `invoice-jobs.ts:875` | — | MikroTik, CoA | aman diulang (disconnect) | 5 |
| auto_renewal | `0 8 * * *` | 180 | `invoice-jobs.ts:659` | pppoeUser, invoice, transaction, rad* | MikroTik, CoA, WA | **tidak aman** (R-12) | 7 |
| activity_log_cleanup | `0 2 * * *` | 120 | `api/cron/route.ts` | activityLog, notifikasi | — | aman | 5 |
| webhook_log_cleanup | `0 3 * * *` | 120 | `api/cron/route.ts` | webhookLog | — | aman | 5 |
| freeradius_health | `*/5` | 120 | `api/cron/route.ts` | — | `systemctl` | aman | 5 |
| pppoe_session_sync | `*/5` | 180 | `additional-jobs.ts:527` | radacct | MikroTik | belum diverifikasi | 5 |
| suspend_check | `0 * * * *` | 120 | `invoice-jobs.ts:919` | suspendRequest, pppoeUser, rad* | MikroTik, CoA | update bersyarat pada request | 7 |
| tracking_cleanup | `15 4 * * *` | 600 | `tracking.service.ts` | locationPing | — | aman | 5 |
| cron_history_cleanup | `0 4 * * *` | 120 | `api/cron/route.ts` | cron_history | — | aman | 5 |
| radius_sync_retry | `*/5` | 180 | `radius-sync-queue.service.ts:323` | radiusSyncQueue, rad* | — | belum diverifikasi | 5 |
| radius_reconciliation | `0 6 * * *` | 300 | `radius-reconciliation.service.ts:64`, `profile-sync-repair.service.ts:38` | rad* (repair) | MikroTik, CoA | belum diverifikasi | 5 |
| external_task_processor | `* * * * *` | 300 | `external-task-processor.service.ts:29` | external_task | MikroTik, WA, email, CoA | claim bersyarat; maks 20/run, 5 paralel (R-15) | 5 |
| financial_reconciliation | `0 5 * * *` | 120 | `financial-reconciliation.ts:45` | — (laporan) | — | aman (baca) | 7 |
| hotspot_voucher_sync | `*/5` | 120 | `hotspot-voucher.service.ts:773`, `hotspot-sync.service.ts:250` | hotspotVoucher | MikroTik | belum diverifikasi | 5 |
| olt_poll | `*/5` | 120 | `lib/olt/poller.ts:244` | networkOLT, metrik, log | SNMP, Telnet, SSH | sekuensial (R-20) | 2 |
| radpostauth_cleanup | `30 3 * * *` | 900 | `api/cron/route.ts` | radpostauth | — | aman, batch 10k | 5 |
| telegram_backup | `*/5` | 900 | `cron/telegram-backup.ts:48` | backupHistory | `mysqldump`, Telegram | belum diverifikasi | 5 |
| acs_alert | `*/3` | 120 | `lib/genieacs/acs-alert.ts:181` | — | GenieACS, alert | belum diverifikasi | 2 |
| auto_stop | `0 5 * * *` (default **mati**) | 180 | `auto-isolir.ts:247` | pppoeUser, rad* | MikroTik, CoA | efek tidak bisa dibatalkan | 7 |

## Timer lain di dalam proses backend

- `server/middleware/rate-limit.ts:46` pembersihan store memori.
- `server/services/sse-manager.service.ts:103` heartbeat SSE.
- `lib/timezone.ts` refresh timezone tiap 60 detik.
- Route trigger terpisah `/api/cron/{olt-poll,acs-alert,telegram}` adalah jalur kedua ke pekerjaan yang sama; cek apakah ada crontab OS di server yang memanggilnya.

## Aturan kepemilikan saat migrasi

Runner Node.js sudah memakai `cron_lock` (insert atomik pada primary key `jobKey`). Rust memakai tabel yang sama **dan** setiap job dipindahkan dengan menonaktifkannya di runner Node.js lewat flag yang eksplisit. Lock saja tidak cukup sebagai penentu kepemilikan, karena R-11. Menonaktifkan lewat `cronScheduleConfig.enabled` tidak bisa dipakai bila Rust membaca flag yang sama; perlu kolom atau env pemilik tersendiri.
