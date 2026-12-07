# 01 — Current Architecture Audit

Acuan: `s4lfanet/salfanet-radius`, branch `master`, commit `c8d1f0f0ef1fc2e8681a9a92f7668d1fd69fdfc0` (2026-12-07), versi `5.51.0`. Branch kerja: `feature/rust-backend-migration`.

## Topologi

```mermaid
flowchart LR
    subgraph Klien
      W[Browser]
      A["5 APK Flutter<br/>admin, customer, agent,<br/>technician, collector"]
    end
    N[Nginx]
    F["salfanet-frontend :3000<br/>Next.js UI + NextAuth"]
    B["salfanet-backend :3001<br/>Next.js API + Prisma"]
    C["salfanet-cron<br/>node-cron"]
    WA["salfanet-wa :4000<br/>Baileys"]
    FR[FreeRADIUS]
    DB[(MySQL / MariaDB)]
    RD[(Redis, opsional)]
    MT[MikroTik]
    OLT[OLT]
    ACS[GenieACS]
    PG[Payment gateway]

    W --> N
    A --> N
    N -- "/api/auth/*" --> F
    N -- "/api/*" --> B
    N -- "lainnya" --> F
    F -- "verify login" --> B
    C -- "POST /api/cron" --> B
    C --> DB
    B --> DB
    B --> RD
    B --> WA
    B --> MT
    B --> OLT
    B --> ACS
    B <--> PG
    FR --> DB
    FR -- "rlm_rest" --> B
    MT -- "RADIUS 1812/1813" --> FR
    B -- "CoA 3799" --> MT
```

## Komponen

| Bagian | Isi |
|---|---|
| `backend/` | Next.js 16 (API saja), Prisma 6, 550 file route, ±123 ribu baris di `src/` |
| `frontend/` | Next.js UI, NextAuth; tidak mengakses DB langsung. Juga memuat `vps-install/` (installer, updater) dan `production/` |
| `mobile/` | 5 aplikasi Flutter + `shared_ui` |
| `packages/shared-types` | Tipe bersama TypeScript |
| `deploy/` | PM2, Nginx, script FreeRADIUS |
| `.github/workflows` | Build APK, build check frontend, sinkron changelog |

## Sebaran kode backend

| Area | Baris |
|---|---:|
| `app/api` (handler route) | 81.099 |
| `server/services` | 23.010 |
| `lib/olt` | 5.839 |
| `server/services/notifications` | 4.933 |
| `server/services/payment` + `billing` | 3.378 |
| `server/services/mikrotik` | 3.304 |
| `server/cron` | 2.856 |
| `server/services/radius` | 2.835 |
| `lib/genieacs` | 1.940 |

Dua pertiga kode berada langsung di handler route. Lapisan `server/db/repositories` hanya ±400 baris dan `features/` sebagian besar skema. Business logic harus diekstrak per endpoint, bukan diterjemahkan per lapisan.

## Proses dan sumber daya (PM2, `deploy/ecosystem.config.js`)

| Proses | Heap maks | Restart di |
|---|---:|---:|
| frontend | 400 MB | 450 MB |
| backend | 350 MB | 768 MB |
| cron | 120 MB | 150 MB |
| wa | 180 MB | 200 MB |

Ini batas konfigurasi, **bukan** pemakaian terukur.

## Middleware backend

`backend/src/proxy.ts`: routing subdomain, blokir path scanner, rate limit login di memori, redirect IP terisolir, proteksi halaman `/admin`, security header. Matcher-nya mengecualikan `/api` kecuali `/api/auth/callback`, yang oleh Nginx diarahkan ke frontend. Header CORS `/api/*` di `next.config.ts`: `Access-Control-Allow-Origin: *`, `Cache-Control: no-store`. Rust harus meniru header yang memang diterima klien.

## Penyimpanan di luar database

Upload di `/var/data/salfanet/uploads` (disajikan Nginx), sesi Baileys di `/var/data/salfanet/baileys_auth`, backup SQL, konfigurasi FreeRADIUS dan VPN yang ditulis aplikasi, serta state di memori proses (rate limit, nonce QRIS, SSE, cache timezone).

## Deployment

Installer dan updater berbasis Bash; build dilakukan di server (`pnpm install`, `next build`), skema diterapkan dengan `prisma db push` (R-03). Installer memuat deteksi OS di `common.sh`; dukungan eksplisit Debian 12 dan 13 **belum diverifikasi**.

## Dependency map antar domain

```mermaid
flowchart TD
    AUTH[auth + RBAC] --> ALL[semua domain]
    CUST[pelanggan PPPoE] --> RAD[RADIUS sync]
    CUST --> MTK[MikroTik]
    BILL[billing] --> CUST
    PAY[payment] --> BILL
    PAY --> LEDGER[keuangan]
    PAY --> RAD
    PAY --> MTK
    PAY --> NOTIF[notifikasi]
    HOT[hotspot voucher] --> RAD
    HOT --> MTK
    HOT --> AGENT[agen]
    AGENT --> LEDGER
    OPS[teknisi, tiket, absensi, gaji] --> NOTIF
    OPS --> LEDGER
    NET[monitoring OLT, ACS, sesi] --> MTK
```

Billing, payment, RADIUS, dan MikroTik saling terkait erat; monitoring jaringan relatif berdiri sendiri, sehingga cocok dipindah lebih dulu.
