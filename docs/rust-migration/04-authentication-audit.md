# 04 — Authentication & Permission Audit

## Mekanisme per aktor

| Aktor | Login | Kredensial yang dibawa | Masa berlaku | Revokasi | Konsumen |
|---|---|---|---|---|---|
| Admin / staff | `/api/admin/auth/pre-login` → NextAuth `/api/auth/callback/credentials` (frontend) → backend `/api/admin/auth/verify` atau `verify-2fa` | Cookie `next-auth.session-token`, **JWE** | 30 hari, diperbarui tiap jam | Dicek `isActive` hanya pada jalur `verifyAuth` | Web, APK admin (cookie jar + CSRF) |
| Teknisi | `/api/technician/auth/login` | Cookie `technician-token`, JWT HS256 | 7 hari | Dicek `isActive` tiap request | Web, APK teknisi |
| Kolektor | `/api/collector/auth/login` | Cookie `collector-token`, JWT HS256 (secret sama dengan teknisi) | 7 hari | Dicek `isActive` + role tiap request | Web, APK kolektor |
| Agen | `/api/agent/login` → `verify-otp` | `Authorization: Bearer`, JWT HS256 | 7 hari | `sessionVersion` di DB (fail-open, R-14) | Web, APK agen |
| Pelanggan | `/api/customer/auth/login` → `send-otp` → `verify-otp` | `Bearer` token **opaque** di tabel `customerSession` | 7 hari (30 hari pada `/api/customer/login`) | Hapus baris | Web, APK pelanggan |
| Cron runner | — | Header `x-cron-secret` (dibanding timing-safe) | — | Ganti env | Internal |
| Cron lama | — | Header `x-cron-key` = `CRON_API_KEY` | — | Ganti env | `agent/record-sales` |
| FreeRADIUS | — | Tanpa secret; diizinkan bila semua alamat forwarded adalah loopback | — | — | `/api/radius/{authorize,post-auth,accounting}` |
| Gateway | — | Signature/token per provider, lihat [06](06-integration-audit.md) | — | — | `/api/payment/webhook` |

```mermaid
sequenceDiagram
    participant C as Browser / APK admin
    participant F as Frontend :3000 (NextAuth)
    participant B as Backend :3001
    participant D as MySQL
    C->>B: POST /api/admin/auth/pre-login
    B->>D: cek password, buat token 2FA bila aktif
    C->>F: POST /api/auth/callback/credentials
    F->>B: POST /api/admin/auth/verify (atau verify-2fa)
    B->>D: bcrypt compare, TOTP
    B-->>F: id, username, role
    F-->>C: Set-Cookie session token (JWE)
    C->>B: request API + cookie
    B->>B: getServerSession / getToken
    B->>D: cek permission
```

## Token NextAuth bukan JWT biasa

NextAuth v4 (`session.strategy: 'jwt'`) menghasilkan **JWE** (`alg: dir`, `enc: A256GCM`) dengan kunci turunan HKDF-SHA256 dari `NEXTAUTH_SECRET`. Crate `jsonwebtoken` tidak bisa memverifikasinya.

Rencana untuk Rust:
1. Dekripsi JWE dengan crate JOSE yang terawat atau `hkdf` + `aes-gcm`. Parameter HKDF diambil dari source `next-auth` versi yang terkunci di `pnpm-lock.yaml`, bukan dari ingatan.
2. Test vektor: token dibuat NextAuth, diverifikasi Rust, termasuk kasus kedaluwarsa dan rusak.
3. Nama cookie berbeda saat HTTPS (`__Secure-next-auth.session-token`) dan cookie besar bisa dipecah (`.0`, `.1`).
4. Rust hanya **memverifikasi**; penerbitan tetap di NextAuth.

## Password

- bcrypt (`bcryptjs`) untuk admin_user. Crate `bcrypt` kompatibel dengan hash `$2a$`/`$2b$`; verifikasi dengan fixture.
- 2FA TOTP SHA1, 6 digit, periode 30 detik, window ±1.
- Password PPPoE dan voucher disimpan sebagai atribut RADIUS di `radcheck` (diperlukan untuk CHAP/MSCHAP); jangan diubah.

## RBAC

Sumber: `server/auth/permissions.ts`, `server/middleware/api-auth.ts`, `prisma/seeds/permissions.ts`.

1. `SUPER_ADMIN` selalu lolos.
2. Jika pengguna punya `userPermission` sendiri, itu **menggantikan** template role.
3. Jika tidak, dipakai `rolePermission` untuk role-nya.
4. Permission nonaktif diabaikan.
5. Pada pemanggilan pertama per proses, `ensurePermissionsSynced()` menulis permission baru ke DB. Selama koeksistensi, tetap Node.js yang melakukannya.

Role staff yang disebut kode: `SUPER_ADMIN`, `FINANCE`, `CUSTOMER_SERVICE`, `TECHNICIAN`, `MARKETING`, `COLLECTOR`; enum lengkap `AdminRole` ada di [03 Lampiran B](03-database-audit.md).

Satu request ber-permission menjalankan beberapa query berurutan (sesi, `isSuperAdmin`, user + permission, template role). Rust dapat menggabungkannya menjadi satu query **tanpa cache**, sehingga pencabutan akses tetap berlaku seketika.

## Isolasi tenant

Tidak ditemukan konsep multi-tenant: satu instalasi satu perusahaan (`company.findFirst()`). Yang ada adalah pembatasan area/router untuk kolektor (`server/auth/collector-scope.ts`) dan area teknisi (`services/technician-area.service.ts`). Keduanya harus ikut dimigrasikan sebagai bagian otorisasi.

## Endpoint tanpa auth terdeteksi (51)

| Golongan | Endpoint | Penilaian |
|---|---|---|
| Alur login | `admin/auth/{pre-login,verify,verify-2fa,logout-log}`, `agent/login`, `customer/auth/{login,send-otp,logout}`, `customer/auth/bypass-login`, `customer/login` | Wajar, kecuali R-01 dan R-06 |
| Katalog publik | `public/*`, `company/info`, `settings/company`, `evoucher/profiles`, `push/vapid-public-key`, `pwa/icon`, `uploads/{banners,logos}`, `health*`, `agent/deposit/payment-methods`, `customer/payment-methods`, `admin/olt/model-profiles` | Disengaja |
| Berbasis token tautan | `pay/[token]`, `pay/manual`, `invoices/{check,by-token}`, `evoucher/order/[token]`, `payment/{create,qris-status}` | Token acak adalah kredensialnya; pertahankan entropi |
| Form publik | `registrations`, `public/upload-registration`, `upload/payment-proof`, `evoucher/purchase` | Perlu rate limit dan validasi file (payment-proof sudah memeriksa magic byte) |
| Verifikasi webhook (GET) | `payment/{webhook,qris-notify}`, `telegram/webhook`, `whatsapp/webhook` | Wajar |
| Perlu tindakan | `pppoe/users/check-isolation` (R-07), `hotspot/vouchers/validate`, `whatsapp/webhook` POST, `payment/check-order` (R-19), `permissions/role/[role]` (R-23) | Lihat [10](10-security-risk-register.md) |
| Tidak berbahaya | `customer/profile` PATCH selalu 403 | — |

Penggolongan "disengaja" untuk katalog publik didasarkan pada URL dan hasil deteksi; isi response-nya belum diperiksa satu per satu.
