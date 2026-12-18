# 10 — Security & Risk Register

Temuan dari pembacaan source code pada commit `c8d1f0f0`. **Belum ada yang diuji dengan menjalankan aplikasi**; kolom Bukti menyatakan apa yang dibaca. Pembaruan: R-01, R-02, dan R-26 sudah direproduksi pada backend yang berjalan di lokal dan diperbaiki di branch ini (`compat/legacy-fixes.mjs`). **Belum di-push atau dirilis**, jadi instalasi produksi masih terdampak.

> Dokumen ini memuat detail celah pada aplikasi yang bisa saja sedang berjalan di produksi. Jangan dipublikasikan sebelum diperbaiki.

Kolom **Aksi**: `HOTFIX` = sebaiknya diperbaiki di backend Node.js sekarang, tanpa menunggu Rust. `DESAIN` = harus diselesaikan dalam rancangan Rust.

Semua path relatif ke `backend/src/` kecuali disebut lain.

## CRITICAL

| ID | Temuan | Bukti | Dampak | Aksi |
|---|---|---|---|---|
| R-01 | `POST /api/customer/login` menerbitkan token 30 hari hanya dari nomor HP atau Customer ID. Setelan OTP tidak diperiksa. | `app/api/customer/login/route.ts` | Siapa pun yang tahu nomor HP pelanggan bisa masuk ke akunnya, dan sesi lama pelanggan dihapus. Tidak ditemukan pemakai di web maupun Flutter saat ini. | **DIPERBAIKI (lokal, belum dirilis)**: endpoint menolak selama OTP aktif. Bila OTP dimatikan, perilakunya tetap seperti R-06. |
| R-02 | `settlePaymentAttempt` menandai attempt `PAID` **di luar** transaksi invoice. Bila transaksi invoice gagal atau proses mati, retry webhook mendapat `already_paid` lalu berhenti. Log webhook juga ditulis `success: true` sebelum settlement. | `server/services/payment/invoice-payment.service.ts:102`, `payment-attempt.service.ts:83`, `app/api/payment/webhook/route.ts` | Uang diterima gateway, invoice tidak pernah lunas, pelanggan tetap terisolir. | **DIPERBAIKI (lokal, belum dirilis)**: attempt dan invoice satu transaksi; log webhook sukses hanya setelah selesai; bayar lewat tautan lama diterima. Ledger di luar transaksi masih terbuka (R-13). |
| R-03 | Updater dan installer menjalankan `prisma db push --accept-data-loss`; tidak ada riwayat migration. | `frontend/vps-install/updater.sh:394,734`, `install-app.sh:379`, `deploy/deploy.sh:86` | Perubahan skema bisa menghapus data; tabel milik Rust di luar `schema.prisma` bisa di-drop. | DESAIN + perbaikan updater sebelum PHASE 5. |
| R-04 | FreeRADIUS memanggil backend (`rlm_rest`) pada authorize, post-auth, accounting. Komentar config menganggap `-rest` non-fatal, padahal pada FreeRADIUS 3 awalan `-` hanya mengabaikan modul yang tidak terkonfigurasi; return code `fail` tidak di-override. | `backend/freeradius-config/sites-enabled/default:27,57,77`, `mods-available/rest` | Kemungkinan **login baru ditolak** setiap kali port 3001 mati atau restart. Bertentangan dengan syarat independensi FreeRADIUS. | **Wajib diuji di staging** (matikan backend, jalankan `radtest`). Bila terbukti: override `fail = ok` per section. |
| R-05 | Dua konvensi waktu (UTC dan lokal) dalam satu database; default session timezone SQLx berbeda. | [03](03-database-audit.md#temuan) D-1 | Tanggal tagihan, expiry, dan laporan bergeser 7 jam bila Rust salah konvensi. | DESAIN, dibuktikan di PHASE 1. |

R-04 diberi CRITICAL berdasarkan semantik FreeRADIUS, bukan hasil uji. Turunkan bila uji staging menunjukkan sebaliknya.
| R-28 | Pada RouterOS 7.18+, balasan `!empty` membuat `node-routeros` melempar exception tak tertangkap dan perintah tidak pernah selesai. Daftar dan detail pelanggan tidak menjawab (>90 s) bila satu router yang dipoll tidak punya sesi PPP aktif. Direproduksi dengan CHR 7.25.2. | `node-routeros` 1.6.9 `Channel.processPacket`; `server/services/mikrotik/*` | Halaman pelanggan mati di web dan APK; operasi MikroTik lain dengan hasil kosong ikut menggantung. | **DIPERBAIKI (lokal, belum dirilis)**: `server/services/mikrotik/empty-reply.ts`, diverifikasi pada build produksi. |

## HIGH

| ID | Temuan | Bukti | Dampak | Aksi |
|---|---|---|---|---|
| R-06 | Login pelanggan dan agen cukup nomor HP bila OTP dimatikan; default OTP pelanggan `false`. | `app/api/customer/auth/login/route.ts`, `customer/auth/bypass-login`, `agent/login` | Pengambilalihan akun pada instalasi default. | Keputusan pemilik produk. |
| R-07 | `GET /api/pppoe/users/check-isolation` publik; dengan username atau IP mengembalikan nama, HP, email, alamat, dan token pembayaran. | `app/api/pppoe/users/check-isolation/route.ts` | Pengumpulan data pribadi pelanggan. | HOTFIX: batasi ke IP pool isolir, kurangi field. |
| R-08 | Input yang bisa diatur admin diinterpolasi ke perintah shell: `ipAddress`/`snmpCommunity` OLT, secret dan host CoA, token Cloudflare. | `lib/olt/snmp.ts:40,77`, `server/services/radius/coa.service.ts:78`, `app/api/admin/cloudflare-tunnel/route.ts:290` | Command injection oleh pemegang permission terkait. | HOTFIX: `execFile` dengan array argumen + validasi. DESAIN: tanpa shell. |
| R-09 | Beberapa route hanya memeriksa "sudah login", tanpa permission atau role. Akun admin_user role apa pun bisa mendapat sesi NextAuth. | `app/api/radius/coa`, `pppoe/customers/export` (memuat No. KTP), `hotspot/voucher/cleanup-mikrotik` | Role rendah bisa memutus sesi atau mengekspor data pribadi. | HOTFIX. |
| R-10 | Rate limiter mempercayai `CF-Connecting-IP`, dan nginx meneruskan nilai dari klien apa adanya. | `server/middleware/rate-limit.ts` (`getClientIp`), `deploy/nginx/salfanet.conf` | Rate limit login/OTP bisa dilewati bila tidak di belakang Cloudflare. Nilai `127.0.0.1` bahkan melewati limit sepenuhnya. | HOTFIX: percayai header hanya dari proxy tepercaya. |
| R-11 | Lock cron dipegang runner; API tidak mengambil lock untuk panggilan ber-secret. Saat HTTP timeout, lock dilepas walau job masih berjalan. | `backend/cron-runner.ts` (`runJob`, `triggerOnce`), `app/api/cron/route.ts` | Job yang sama berjalan ganda. | DESAIN: lock dipegang pelaksana. |
| R-12 | `auto_renewal` hanya mensyaratkan saldo cukup (bukan expiry belum diperpanjang), dan menandai **semua** invoice belum lunas sebagai `PAID` untuk satu kali potongan. | `server/cron/invoice-jobs.ts:659-780` | Potong saldo ganda bila tumpang tindih; tunggakan terhapus. | Konfirmasi aturan bisnis, lalu HOTFIX. |
| R-13 | Dedup invoice dan ledger tidak didukung constraint unik; ledger gateway ditulis di luar transaksi pembayaran. | [03](03-database-audit.md#temuan) D-4 | Invoice/ledger ganda atau ledger hilang. | DESAIN. |
| R-14 | Verifikasi token agen fail-open: bila query DB gagal, pemeriksaan revokasi dilewati. | `server/auth/agent-jwt.ts` | Token yang sudah dicabut diterima. | HOTFIX. |
| R-15 | Task `external_task` yang tertinggal di `PROCESSING` tidak pernah dipulihkan; enqueue ulang mereset task yang sedang diproses. | `server/services/external-task.service.ts` | Sinkronisasi MikroTik/RADIUS hilang diam-diam atau dobel. | DESAIN: lease + reclaim. |
| R-26 | Menonaktifkan admin tidak mencabut aksesnya: `requirePermission` hanya memeriksa token sesi (berlaku 30 hari), tidak `isActive`. Ditemukan saat Phase 1. | `server/middleware/api-auth.ts` (`checkAuth`), `server/auth/config.ts` | Staf yang sudah dinonaktifkan tetap bisa memakai endpoint ber-permission. | **DIPERBAIKI (lokal, belum dirilis)**: `getActiveSession` memeriksa `isActive` dan role dari database. |
| R-27 | Setelah transaksi interaktif Prisma melewati batas waktu, sebagian query berikutnya gagal dengan "Inconsistent column data" (nilai dari tabel lain), berulang sampai proses direstart. Teramati pada kode asli di lokal (`next dev`, Prisma 6.19.3, MariaDB 10.11); akar masalah belum diselidiki. | `backend-rust/compat/legacy-fixes.mjs` (versi awal memaksa timeout) | Kontensi lock di produksi bisa membuat webhook dan API gagal beruntun. | Selidiki sebelum rilis; uji pada build produksi. |

## MEDIUM

| ID | Temuan | Bukti |
|---|---|---|
| R-16 | Anti-replay nonce QRIS disimpan di memori proses; hilang saat restart dan tidak terbagi antar dua backend. | `lib/qris-signature.ts:80` |
| R-17 | Build backend mengabaikan error TypeScript; tidak ada CI maupun script `test` untuk backend, walau ada 22 file test. | `backend/next.config.ts`, `backend/package.json`, `.github/workflows/` |
| R-18 | Secret fallback hardcoded bila `NODE_ENV` bukan production; `JWT_SECRET` dan `AGENT_JWT_SECRET` jatuh ke `NEXTAUTH_SECRET`. | `server/auth/config.ts`, `technician-secret.ts`, `agent-jwt.ts` |
| R-19 | Endpoint publik yang mengubah atau membuka data: validasi voucher massal, webhook WhatsApp tanpa verifikasi, `check-order` mengembalikan nama dan HP. | `app/api/hotspot/vouchers/validate`, `whatsapp/webhook`, `payment/check-order` |
| R-20 | Polling OLT sekuensial; satu OLT lambat menahan semua. | `lib/olt/poller.ts:244-258` |
| R-21 | Updater memakai `git reset --hard` di server. | `frontend/vps-install/updater.sh:323` |

## LOW

| ID | Temuan | Bukti |
|---|---|---|
| R-22 | `REDIS_URL` diabaikan karena presedensi operator (`a \|\| b ? x : y`). | `server/middleware/rate-limit.ts`, `server/cache/redis.ts:23` |
| R-23 | Template permission per role bisa dibaca tanpa login. | `app/api/permissions/role/[role]` |
| R-24 | Komentar "WIB-as-UTC" bertentangan dengan dokumentasi UTC, rawan menyesatkan. | `server/cron/jobs.ts`, `lib/timezone.ts` |
| R-25 | Sebagian signature webhook Midtrans ikut ditulis ke log. | `app/api/payment/webhook/route.ts:126` |

## Risiko proyek migrasi

| Risiko | Level | Mitigasi |
|---|---|---|
| Sekitar 81 ribu dari 123 ribu baris logika ada di file route, tercampur query dan side effect | HIGH | Characterization test per endpoint sebelum porting |
| Tidak ada staging, MySQL, atau perangkat nyata di mesin pengembangan | HIGH | Sediakan staging sebelum PHASE 2 |
| Upstream aktif (rilis harian) sehingga paritas bergeser | HIGH | Catat commit acuan, tinjau diff `backend/` per phase |
| Dukungan OLT multi-vendor sulit diverifikasi tanpa perangkat | HIGH | Rekam output asli per vendor sebagai fixture; adapter Node sementara |
| Perilaku lama yang cacat ikut ditiru Rust | MEDIUM | Putuskan per temuan: tiru atau perbaiki, catat di [17](17-architecture-decisions.md) |

## Belum diaudit

IDOR per endpoint (termasuk 48 endpoint sesi pelanggan), XSS di template HTML isolir, path traversal pada upload/backup/restore, SSRF pada URL yang bisa diatur admin, dan keamanan APK.
