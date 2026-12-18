# 20. Hasil uji di staging Linux + MySQL 8 (18 Des 2026)

Branch `feature/rust-staging-hasil`. Hanya dokumen, dua perubahan perkakas uji, dan satu perbaikan kode (lihat §6). Tidak ada trafik produksi, tidak ada
Nginx/FreeRADIUS/PM2 yang disentuh. Data mentah baseline: `data/20-baseline-staging-mentah.json`.

## 1. Lingkungan

| Item | Nilai |
|---|---|
| Host | `radiusdev`, container LXC di Proxmox, 192.168.54.132. Keputusan pemilik (Tian): VPS dev, kosong, tidak melayani pelanggan. |
| OS | Ubuntu 22.04.5 LTS, kernel 6.8.12-9-pve |
| Sumber daya | 4 vCPU, RAM 4 GB, swap 4 GB (738 MB terpakai sebelum uji), disk 30 GB (18 GB bebas) |
| MySQL | **8.0.46** (paket Ubuntu). `sql_mode` = ONLY_FULL_GROUP_BY, STRICT_TRANS_TABLES, NO_ZERO_IN_DATE, NO_ZERO_DATE, ERROR_FOR_DIVISION_BY_ZERO, NO_ENGINE_SUBSTITUTION. `time_zone` +07:00, `utf8mb4_unicode_ci`. Versi MySQL produksi tidak diketahui. |
| Node / pnpm | v22.23.4 / 11.21.0 (sesuai `packageManager`) |
| Rust | 1.100.1 (rustup di `/opt/rust-staging`, sesuai `rust-toolchain.toml`) |
| Isolasi | `/opt/rust-staging`, database `rs_node`, `rs_rust`, `rs_node_b`, `rs_rust_b`, user `rs_test` (hanya `rs\_%`), port 3101 (Node) dan 3102 (Rust), hanya 127.0.0.1 |
| Yang berjalan di host, tidak disentuh | PM2 (salfanet-backend/frontend/cron/wa), Nginx, FreeRADIUS, MySQL aplikasi, Redis aplikasi |

Data seluruhnya sintetis (`generate.mjs`): 153 tabel hasil `prisma db push`, 31 tabel berisi. Tidak ada salinan dari database aplikasi.

## 2. Build dan tes Rust di Linux

| Pemeriksaan | Hasil |
|---|---|
| `cargo fmt --check` | lulus |
| `cargo clippy --workspace --all-targets -- -D warnings` | bersih |
| `cargo test --workspace` | 29 lulus, 0 gagal, 8 dilewati |
| 5 tes `#[ignore]` yang butuh database (`legacy_compat`), dijalankan terhadap MySQL 8 | 5 lulus |
| 3 tes CHR (RouterOS) | tidak dijalankan (butuh MikroTik CHR) |
| `cargo build --release --workspace` | berhasil, 3 mnt 58 d dengan `-j2`; biner 9,5 MB |

Jumlah akhir: 34 lulus, 0 gagal, 3 dilewati. Memori selama build dipantau (batas henti: swap > 1,5 GB atau bebas+cache < 300 MB): swap puncak 788 MB
(Rust) dan 1.200 MB (build Next.js), bebas+cache terendah 507 MB. Tidak ada pembatalan. Build Rust dan Node tidak berjalan bersamaan.

## 3. Paritas Node vs Rust di MySQL 8 (pembanding peka urutan kunci, data terisi, negative control)

| Pembanding | Hasil |
|---|---|
| `public-diff` (areas, promo-banners, company; 14 perbandingan + negative control) | 0 perbedaan |
| `diff.mjs` (498 permintaan, 8 aktor) | **0 perbedaan setelah perbaikan §6.1**; sebelum perbaikan 18 (16 = `company/info` 500, 2 = cache Redis legacy, §5) |
| `order-diff` (8 endpoint) | urutan kunci sama |
| `company-info-diff` (404/500/jendela 60 d, 1003 status) | lolos; satu perbedaan yang diketahui: pesan 500 (ADR 018) |
| `rate-limit-diff` (9 kasus) | 0 perbedaan |
| `writes-areas` | 0 perbedaan |
| `writes-negative` (pasangan database bersih `_b`) | semua rekayasa tertangkap, pasangan bersih lolos |
| `writes-notices` | **10 perbedaan, semuanya bahasa pesan** (§6.2). Tidak terkait MySQL. |

`writes-negative` pertama kali dijalankan pada pasangan yang sudah dipakai pembanding lain dan gagal (dua baris "Mawar" ber-`createdAt` berbeda). Itu kelemahan
urutan pemakaian perkakas, bukan kode: pembanding tulis harus memakai pasangan bersih.

### Urutan banner yang seri pada `order` dan `createdAt`
MySQL 8.0.46, kueri `ORDER BY \`order\` ASC, createdAt DESC` tanpa penentu seri: `b8 b6 b3 b4 b5 b2 b1 b9` (kueri langsung, Node, dan Rust sama), identik dengan
hasil MariaDB 10.11. Tiga banner seri (`b3 b4 b5`) dan dua lainnya (`b1 b9`) keluar dalam urutan yang sama. Ini hanya satu pengamatan; tanpa penentu seri, urutannya
tidak dijamin MySQL.

## 4. Perbedaan MariaDB vs MySQL yang ditemukan

| # | Temuan | Dampak |
|---|---|---|
| 1 | Kolom `JSON` di MySQL 8 adalah tipe sungguhan; di MariaDB alias `LONGTEXT`. sqlx menolak membaca `JSON` sebagai `String`. | `GET /api/company/info` Rust menjawab 500 di MySQL 8 (`bankAccounts`). Empat kolom JSON lain sudah memakai `CAST(... AS CHAR)`. **Diperbaiki, §6.1.** |
| 2 | `prisma db push` mencoba membuat database lewat skema `mysql`. | Gagal untuk user terbatas; database harus dibuat dulu. Hanya masalah perkakas. |
| 3 | `mysqldump` MySQL 8 butuh `--no-tablespaces` bila user tanpa hak PROCESS. | Hanya perkakas (`clone.mjs` memakai pembungkus). |
| 4 | Urutan baris seri, `sql_mode` ketat, kolasi unicode: tidak ada selisih terlihat pada data uji. | Tidak membuktikan tidak ada; data kecil. |

## 5. Temuan di luar perbedaan database

1. **Legacy memakai cache Redis** (`cacheAside`, TTL 300 d) untuk `pppoe/areas`, `pppoe/profiles`, `network/routers`, `customer/dashboard`. Rust tidak memakai
   Redis. Akibatnya (dari kode, belum diuji langsung): tulis area oleh Rust tidak menginvalidasi `pppoe:areas`, jadi pembacaan lewat legacy bisa basi hingga 5 menit.
   Ini harus diputuskan sebelum cutover tulis area/profil (satu backend per path belum cukup bila yang lain masih membaca dari cache).
2. Legacy selalu menyambung ke `127.0.0.1:6379` secara bawaan, dan nilai `REDIS_URL` tidak pernah dipakai (`A || B ? x : y` di `redis.ts` mengabaikannya). Yang bekerja hanya
   `REDIS_HOST`/`REDIS_PORT`.
3. Pembanding lokal di Windows berjalan tanpa Redis (cache gagal-terbuka), jadi tidak pernah melihat cache. Di staging Node uji saya diarahkan ke port Redis yang tertutup
   (`REDIS_PORT=6399`) agar membandingkan data segar.

## 6. Perubahan di branch ini

1. `crates/domain/src/company.rs`: `CAST(bankAccounts AS CHAR) AS bankAccounts` (perbaikan temuan §4.1). Diuji ulang di staging: fmt, clippy `-D warnings`, 29 tes, build release, `diff.mjs` 0
   perbedaan dalam 498 permintaan.
2. `compat/generate.mjs` dan `compat/clone.mjs`: nama database dan program klien bisa diatur lewat env (`COMPAT_DATABASE`, `COMPAT_RUST_DATABASE`, `MARIADB_CLIENT`,
   `MARIADB_DUMP`); bawaan tidak berubah; `clone` menolak memuat ke database yang sudah berisi tabel.

**Ditindaklanjuti di branch `feature/rust-notices-id`** (lihat docs/15, bagian "Notifikasi tulis berbahasa Indonesia"). Temuan awal: `writes-notices` — legacy (master, commit `16ede2c9`, #238) kini menjawab teks notifikasi admin dalam bahasa Indonesia, sedangkan 6 endpoint
tulis notifikasi Rust (Tahap 1) masih berbahasa Inggris. Contoh: legacy `Notifikasi ditandai dibaca`, Rust `Notifications marked as read`. Fitur tulis Rust default OFF, jadi tidak ada trafik
yang terkena, tetapi paritasnya tidak lagi benar.

## 7. Insiden isolasi (tidak disengaja)

Putaran pertama `diff.mjs` memakai Node uji tanpa mengatur Redis, sehingga tersambung ke Redis **aplikasi** di 127.0.0.1:6379 dan menulis tiga kunci cache
(`network:routers`, `pppoe:areas`, `pppoe:profiles`, TTL 300 d) berisi data sintetis. Server dihentikan begitu terlihat; kunci tidak saya hapus (menyentuh Redis aplikasi lagi) dan
kedaluwarsa sendiri dalam sekitar 2,5 menit; saat diperiksa kemudian tidak ada kunci tersisa. Aplikasi di host (dev, tanpa pelanggan) bisa saja menyajikan data sintetis itu selama jendela tersebut.
Tidak ada data aplikasi yang dibaca atau diubah selain itu.

## 8. Baseline CPU dan RAM (fakta mentah, bukan kesimpulan)

**Metode.** Pemuat beban buatan sendiri (`http.get` Node, keep-alive, satu proses satu thread) di VM yang sama, ke 127.0.0.1. Per kombinasi endpoint x konkurensi (4 dan 16): 400
permintaan pemanasan (tidak dihitung), 4.000 permintaan terukur, 3 pengulangan, urutan Node/Rust bergantian tiap pengulangan, jeda 3 d. Semua 48 putaran menjawab 200 untuk seluruh permintaan.
Latensi diukur per permintaan di sisi pemuat. CPU dan RSS server dibaca dari `/proc` (pohon proses server). Sebelum tiap putaran dicatat CPU container (cgroup) selama 3 d: 1,1–9 % dari satu core.
`/proc/loadavg` di container ini adalah milik host (2,41–4,48) dan tidak dipakai sebagai ukuran ketenangan. Angka di bawah: median dari 3 pengulangan, rentang di kurung.

Memori idle sebelum beban: Node 172 MB, Rust 8,4 MB.

| endpoint | konkurensi | backend | rps | p50 ms | p95 ms | p99 ms | CPU server (% satu core) | RSS MB (puncak) | CPU pemuat (% satu core) |
|---|---|---|---|---|---|---|---|---|---|
| public/areas | 4 | node | 979 (554–989) | 3,71 (3,68–6,32) | 6,55 (6,50–12,60) | 7,94 (7,70–18,65) | 144,4 | 329,2 (331,6) | 17,9 |
| public/areas | 4 | rust | 6806 (6211–6848) | 0,508 (0,482–0,58) | 1,03 (0,99–1,06) | 1,50 (1,38–2,03) | 102,1 | 11,4 (12,3) | 73,6 |
| public/promo-banners | 4 | node | 951 (837–1010) | 3,79 (3,47–4,40) | 6,88 (6,57–7,53) | 8,98 (8,57–9,66) | 140,4 | 331,3 (431) | 17,0 |
| public/promo-banners | 4 | rust | 7880 (4351–8668) | 0,451 (0,422–0,781) | 0,82 (0,72–1,74) | 1,05 (0,91–2,98) | 112,3 | 11,4 (12,3) | 76,2 |
| public/company | 4 | node | 966 (628–974) | 3,66 (3,62–5,64) | 6,71 (6,64–10,38) | 8,26 (8,17–16,29) | 144,2 | 331,1 (431) | 14,7 |
| public/company | 4 | rust | 8192 (7391–8195) | 0,448 (0,447–0,485) | 0,75 (0,75–0,88) | 0,98 (0,95–1,20) | 124,9 | 11,4 (12,3) | 79,7 |
| company/info | 4 | node | 808 (716–844) | 4,49 (4,30–5,15) | 8,09 (7,46–8,80) | 10,34 (9,40–11,15) | 150,1 | 331,1 (431) | 14,9 |
| company/info | 4 | rust | 6543 (5992–7664) | 0,551 (0,484–0,60) | 0,99 (0,77–1,09) | 1,32 (0,97–1,50) | 122,7 | 11,4 (12,3) | 69,4 |
| public/areas | 16 | node | 1051 (792–1124) | 14,73 (13,59–19,59) | 19,58 (19,33–27,79) | 29,01 (25,10–33,42) | 150,6 | 331,5 (431) | 15,0 |
| public/areas | 16 | rust | 11728 (2972–11818) | 1,305 (1,288–5,064) | 2,13 (2,06–9,46) | 2,61 (2,53–11,40) | 127,0 | 11,8 (12,4) | 88,4 |
| public/promo-banners | 16 | node | 885 (605–1101) | 17,24 (14,00–24,73) | 26,28 (18,39–41,34) | 35,18 (24,79–57,00) | 140,7 | 331,4 (431) | 13,7 |
| public/promo-banners | 16 | rust | 8079 (6904–9087) | 1,712 (1,569–2,027) | 3,78 (3,07–4,33) | 5,05 (4,37–5,71) | 105,0 | 11,9 (12,5) | 79,2 |
| public/company | 16 | node | 908 (617–964) | 15,90 (15,60–24,60) | 31,22 (21,81–39,15) | 34,59 (31,71–49,10) | 135,3 | 331,6 (431) | 13,1 |
| public/company | 16 | rust | 10019 (6187–10587) | 1,46 (1,38–2,27) | 2,68 (2,61–5,08) | 3,84 (3,38–6,61) | 137,8 | 12,0 (12,6) | 92,0 |
| company/info | 16 | node | 875 (872–941) | 16,92 (16,18–17,43) | 27,56 (23,00–31,40) | 34,12 (33,68–38,51) | 149,0 | 331,4 (431) | 13,9 |
| company/info | 16 | rust | 9359 (4823–9791) | 1,592 (1,538–2,983) | 2,90 (2,63–6,14) | 3,86 (3,16–8,08) | 147,4 | 12,3 (12,6) | 84,2 |

### Batas validitas
- VM tunggal dan bersama: aplikasi PM2, MySQL, dan Redis lain berjalan di host yang sama; host Proxmox di bawahnya tidak terlihat dan dipakai bersama (load host 2,4–4,5).
- Pemuat beban satu thread berjalan di VM yang sama dan memakai 70–92 % satu core pada putaran Rust: **angka Rust kemungkinan dibatasi pemuat, bukan server**. Latensi dan rps Rust jangan dibaca sebagai batas atas.
- Rentang antar pengulangan lebar (misalnya Rust public/areas c=16: 2.972–11.818 rps). Tiga pengulangan tidak cukup untuk selang kepercayaan.
- Data kecil (belasan baris), tanpa jaringan, tanpa TLS dan Nginx, hanya satu jenis permintaan, hanya endpoint baca. Node diukur sebagai build produksi standalone dengan Redis dimatikan (cache tidak ikut diukur).
- Node dan Rust memakai satu pool koneksi database masing-masing dengan pengaturan bawaan; ukurannya tidak disamakan.
- Tidak ada pengukuran di bawah trafik nyata, tidak ada uji ketahanan jangka panjang, tidak ada pengukuran energi atau disk.

## 9. Belum teruji
- FreeRADIUS (sengaja tidak disentuh), RouterOS/CHR di Linux, pembayaran, isolir, cron, paket PPPoE/hotspot.
- Perilaku di belakang Nginx/Cloudflare, TLS, dan trafik nyata; versi MySQL produksi (hanya 8.0.46).
- Tabel besar; beban lama; cache Redis legacy bersama Rust (§5.1) di cutover tulis.
- Urutan banner seri di MySQL versi lain.
