# Tahap 3B, Langkah B: dua pembacaan baru (belum aktif)

Cabang `feature/rust-tahap-3b-baca`. Tidak ada trafik ke Rust; Nginx, produksi, FreeRADIUS, dan paket PPPoE/hotspot tidak disentuh. Tidak ada penulisan baru.

## Endpoint

| Endpoint | Auth | Perilaku yang disalin |
|---|---|---|
| `GET /api/settings/company` | tanpa login | `{"success":true,"company":{id,name,logo,address,phone,email,baseUrl}}`. Tanpa `||` JavaScript: string kosong dan spasi tetap apa adanya, NULL menjadi `null`. Tidak ada baris: 200 dengan lima kunci pengganti (`name:"SALFANET RADIUS"`, `logo`, `address`, `phone`, `email` = `null`). Galat baca: 500 `{"error":"Failed to fetch company settings","company":{pengganti}}` (pesan konstan, jadi tidak perlu pengecualian seperti ADR 018). |
| `GET /api/permissions/role-templates` | izin `users.permissions` | `{"success":true,"templates":{SUPER_ADMIN,FINANCE,CUSTOMER_SERVICE,TECHNICIAN,MARKETING,VIEWER,COLLECTOR}}`, tujuh kunci selalu ada dalam urutan enum. Galat baca: 500 `{"error":"Failed to fetch role templates"}` (tanpa `success`). |

### Urutan larik di role-templates

Kode lama memakai `findMany({include})` tanpa `orderBy`, jadi urutan larik adalah urutan baris yang dikembalikan MySQL. Rust membaca tabel yang sama dengan **kolom yang sama** (`id, role, permissionId, createdAt`), karena `SELECT` yang lebih sempit bisa memakai indeks unik `(role, permissionId)` dan mengubah urutan. Kunci izin dicari lewat kueri kedua, seperti Prisma. Izin nonaktif tetap muncul (kode lama tidak menyaringnya).

Bukti di MySQL 8.0.46 (kasus "seri" di `compat/settings-diff.mjs`): empat baris FINANCE dengan `createdAt` sama, disisipkan dengan id `rt_z, rt_a, rt_m, rt_b`. Kode lama menjawab urutan kunci utama (`rt_a, rt_b, rt_m, rt_z`), **bukan** urutan sisip, dan Rust menjawab byte demi byte sama. Urutan ini disalin apa adanya; tidak ada pengurutan buatan di Rust.

## Temuan di lapisan auth

Saat uji galat (tabel `role_permissions` di-rename), Rust menjawab 500 `Internal server error` sedangkan kode lama menjawab 500 dengan pesan konstan rute, karena super admin di kode lama tidak membaca `role_permissions` sama sekali. `Permissions::load` Rust menjalankan satu kueri yang menyebut tabel itu juga untuk super admin. Diperbaiki: super admin kini hanya membaca `permissions` (hasil sama, karena syarat `?` sudah benar untuk super admin). Perubahan ini di komit tersendiri.

## Hasil uji (staging Linux, MySQL 8.0.46, pasangan database bersih `rs_node_e`/`rs_rust_e`)

- `settings-diff.mjs`: **0 selisih dalam 13 perbandingan** (status, 6 header, badan sebagai teks sehingga urutan kunci dan urutan larik ikut). Kasus company: terisi, NULL, string kosong dan karakter janggal, tanpa baris, galat 500, pulih. Kasus role-templates: 401, 403, terisi, seri urutan, tujuh larik kosong, galat 500, pulih. Urutan kunci company dari Prisma ternyata `id,name,logo,address,phone,email,baseUrl` (sama dengan urutan select).
- Kontrol negatif (semua tertangkap): kunci terbalik, kunci hilang, status lain, header berbeda, kolom company diubah hanya di Rust, satu entri template diubah hanya di Rust, nama izin diubah hanya di Rust, satu baris dihapus hanya di Rust.
- `diff.mjs` dengan dua endpoint baru: **0 selisih dalam 514 permintaan** (8 aktor). `public-diff`: 14 perbandingan, 0 selisih. `company-info-diff`: tidak ada selisih tak terduga.
- fmt, clippy `-D warnings`, `cargo test --workspace` (29 lulus, 8 dilewati), build release: lulus.
- Isolasi: Node uji memakai `REDIS_PORT=6399` (tertutup); 0 soket dari proses uji ke 6379 (`ss -tnp`); PM2 aplikasi tidak berubah (restart 55/54/55/55); proses uji dihentikan.

## Belum teruji

Tabel besar, akses bersamaan, trafik lewat Nginx/Cloudflare/TLS, versi MySQL produksi, `writes-*` ulang setelah perubahan `Permissions::load` (kueri non-super admin tidak berubah; `diff.mjs` 514 permintaan tanpa selisih), dan klien nyata (web/Flutter).
