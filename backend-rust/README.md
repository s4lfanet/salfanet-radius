# Salfanet backend (Rust)

Fondasi dan delapan endpoint baca. Belum ada trafik yang dialihkan; backend Node.js tetap melayani semuanya. Status dan rencana ada di [docs/rust-migration](../docs/rust-migration/15-implementation-progress.md).

## Isi

| Path | Fungsi |
|---|---|
| `apps/api` | Server Axum, bind loopback (default `127.0.0.1:3002`) |
| `crates/platform` | Konfigurasi env, pool MySQL, logging |
| `crates/auth` | Verifikasi token yang diterbitkan backend lama, dan permission |
| `crates/domain` | Query dan bentuk response |
| `crates/integrations` | Klien RouterOS API |
| `compat/` | Membuat token dan data dengan library backend lama untuk diuji Rust |

## Konfigurasi

`DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL` wajib; `JWT_SECRET`, `AGENT_JWT_SECRET`, `RUST_API_BIND`, `RUST_LOG` opsional. Nama dan urutan fallback sama dengan `backend/.env`.

## Endpoint yang menggantikan backend lama

`GET /api/pppoe/areas`, `/api/pppoe/profiles`, `/api/hotspot/profiles`, `/api/network/routers`, `/api/pppoe/installers`, `/api/invoices`, `/api/pppoe/users`, `/api/pppoe/users/{id}`. Saat cutover, Nginx hanya mengalihkan method GET, dan **tidak** meneruskan path statis di bawah `/api/pppoe/users/` (mis. `export`).

## Endpoint operasional (hanya dari mesin sendiri)

`/health`, `/ready`, `/metrics`, `/openapi.json`, dan `/internal/auth/{admin,technician,collector,agent,customer}` untuk membandingkan hasil autentikasi dengan backend lama.

## Verifikasi

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo build --release --workspace
```

Test kompatibilitas memerlukan MariaDB/MySQL **lokal**:

```bash
(cd compat && npm install --legacy-peer-deps)
export DATABASE_URL=mysql://user:pass@127.0.0.1:3307/dev
export COMPAT_FIXTURES=/path/di/luar/repo/fixtures.json
(cd compat && node generate.mjs)   # membuat database baru, tidak menghapus apa pun
cargo test --workspace -- --include-ignored
```

## Membandingkan penulisan

```bash
(cd compat && node generate.mjs && node clone.mjs)   # database A, dan salinan B untuk Rust
# jalankan backend lama pada A dan Rust pada B, lalu:
(cd compat && node prime.mjs && node writes-areas.mjs && node writes-negative.mjs && node writes-notices.mjs)
```

`clone.mjs` memerlukan `mariadb-dump` dan `mariadb` (set `MARIADB_BIN` bila tidak di lokasi bawaan). Pembacaan dibandingkan dengan `diff.mjs` pada pasangan yang belum ditulisi.

Perbandingan peka urutan kunci JSON (urutan adalah bagian kontrak). `compat/order-diff.mjs url…` menunjukkan letak perbedaan urutan; `compat/rate-limit-diff.mjs` membandingkan pembatas (satu menit antar jalan, atau mulai ulang server).

## Membandingkan dengan backend lama

Jalankan backend Node.js di `:3001` dan API Rust di `:3002` pada database hasil `generate.mjs`, dengan secret dari file fixtures dan `RADIUS_SERVER_IP` yang sama, lalu:

```bash
(cd compat && node diff.mjs)
```

## Menguji dengan MikroTik CHR

Jalankan CHR sekali pakai (mis. di QEMU) dengan API diteruskan ke `127.0.0.1:18728`, lalu:

```bash
export CHR_PASSWORD=…            # diset sebagai password admin CHR yang baru
(cd compat && node chr-setup.mjs)   # dua sesi PPP aktif
cargo test -p salfanet-integrations -- --include-ignored
```

`generate.mjs` menambahkan CHR sebagai router bila `CHR_PASSWORD` diset.

## Mencoba di browser

Pada database lokal kosong: terapkan skema, jalankan seeder repo (`backend/prisma/seeds/seed-all.ts`), lalu `compat/demo-seed.mjs`. Nyalakan frontend `:3000`, backend Node `:3001`, API Rust `:3002`, lalu `node compat/dev-proxy.mjs` dan buka `http://localhost:8080`. Proxy menandai setiap respons API dengan `x-served-by`; Bawaannya semua ke Node; `RUST=on` mengalihkan pembacaan yang sudah di Rust, dan penulisan baru ikut bila `RUST_WRITES=on` juga diset.
