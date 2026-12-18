# Migrasi Rust bertahap (strangler fig) — tahap 1

Status: **kode ada, belum diaktifkan di mana pun.** Backend Next.js tetap satu-satunya yang melayani trafik.

## Isi tahap 1 (`backend-rs/`)
Layanan axum + sqlx (MySQL, read-only) di `127.0.0.1:3101`, dua endpoint tanpa autentikasi dan tanpa efek samping:

| Endpoint | Padanan Next.js | Kontrak |
|---|---|---|
| `GET /api/health` | `backend/src/app/api/health/route.ts` | field `name, version, status, timestamp, uptimeSeconds`; `timestamp` format ISO milidetik+Z |
| `GET /api/public/areas` | `backend/src/app/api/public/areas/route.ts` | `{success, areas:[{id,name}]}`, area aktif urut nama; gagal → 500 `{success:false, areas:[]}` |

Tidak ada dependensi baru di Next.js, tidak ada perubahan skema, tidak ada penulisan DB.

## Variabel lingkungan
`DATABASE_URL` (sama dengan backend; query string Prisma dibuang otomatis), `RUST_BACKEND_PORT` (3101), `RUST_DB_MAX_CONNECTIONS` (3), `APP_VERSION` (isi sama dengan versi aplikasi agar `/api/health` identik; bila kosong memakai versi crate `0.1.0`).

## Verifikasi yang sudah dijalankan (sandbox, 18 Des 2026)
- `cargo test`: 3 tes lulus (bentuk JSON health, bentuk error areas tanpa DB, pembersihan URL Prisma).
- `cargo build --release`: sukses, biner 1,8 MB.
- Smoke test: health 200 dengan bentuk yang benar. RSS idle 4,1 MB tanpa DB — **angka ini tidak sebanding** dengan proses Next.js karena belum ada koneksi DB, belum ada beban, dan hanya 2 endpoint.

## Belum diverifikasi
- Kueri `/api/public/areas` terhadap MySQL nyata (tidak ada MySQL di sandbox). Nama tabel/kolom diambil dari `schema.prisma` (`pppoe_areas`, `isActive`); perlu dites di staging.
- Perbandingan respons lama vs baru byte-per-byte pada data nyata.
- Perbandingan RAM/CPU/latensi (butuh baseline staging).

## Cara mengarahkan trafik (JANGAN dijalankan sebelum disetujui)
Contoh Nginx, default tidak aktif; hanya satu lokasi, mudah dicabut:
```
# location = /api/public/areas { proxy_pass http://127.0.0.1:3101; }
```
Rollback: hapus blok lalu `nginx -s reload`; backend Next.js tetap menyala sebagai fallback, jadi tidak ada langkah data.

## Tahap berikutnya (usulan, perlu persetujuan)
`public/company` dan `public/profiles` (read-only), lalu endpoint terautentikasi read-only setelah verifikasi sesi/JWT dipastikan identik. Endpoint tulis (billing, payment, isolir) tidak dimigrasi pada tahap awal.
