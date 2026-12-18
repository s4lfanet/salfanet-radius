# 07 — Rust Target Architecture

Rancangan awal. Belum ada kode Rust.

## Layanan

Dua biner, bukan tiga: **`salfanet-api`** dan **`salfanet-worker`** (scheduler di dalam worker). Alasan: scheduler hanya mendaftarkan 28 jadwal dan memasukkan pekerjaan; memisahkannya menambah proses dan titik gagal tanpa manfaat pada VPS kecil.

```mermaid
flowchart LR
    N[Nginx] --> F[Next.js :3000]
    N -->|endpoint belum pindah| L[Node API :3001]
    N -->|endpoint sudah pindah| R["salfanet-api :3002"]
    R --> DB[(MySQL)]
    L --> DB
    W["salfanet-worker<br/>scheduler + executor"] --> DB
    W --> MT[MikroTik / CoA]
    W --> OLT[OLT]
    W --> ACS[GenieACS]
    W --> WA[Baileys :4000]
    R --> RD[(Redis opsional)]
    FR[FreeRADIUS] --> DB
```

## Workspace

Mulai dengan sedikit crate, pisahkan hanya bila ada alasan (waktu kompilasi atau batas dependensi). Usulan 22 crate pada rancangan awal terlalu rapuh terhadap dependensi melingkar, mengingat keterkaitan billing, RADIUS, dan MikroTik.

```text
backend-rust/
├── Cargo.toml
├── rust-toolchain.toml
├── apps/
│   ├── api/            # router Axum, extractor auth, handler tipis
│   └── worker/         # scheduler + job executor
├── crates/
│   ├── core/           # tipe domain: Rupiah, UtcTime, NasLocalTime, ID, error
│   ├── platform/       # config, pool SQLx, redis, logging, metrics
│   ├── auth/           # JWE NextAuth, JWT, sesi opaque, RBAC
│   ├── domain/         # modul: customer, billing, payment, finance, hotspot, ops
│   └── integrations/   # modul: mikrotik, radius, olt, genieacs, notify, gateway
└── tests/              # contract test terhadap backend lama
```

Arah dependensi: `apps → domain → integrations/platform → core`. `integrations` tidak bergantung pada `domain`. Tidak ada `migrations/` selama Prisma menjadi pemilik skema.

## Lapisan request

```mermaid
flowchart TD
    A[request] --> B[request id, trace, timeout, body limit]
    B --> C[rate limit dengan IP proxy tepercaya]
    C --> D[extractor auth per jenis aktor]
    D --> E[permission + cakupan area]
    E --> F[validasi input]
    F --> G[service domain]
    G --> H[query SQLx di modul domain]
    H --> I[response kompatibel dengan bentuk lama]
```

Response lama tidak seragam (`{success, error}`, `{error}`, `{success, message}`), jadi **tidak** dipakai satu amplop standar; tiap endpoint mengikuti bentuk aslinya, dibuktikan contract test. Handler tanpa `requirePermission` yang cocok harus menyatakan alasannya secara eksplisit di router.

## Pembayaran dan outbox

```mermaid
sequenceDiagram
    participant G as Gateway
    participant A as salfanet-api
    participant D as MySQL
    participant W as salfanet-worker
    participant N as MikroTik / RADIUS
    G->>A: webhook
    A->>A: verifikasi signature atas byte mentah
    A->>D: BEGIN
    A->>D: kunci invoice, cek referensi, nominal, status
    A->>D: attempt, invoice, payment, ledger, expiry
    A->>D: insert external_task
    A->>D: COMMIT
    A-->>G: 200
    W->>D: klaim task dengan lease
    W->>N: reaktivasi
    W->>N: verifikasi keadaan nyata
    W->>D: sukses, atau retry dengan backoff
```

Bila MikroTik offline, pembayaran tetap tercatat dan task tetap `PENDING`.

## Antrean

Perluas tabel `external_task` yang sudah ada (tambah lease, prioritas) lewat `schema.prisma`. MySQL-backed; klaim dengan `SELECT ... FOR UPDATE SKIP LOCKED` bila versi MariaDB/MySQL di server mendukung (**harus dicek**), jika tidak dengan update bersyarat seperti sekarang. Redis tidak dipakai untuk antrean.

## Library

Axum, Tokio, Tower/tower-http, SQLx (MySQL), Serde, validator, reqwest, redis, tracing, rust_decimal, utoipa, thiserror (library), anyhow (hanya di `apps/`), bcrypt, TOTP, JOSE/AES-GCM untuk JWE. Versi dikunci di PHASE 1 setelah dicek ke dokumentasi resmi. MongoDB tidak dimasukkan (lihat [06](06-integration-audit.md#genieacs)).

SQLx: query macro `query!` butuh database saat build atau cache `.sqlx/`; cache ikut di-commit dan CI membangun dengan `SQLX_OFFLINE=true`.
