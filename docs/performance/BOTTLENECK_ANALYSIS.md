# Bottleneck (Phase 4) — hipotesis dari kode, belum terukur

Tidak ada staging/baseline (Phase 3), jadi **tidak ada angka CPU/RAM/latensi** di sini. Semua temuan berupa dugaan beralasan dari kode; dampak harus dikonfirmasi dengan pengukuran sebelum diubah.

| # | Temuan | Bukti | Tingkat (dugaan) | Risiko ubah | Rollback |
|---|---|---|---|---|---|
| 1 | Koneksi MikroTik dibuka-tutup per operasi, tidak dipool | ±32 `new RouterOSAPI` tersebar (mis. `ppp-secret.service.ts` 4×, `arp-hotspot.service.ts` 3×, `active-sessions.service.ts` 2×); `client.ts` punya `connect()`/`disconnect()` per pemakaian | Medium–High (di router banyak, job 1–5 menit) | Sedang: perilaku router/timeout | Feature flag, kembali ke koneksi per-request |
| 2 | `PrismaClient` kedua dibuat sendiri | `backend/src/server/services/radius/freeradius.service.ts:11` `new PrismaClient()` di samping singleton `server/db/client.ts` → pool MySQL ganda | Medium | Rendah (impor singleton) | Revert satu baris |
| 3 | Banyak job sering berjalan serentak di menit kelipatan 5 | 12 job `* * * * *`/`*/2..*/5` (hotspot_sync, external_task_processor, pppoe_session_sync, hotspot_voucher_sync, olt_poll, freeradius_health, disconnect_sessions, radius_sync_retry, telegram_backup, agent_sales, acs_alert, network_incidents) | Medium (lonjakan, belum terukur) | Rendah: ubah offset menit di pengaturan jadwal | Kembalikan jadwal |
| 4 | `radacct` punya 10 indeks, beberapa kemungkinan redundan | `schema.prisma` model `radacct`: indeks tunggal `username`, `acctstoptime` ditambah komposit `(username, acctstoptime)` dan `(acctstoptime, acctupdatetime)` | Medium (biaya tulis tiap accounting) | **Tinggi** (menghapus indeks perlu persetujuan dan EXPLAIN) | Buat ulang indeks |
| 5 | Log berisik: 1.518 `console.*` di `backend/src` | grep; logger terstruktur baru dipakai di jalur payment/RADIUS (#267) | Low–Medium | Rendah | Revert |
| 6 | 657 pemanggilan `findMany`; belum diperiksa mana yang tanpa `take`/proyeksi | grep | Tidak diketahui | - | - |
| 7 | 42 `setInterval` di frontend (8 berinterval 30 dtk), kemungkinan request ganda antar komponen | grep `frontend/src` | Low–Medium (belum diukur) | Rendah | Revert |
| 8 | Batas memori backend 768M vs heap 350 MB | `ecosystem.config.js` (komentar menyebut pernah OOM-kill di 400M) | Info | - | - |

## Yang diperiksa dan ternyata baik
- Overlap cron: guard in-process + kunci DB atomik TTL + heartbeat (`cron-lock.service.ts`).
- Cache Map in-memory yang saya temukan punya pembersihan (`nonceCache` dibersihkan saat akses; `metaCache` diganti per path). Tidak ditemukan cache tanpa batas yang jelas, tapi belum diaudit seluruhnya.
- Redis: TTL, tidak meng-cache data real-time, degradasi mulus bila Redis mati.
- Prisma `connection_limit=10&pool_timeout=20` ada di `.env.example`.

## Belum diaudit (butuh akses/pengukuran)
Kueri lambat dan EXPLAIN (butuh MySQL staging), polling OLT/SNMP dan concurrency per-OLT, GenieACS (pagination/proyeksi), FreeRADIUS (latensi auth, pool SQL, pertumbuhan radacct), kebocoran memori, ukuran bundle frontend, ukuran respons JSON.
