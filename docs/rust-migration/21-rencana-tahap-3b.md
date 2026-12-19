# 21. Rencana TAHAP 3B (analisis saja, belum ada kode)

Status: **menunggu keputusan Tian**. Dokumen ini tidak mengubah kode, Nginx, produksi, FreeRADIUS, MikroTik, atau database. Dasar: master `d645c612`
(#278, #279, #280), ADR 018 sampai 021 (ADR 020 dan 021 ada di branch `feature/rust-cutover-rules`, belum di-merge). Rust belum menerima trafik.

Semua pernyataan tentang perilaku backend lama di sini dibaca dari kode (`backend/src`), bukan diukur, kecuali dinyatakan lain. Hal yang harus dibuktikan oleh tes ditandai **[uji]**.

## 1. Kriteria pemilihan GET
Data kecil; tanpa efek samping; auth sederhana (tanpa auth atau izin admin yang sudah ditangani Rust); tanpa RADIUS, router, billing, payment, hotspot; tidak membuat dua penulis untuk satu domain.
Dikecualikan sejak awal: `public/stats` (ditunda, menyentuh tabel voucher hotspot).

Catatan efek samping tersembunyi: `requirePermission` di backend lama memanggil `getUserPermissions`, yang menjalankan `ensurePermissionsSynced()` (menulis katalog izin saat panggilan pertama).
Semua endpoint admin Rust yang ada sudah hidup dengan ini (perkakas `prime.mjs` menyalin katalognya ke salinan Rust), jadi ini bukan kelas risiko baru, tetapi pengujian paritas harus melakukan `prime` lebih dulu.

## 2. Endpoint yang diusulkan (lima, berurutan)

| # | Endpoint | Auth | Tabel | Ukuran kode lama | Catatan utama |
|---|---|---|---|---|---|
| 1 | `GET /api/settings/company` | tidak ada | `companies` | 48 baris | tabel yang sama dengan `public/company` dan `company/info`; galat tanpa kebocoran pesan |
| 2 | `GET /api/permissions/role-templates` | `users.permissions` | `role_permissions`, `permissions` | 54 baris | kunci tetap, urutan array tanpa ORDER BY |
| 3 | `GET /api/permissions` | `users.permissions` | `permissions` | 26 baris | urutan kunci objek gaya JavaScript; galat 500 membocorkan pesan: perlu keputusan |
| 4 | `GET /api/pppoe/installers/import-technicians` | `customers.view` | `pppoe_users` (hanya hitung) | 61 baris (GET saja) | `{count}`; jalur galat tidak ditangani di kode lama |
| 5 | `GET /api/permissions/role/[role]` | **tidak ada** | `role_permissions`, `permissions` | 38 baris | opsional; tanpa auth dan galat membocorkan pesan: perlu keputusan |

Tidak ada pembatas laju di kelima rute lama (tidak ada impor pembatas di berkasnya). Tidak ada cache Redis di kelimanya.

### 2.1 `GET /api/settings/company`
- **Perilaku:** `{"success":true,"company":{id,name,logo,address,phone,email,baseUrl}}` dari `findFirst`. Tanpa baris: `company` = `{name:"SALFANET RADIUS",logo:null,address:null,phone:null,email:null}` (lima kunci, tanpa `id` dan `baseUrl`), status 200. Nilai NULL tetap `null` (tidak ada semantik `||` di rute ini).
- **Galat:** status 500, `{"error":"Failed to fetch company settings","company":{...lima kunci yang sama...}}`. Pesannya konstan, tidak membocorkan database, jadi **tidak perlu pengecualian ADR 018**: ditiru persis.
- **Risiko:** rendah. Catatan keamanan yang sudah ada dan ditiru apa adanya: rute ini terbuka tanpa login dan mengembalikan alamat, telepon, email, dan `baseUrl` perusahaan. Mengubahnya adalah keputusan terpisah.
- **Tes paritas [uji]:** 200 terisi (aksen, emoji, baris baru), kolom NULL, tanpa baris (lima kunci), 500 (tabel diganti nama) dan 200 lagi setelah dikembalikan; urutan kunci (urutan `select` atau urutan skema harus dibuktikan oleh tes, jangan diasumsikan); negative control: kunci terbalik, kunci hilang, status lain, header lain, nilai berubah hanya di Rust.
- **Cache legacy:** tidak ada.

### 2.2 `GET /api/permissions/role-templates`
- **Perilaku:** `{"success":true,"templates":{SUPER_ADMIN:[],FINANCE:[],CUSTOMER_SERVICE:[],TECHNICIAN:[],MARKETING:[],VIEWER:[],COLLECTOR:[]}}`, kunci selalu dalam urutan itu. Tiap larik berisi `permission.key` dari baris `role_permissions` dalam urutan baris dibaca. Termasuk izin yang `isActive = false` (berbeda dari rute `role/[role]`).
- **Galat:** 500 `{"error":"Failed to fetch role templates"}` (konstan, tanpa kebocoran). Tanpa izin: jawaban `requirePermission` yang sudah ada di Rust.
- **Risiko:** urutan isi larik tidak ditentukan ORDER BY. Seperti banner yang seri, urutannya bergantung pada mesin (pemindaian kunci primer `id`); Rust harus memakai kueri tanpa ORDER BY yang sama dan **dibuktikan dengan data yang urutan sisipnya berlawanan dengan urutan `id`** [uji] di MySQL 8.0.46, bukan hanya MariaDB.
- **Tes paritas [uji]:** terisi (semua peran, termasuk izin nonaktif), peran tanpa izin (larik kosong), semua tabel kosong (tujuh larik kosong, bukan "kosong di kedua sisi" yang dianggap lolos: harus ada kasus terisi di sisi lama), 500, tanpa login 401, tanpa izin 403, negative control (dua izin bertukar urutan di Rust saja, kunci peran terbalik).
- **Cache legacy:** tidak ada.

### 2.3 `GET /api/permissions`
- **Perilaku:** `{"success":true,"permissions":{<kategori>:[baris izin lengkap]}}`; hanya `isActive = true`, `ORDER BY category ASC, key ASC` (kolasi `utf8mb4_unicode_ci`). Tiap baris memuat semua kolom model (`id,key,name,description,category,isActive,createdAt,updatedAt`), tanggal sebagai ISO UTC. Kunci kategori yang berupa bilangan bulat ("10", "2") diurutkan JavaScript lebih dulu secara numerik: Rust harus memakai fungsi urutan kunci gaya JavaScript yang sudah ada [uji].
- **Galat:** 500 `{"success":false,"error": error.message}`; `error.message` dari Prisma memuat teks kueri dan nama tabel. **Perlu keputusan Tian:** ikuti pola ADR 018 (pesan generik, status sama, pengecualian disengaja hanya di sisi Rust), atau tiru kebocorannya (tidak disarankan).
- **Risiko:** sedang-rendah: bentuk baris besar (`description` nullable, tanggal dengan milidetik), urutan kunci dan kolasi.
- **Tes paritas [uji]:** terisi (kategori beraksen, kategori bilangan, `description` NULL dan berisi emoji), izin nonaktif tidak muncul, satu kategori dengan dua kunci yang urutannya bergantung kolasi (huruf besar/kecil, aksen), tabel kosong (`permissions:{}`) dengan pembanding data terisi terpisah, 500 (pengecualian ADR 018), negative control.
- **Cache legacy:** tidak ada.

### 2.4 `GET /api/pppoe/installers/import-technicians`
- **Perilaku:** `{"count":N}`, N = `COUNT(*)` pada `pppoe_users` dengan `installerId IS NULL AND registeredByTechnicianId IS NOT NULL`. POST saudaranya menulis `pppoe_users.installerId` dan membuat instalatur; POST **tetap di Node** dan tidak disentuh.
- **Galat:** GET tidak punya `try/catch`: bentuk badan 500 adalah bawaan Next.js dan belum diukur **[uji]** (perlu dibuktikan di sisi lama lebih dulu sebelum menirunya; bila tak bisa ditiru persis, jangan dimigrasi).
- **Risiko:** rendah dari sisi data (hanya hitungan), tetapi tabelnya adalah tabel pelanggan PPPoE yang disinkronkan ke RADIUS oleh kode Node. Hanya dibaca. Tian perlu memastikan ini masih sesuai batas "tanpa RADIUS/billing".
- **Tes paritas [uji]:** hitungan > 0 (campuran baris yang cocok dan tidak cocok pada kedua kolom), 0, 401, 403, 500 pada sisi lama dahulu, negative control (hitungan berbeda di Rust saja).
- **Cache legacy:** tidak ada.

### 2.5 `GET /api/permissions/role/[role]` (opsional, perlu keputusan)
- **Perilaku:** tanpa login. `role` diubah ke huruf besar (`toUpperCase`), harus salah satu nilai enum `AdminRole`, selain itu 400 `{"success":false,"error":"Invalid role"}`. Sukses: `{"success":true,"role":"FINANCE","permissions":[...]}` hanya izin aktif, tanpa ORDER BY.
- **Galat:** 500 `{"success":false,"error": error.message}` (bocor, sama dengan 2.3).
- **Risiko:** sedang: rute ini membuka pemetaan peran ke izin tanpa autentikasi (sudah demikian di backend lama); `toUpperCase` JavaScript dan `to_uppercase` Rust bisa berbeda untuk karakter khusus [uji]; ada dua keputusan (pesan galat, dan apakah rute tanpa auth layak dipindah lebih dulu).
- **Saran:** tunda sampai Tian memutuskan; empat endpoint pertama sudah cukup untuk satu tahap.

## 3. Yang dipertimbangkan dan tidak dipilih

| Rute | Alasan |
|---|---|
| `public/stats` | ditunda (voucher hotspot) |
| `public/profiles`, `evoucher/*` | paket PPPoE/hotspot, harga: menunggu staging dengan FreeRADIUS asli |
| `public/payment-gateways` | konfigurasi payment |
| `public/apk-releases` | memanggil API GitHub dan membaca berkas (efek samping dan jaringan keluar) |
| `public/push-config` | membaca berkas service account Firebase (rahasia) di sisi server |
| `customer/app-notices` | data pelanggan per sesi, jendela 7 hari terhadap waktu sekarang; layak nanti, bukan sekarang |
| `customer/*` lain, `dashboard/traffic`, `network/routers/[id]/*` | RouterOS, billing, atau data pelanggan |
| `company` (GET dan POST sepasang) | belum dinilai; POST menulis |

## 4. Paket baca+tulis yang bisa di-cutover bersama (terkait cache Redis dan ADR 020)

Kode Rust untuk ketiga paket ini **sudah ada** (Tahap 1); yang tersisa adalah keputusan, bukan kode.

| Paket | Path | Metode di Rust | Cache legacy | Penulis lain di Node | Kelayakan |
|---|---|---|---|---|---|
| A. Area | `/api/pppoe/areas` | GET, POST, PUT, DELETE | `pppoe:areas` (300 d); dihapus oleh POST/PUT/DELETE area | **tidak ada** (hanya rute itu) | **Bersih.** Seluruh path pindah sekaligus, Rust tidak memakai cache, tidak ada pembaca lama yang tersisa: memenuhi ADR 020 (b). Pada saat cutover dan rollback, kunci `pppoe:areas` harus dihapus (`DEL`) supaya tidak ada data basi dari sisi yang tidak melayani. `public/areas` membaca tabel langsung, tanpa cache. |
| B. Notifikasi | `/api/notifications` | GET, PUT, DELETE | tidak ada | `admin-notification.service.ts` membuat notifikasi di banyak jalur Node | **Perlu keputusan:** dua backend menulis tabel yang sama (Node membuat, Rust menandai/menghapus). Melanggar "satu backend menulis per domain" kecuali Tian menetapkan pembagian per operasi. |
| C. Instalatur | `/api/pppoe/installers` | GET, POST | tidak ada | `PATCH [id]` dan `installer.service.ts` (buat/ubah otomatis dari teknisi) | **Perlu keputusan:** sama seperti B. |

Kunci cache lain di backend lama: `pppoe:profiles` (dibaca `GET pppoe/profiles`, jumlah pengguna per profil; dihapus oleh rute profil dan empat fungsi di `pppoe.service.ts`), `network:routers`, dan `mikrotik:ppp-active-strict:<routerId>` (20 d).
Rust punya GET untuk `pppoe/profiles` dan `network/routers` tetapi **belum punya tulis**, jadi keduanya tidak termasuk paket sampai ada tulisnya (dan ADR 020). Rekomendasi: **Paket A lebih dulu**, sebagai cutover pertama di VM dev.

## 5. Rencana staging Nginx untuk cutover per path dengan fallback ke Node (hanya VM dev)

Tidak dilakukan pada produksi, dan **tidak mengubah Nginx aplikasi yang berjalan di VM dev** (port 80/443 melayani aplikasi). Semua di instans Nginx terpisah.

1. **Instans terpisah:** Nginx kedua dari `/opt/rust-staging/nginx/` (`nginx -p … -c …`), mendengarkan di port uji (mis. 127.0.0.1:8088), dengan pid dan log sendiri. Hulu: `node_uji` = 127.0.0.1:3101 dan `rust_uji` = 127.0.0.1:3102 (bukan 3000/3001/4000). Dihentikan dengan `-s quit` oleh proses yang saya mulai; tidak ada `reload` atau `restart` pada Nginx milik aplikasi.
2. **Satu path satu backend (ADR 019):** berkas include `rust-paths.conf` berisi `location = /api/pppoe/areas { proxy_pass http://rust_uji; ... }`; semua lainnya ke `node_uji`. Tidak ada `split_clients` atau persentase.
3. **Header yang diteruskan:** `X-Real-IP`, `X-Forwarded-For`, `Host`, `Cookie`/`Authorization`, `X-Request-Id`; pembatas laju Rust membaca `cf-connecting-ip`, lalu `x-real-ip`, lalu alamat pertama `x-forwarded-for`, lalu alamat sambungan, jadi hulu harus menyetelnya sama seperti di produksi.
4. **Fallback:** `proxy_next_upstream error timeout http_502 http_503 http_504;` dengan hulu `rust_uji` dan `server node_uji backup;` hanya untuk metode idempoten. Nginx tidak mengulang POST/PATCH/LOCK ke hulu berikutnya setelah permintaan terkirim (bawaan; **jangan** aktifkan `non_idempotent`), sehingga tulis yang gagal tidak dikirim dua kali. Konsekuensi yang harus dicatat: saat Rust mati, Node melayani path itu; dua backend tidak pernah melayani path yang sama pada saat yang sama kecuali selama transisi, dan hitungan pembatas laju terpisah di tiap backend.
5. **Pengujian yang diperlukan [uji]:** (a) semua path lewat Node dulu: badan sama dengan akses langsung; (b) satu path ke Rust: pembanding paritas dijalankan lewat Nginx, bukan langsung; (c) matikan Rust: GET tetap 200 dari Node dengan badan sama, POST/PUT/DELETE menjawab 502 (tanpa ulang ke Node: **keputusan:** apakah penulisan harus gagal atau jatuh ke Node; usulan: gagal, supaya penulis tidak berpindah diam-diam); (d) hidupkan Rust lagi dan lakukan `DEL pppoe:areas`; (e) rollback: cabut `include`, `nginx -s reload` pada instans uji, dan buktikan semua jawaban kembali dari Node; (f) uji ADR 020: tulis lewat Rust, baca lewat Node dengan Redis uji aktif, harus segar setelah `DEL`.
6. **Aturan Redis (ADR 021):** Node uji diarahkan ke Redis terpisah atau port tertutup lewat `REDIS_HOST`/`REDIS_PORT`; buktikan dengan `ss -tnp` tidak ada koneksi ke 6379 aplikasi.
7. **Yang tidak diuji di VM dev:** TLS, Cloudflare Tunnel, lalu lintas nyata, beberapa instance Node (PM2 cluster) di belakang Nginx.

## 6. Kriteria pengukuran sebelum dan sesudah (CPU, RAM, latensi)

Pelajaran dari pengukuran 18 Des 2026 (docs/20 §8): pemuat satu thread di VM yang sama memakai 70 sampai 92 persen satu core pada putaran Rust, jadi angka Rust kemungkinan dibatasi pemuat. Karena itu:

1. **Pemuat di mesin terpisah** (laptop atau VM lain di LAN yang sama), dengan alat multi-thread dan, bila ada, mode laju tetap (open-loop) agar tidak terjadi *coordinated omission* (mis. `wrk2`, `k6` dengan `constant-arrival-rate`, atau `oha`). Alat dan versinya dicatat.
2. **Pagar validitas sebelum angka diterima** (bukan target performa): (a) CPU pemuat di bawah 60 persen dari kapasitasnya, dibuktikan juga dengan satu putaran terhadap jawaban statis Nginx (`return 200`) untuk mengetahui langit-langit pemuat dan jaringan; (b) kesalahan dan status selain 200 = 0; (c) CPU latar container (cgroup) sebelum putaran di bawah 15 persen, dicatat; (d) kolom variasi: bila rentang antar pengulangan melebihi 15 persen dari median, ulangi atau tandai; (e) data dan skema identik di kedua sisi; (f) ukuran pool koneksi database kedua sisi dicatat (sekarang tidak disamakan).
3. **Skenario:** (i) sebelum: semua path ke Node lewat Nginx uji; (ii) sesudah: satu path ke Rust lewat Nginx uji; (iii) langsung ke hulu tanpa Nginx sebagai pembanding overhead. Konkurensi tetap (mis. 4, 16, 64) **dan** laju tetap. Minimal lima pengulangan bergantian, jeda antar putaran.
4. **Data yang lebih realistis daripada uji pertama:** tabel besar (mis. ribuan area atau banner, ratusan ribu baris di tabel yang dihitung), bukan belasan baris.
5. **Yang dicatat per putaran:** rps, latensi p50/p95/p99/maks per permintaan sisi pemuat; CPU dan RSS (puncak dan akhir) server dari `/proc` untuk seluruh pohon proses; CPU container; jumlah koneksi ke database; spesifikasi VM; versi OS/MySQL/Node/Rust; tanggal dan komit.
6. **Pelaporan:** tabel mentah dengan median dan rentang, tanpa kata "lebih cepat". Batas validitas wajib: VM tunggal bersama, host di bawahnya tidak terlihat, tanpa TLS dan lalu lintas nyata, hanya endpoint baca. Kesimpulan performa hanya bila pagar (a) sampai (f) terpenuhi.

## 7. Urutan implementasi yang diusulkan (bila disetujui)
1. Endpoint 1 (`settings/company`), satu komit; paritas peka urutan di MySQL 8 dan MariaDB.
2. Endpoint 2 (`role-templates`), lalu 4 (`import-technicians`), lalu 3 (`permissions`) setelah keputusan pesan galat.
3. Paritas dijalankan di Linux + MySQL 8.0.46 dengan aturan ADR 021, di pasangan database bersih.
4. Terpisah dari tahap itu: percobaan Nginx uji dengan Paket A (bagian 5), tanpa kode Rust baru.
Tiap langkah satu branch dan satu PR draft; tidak ada merge atau push ke master.

## 8. Keputusan yang dibutuhkan dari Tian
1. Setujui urutan 1, 2, 4, 3 (dan apakah 5 ditunda)?
2. Pesan galat 500 untuk `permissions` dan `permissions/role/[role]` (yang membocorkan pesan Prisma): ikuti ADR 018 (generik, hanya sisi Rust)?
3. `import-technicians`: apakah hitungan atas `pppoe_users` masih dalam batas "tanpa RADIUS/billing"?
4. Notifikasi dan instalatur (Paket B dan C): apakah pembagian penulis per operasi (Node membuat, Rust menandai/menghapus) diizinkan, atau tunggu sampai pembuatnya juga pindah?
5. Percobaan Nginx uji (bagian 5): setujui instans terpisah dengan Paket A? Saat Rust mati, penulisan gagal (usulan) atau jatuh ke Node?
6. Pemuat terpisah: mesin mana yang dipakai (laptop Tian, atau VM lain)?

## 9. Belum teruji / belum diketahui
Bentuk badan 500 bawaan Next.js untuk `import-technicians`; urutan kunci hasil Prisma `select` pada `settings/company`; urutan baris tanpa ORDER BY di MySQL versi lain; `toUpperCase` untuk karakter khusus; perilaku Nginx dengan PM2 cluster; semua angka performa pada data besar; ADR 020 (invalidasi) belum pernah diuji langsung dengan Redis aktif.
