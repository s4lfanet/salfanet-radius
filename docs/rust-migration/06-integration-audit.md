# 06 — Integration Audit

Path relatif ke `backend/src/`.

## MikroTik RouterOS

- Library `node-routeros` (API 8728, API-SSL 8729 dengan `rejectUnauthorized: false`), dipakai di 21 file. Inti: `server/services/mikrotik/client.ts`.
- Timeout koneksi 10 s dipaksakan dengan `Promise.race`. Tidak ditemukan connection pool di client.
- Operasi: PPP secret, hotspot user/profile, active session, ARP, IP pool, setup VPN/RADIUS.
- Dua mode autentikasi per router (`router.authMode`): `local` (kelola PPP secret) dan `radius`.
- **Rust:** crate RouterOS pihak ketiga harus dievaluasi (login pasca-6.43, TLS, word encoding, timeout per perintah). Bila tidak ada yang memadai, protokol API cukup kecil untuk ditulis sendiri dengan test terhadap CHR. Belum diputuskan.

## FreeRADIUS

- Membaca tabel SQL langsung; `read_clients = no`, NAS di `clients.d/nas-from-db.conf` yang dihasilkan aplikasi.
- `rlm_rest` ke `localhost:3001` (lihat R-04).
- Aplikasi mengontrol service lewat shell: `systemctl` start/stop/restart/status, edit config, baca log (`app/api/freeradius/*`, `services/radius/freeradius.service.ts`). **Dedicated service user di PHASE 10 butuh aturan sudoers yang sempit.**

## CoA / Disconnect

- Memanggil biner `radclient` lewat shell, atribut ditulis ke `/tmp`, port 3799 (`services/radius/coa.service.ts`, `coa-handler.service.ts`).
- **Rust:** tetap panggil `radclient` tanpa shell (argumen array, secret lewat file) atau kirim paket dengan library RADIUS yang terawat. Mulai dengan `radclient`.

## OLT multi-vendor

- 5.839 baris di `lib/olt/`. Vendor: ZTE, Huawei, HiOSO, HSGQ, VSOL, BDCOM, FiberHome, Raisecom, C-Data, Dasan, plus `auto`.
- Transport: **SNMP lewat biner `snmpget`/`snmpwalk`** (`snmp.ts`, `pon-snmp.ts`), SSH `ssh2` (`ssh.ts`), Telnet dengan script shell yang dihasilkan (`telnet.ts`), HTTP untuk HiOSO (`hioso-web.ts`).
- Satu-satunya fixture/test vendor yang terlihat: `backend/tests/hsgq-g02id.test.ts`.
- **Rust:** mulai dengan tetap memanggil `snmpwalk` tanpa shell (paritas parsing); library SNMP native dipertimbangkan setelah ada fixture. Telnet/SSH vendor tetap di adapter Node.js sampai ada rekaman output per vendor.

## GenieACS

- NBI REST dengan basic auth; kredensial dari DB atau env (`lib/genieacs/api-client.ts`), timeout 30 s, maks 2 percobaan.
- `lib/genieacs/mongodb-client.ts` ada, tetapi **tidak diimpor di mana pun** pada `backend/src`. Driver MongoDB di Rust tidak diperlukan kecuali audit lanjutan menemukan pemakaian lain.

## WhatsApp (Baileys)

- Proses terpisah `backend/wa-service.js`, bind `127.0.0.1:4000`, endpoint `GET /status`, `GET /qr`, `POST /send`, `POST /restart`, tanpa auth (mengandalkan loopback).
- Selain Baileys, `services/notifications/whatsapp.service.ts` mendukung provider HTTP (Fonnte, Wablas, Kirimi, WAHA).
- **Dipertahankan.** Rust hanya menjadi klien HTTP.

## Telegram, Email, Push

- Telegram: webhook diverifikasi dengan secret token, fail-closed; bot di `notifications/telegram-bot.service.ts`.
- Email: `nodemailer` SMTP (`notifications/email.service.ts`, 1.241 baris termasuk template).
- FCM: `firebase-admin`, kredensial disimpan lewat `firebase-config.service.ts`. Web Push VAPID: `web-push`. Fallback tanpa Firebase: APK pelanggan polling `customerAppNotice`.
- SSE: `sse-manager.service.ts` menyimpan koneksi di memori; endpoint SSE harus dipindah bersama sumber event-nya.

## Payment gateway

Webhook tunggal `app/api/payment/webhook/route.ts` (447 baris), settlement di `services/payment/order-settlement.service.ts`.

| Gateway | Verifikasi callback | Catatan |
|---|---|---|
| Midtrans | SHA-512(orderId + status_code + gross_amount + serverKey), timing-safe | SDK `midtrans-client` |
| Xendit | Token statis `x-callback-token`, timing-safe | Dua bentuk payload |
| Duitku | MD5(merchantCode + amount + orderId + apiKey) | Format ditentukan gateway |
| Tripay | HMAC-SHA256 body mentah | Rust harus memverifikasi byte mentah |
| QRIS Mandiri | HMAC-SHA256 `device_key\|amount\|timestamp\|nonce` | Listener Android; nonce di memori (R-16) |

Idempotensi saat ini: cek `webhookLog` sukses, `paymentAttempt` (updateMany bersyarat), dan `invoice` `status != PAID`. Lihat R-02.

## Transactional outbox yang sudah ada

`external_task` (`services/external-task.service.ts`) sudah berupa outbox dengan backoff 30 s → 30 mnt dan status `DEAD`. Pemakai enqueue hanya `pppoe.service.ts`. **Side effect pembayaran tidak lewat outbox**; dijalankan best-effort setelah commit. Rust sebaiknya memperluas tabel ini, bukan membuat antrean baru.

## Perintah sistem lain

`child_process` dipakai di 32 file: VPN (WireGuard, L2TP, PPTP, SSTP), `iptables`/`ip route`, Cloudflare Tunnel, backup `mysqldump`/restore, build APK, updater. Modul-modul ini membutuhkan hak istimewa tinggi dan sebaiknya dimigrasikan paling akhir.

## Bottleneck yang terlihat dari kode

Ini hipotesis dari struktur kode, bukan hasil profiling.

1. OLT dipoll satu per satu, dan tiap OID men-spawn proses (`lib/olt/poller.ts:244`, `snmp.ts`).
2. Cron berjalan di dalam proses API yang sama, sehingga job berat bersaing dengan request.
3. Beberapa query berurutan per request hanya untuk otorisasi.
4. Loop per pelanggan dengan query dan transaksi masing-masing di job billing.
5. Pool Prisma 10 koneksi dipakai bersama API dan job.
6. Memori: PM2 membatasi backend di 768 MB dan komentar di `deploy/ecosystem.config.js` mencatat restart berulang pada batas 400 MB.
