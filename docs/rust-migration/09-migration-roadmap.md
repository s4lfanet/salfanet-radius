# 09 — Migration Roadmap

```mermaid
flowchart LR
    P0[0 Audit] --> H[0.5 Hotfix + staging]
    H --> P1[1 Fondasi]
    P1 --> P2[2 Polling jaringan]
    P2 --> P3[3 API baca]
    P3 --> P4[4 Manajemen jaringan]
    P4 --> P5[5 Worker]
    P5 --> P6[6 Operasional]
    P6 --> P7[7 Billing]
    P7 --> P8[8 Auth final]
    P8 --> P9[9 Performa]
    P9 --> P10[10 Cutover]
```

**Tambahan terhadap rencana awal: phase 0.5.** Berisi perbaikan di backend Node.js (R-01, R-02, R-07 sampai R-10, R-12, R-14), uji R-04, dan penyediaan staging. Ini mengubah business logic backend lama sehingga **butuh persetujuan terpisah**.

Catatan urutan: verifikasi auth (JWE, JWT, sesi, RBAC) sudah diperlukan di phase 1. Phase 8 hanya finalisasi dan hardening. Isolir, reaktivasi, dan auto-renewal pindah bersama billing (phase 7), bukan bersama worker (phase 5).

## Kompleksitas

Skala relatif dari jumlah endpoint, ukuran kode, dan ketergantungan eksternal. Bukan estimasi waktu.

| Phase | Endpoint (heuristik) | Kompleksitas | Penentu utama |
|---|---:|---|---|
| 1 | 0 | M | JWE NextAuth, konvensi waktu |
| 2 | 80 | XL | OLT multi-vendor, protokol RouterOS, butuh perangkat |
| 3 | 235 | L | Volume; logika query di handler |
| 4 | 198 | XL | Efek ke perangkat, dua mode auth, shell/VPN |
| 5 | 10 (+ job) | L | Kepemilikan job, antrean |
| 6 | 195 | L | Upload, absensi, gaji, tiket |
| 7 | 93 | XL | Integritas uang, 5 gateway, banyak jalur pelunasan (webhook, kolektor, admin, manual, auto-renewal) |
| 8 | 18 | M | Hardening |

## Rincian per phase

Rollback umum: lihat [14](14-rollback-strategy.md). Test umum: lihat [12](12-testing-strategy.md). Setiap phase juga memerlukan `cargo fmt`, `clippy -D warnings`, `test`, `build --release` bersih.

### Phase 0.5 — Hotfix dan staging
- **Objective:** menutup celah aktif dan menyediakan tempat uji.
- **Scope / files:** route dan service pada temuan di atas; `sites-enabled/default`; `updater.sh`.
- **Implementasi:** [ ] hotfix per temuan [ ] staging Debian + MariaDB/MySQL + FreeRADIUS + data anonim [ ] CI backend (typecheck, test)
- **Test:** [ ] regresi per hotfix [ ] `radtest` dengan backend mati
- **Security:** negative test untuk tiap celah
- **Risk:** HIGH (menyentuh produksi bila dirilis)
- **Benchmark:** ambil baseline [11](11-benchmark-baseline.md)
- **Rollback:** revert commit
- **DoD:** temuan CRITICAL tertutup atau diterima tertulis; staging hidup; baseline terisi

### Phase 1 — Fondasi Rust
- **Objective:** Rust API hidup di 127.0.0.1:3002 berdampingan, tanpa trafik pengguna.
- **Scope:** config, server, shutdown, request id, log, error, pool SQLx, redis opsional, verifikasi auth semua aktor, RBAC, validasi, rate limit, timeout, body limit, health, readiness, metrics, OpenAPI.
- **Files:** `backend-rust/**` (baru), `.github/workflows/`.
- **Implementasi:** [ ] workspace [ ] tipe waktu dan uang [ ] JWE/JWT/sesi [ ] RBAC satu query [ ] observability
- **Test:** [ ] vektor JWE/JWT dari Node [ ] bcrypt dan TOTP [ ] matriks permission sama dengan `getUserPermissions` [ ] round-trip DateTime
- **Security:** [ ] secret hanya dari env, tanpa fallback [ ] bind loopback [ ] redaksi log
- **Risk:** MEDIUM
- **Benchmark:** RAM idle
- **Rollback:** hentikan service; tidak ada perubahan data
- **DoD:** lihat [15](15-implementation-progress.md#definition-of-done-phase-1)

### Phase 2 — Polling jaringan (read-only)
- **Objective:** polling konkuren dengan batas, hasil setara.
- **Scope:** status router, sesi PPPoE/hotspot, resource, trafik, accounting, OLT/ONU, optical, GenieACS.
- **Files:** `lib/olt/*`, `services/mikrotik/*`, `lib/genieacs/*`.
- **Implementasi:** [ ] adapter per vendor [ ] semaphore global + per perangkat [ ] timeout, backoff, cancel [ ] shadow tanpa tulis
- **Test:** [ ] fixture per vendor [ ] perangkat lambat/offline
- **Security:** [ ] tanpa shell [ ] validasi host
- **Risk:** HIGH. Shadow polling menambah beban ke perangkat nyata; atur jadwal bergantian.
- **Benchmark:** durasi siklus polling
- **Rollback:** matikan worker Rust
- **DoD:** hasil shadow cocok selama periode yang disepakati; ownership `olt_poll`, `acs_alert` dipindah

### Phase 3 — API baca
- **Objective / scope:** endpoint GET dashboard, pelanggan, profil, area, router, statistik, invoice, laporan.
- **Files:** `app/api/**` sesuai [08](08-feature-parity-matrix.md).
- **Implementasi:** [ ] per modul [ ] routing Nginx per path dan method
- **Test:** [ ] differential test [ ] pagination, filter, sort, timezone, null
- **Security:** [ ] permission dan cakupan area [ ] IDOR
- **Risk:** MEDIUM. GET yang ternyata menulis (cek kolom Side effect di [02](02-api-inventory.md)) tidak boleh di-mirror.
- **Benchmark:** p50/p95/p99
- **Rollback:** ubah upstream Nginx
- **DoD:** modul berstatus PARITY VERIFIED

### Phase 4 — Manajemen jaringan
- **Objective / scope:** CRUD PPPoE/hotspot/profil, sync MikroTik dan RADIUS, CoA, voucher, router, OLT, GenieACS, VPN.
- **Files:** `services/pppoe.service.ts`, `hotspot.service.ts`, `mikrotik/*`, `radius/*`.
- **Implementasi:** [ ] verifikasi keadaan sebelum mengulang perintah [ ] audit trail [ ] kedua mode auth
- **Test:** [ ] CHR + FreeRADIUS [ ] offline, timeout, retry
- **Security:** [ ] tanpa shell [ ] sudoers sempit
- **Risk:** HIGH
- **Benchmark:** generate voucher, sinkron RADIUS
- **Rollback:** alihkan writer, lalu rekonsiliasi RADIUS
- **DoD:** rekonsiliasi nol selisih di staging

### Phase 5 — Worker dan scheduler
- **Objective / scope:** antrean, scheduler, job non-billing ([05](05-cronjob-inventory.md)).
- **Files:** `cron-runner.ts`, `server/cron/*`, `external-task*.ts`, `schema.prisma`.
- **Implementasi:** [ ] flag pemilik job [ ] lease, retry, dead letter, riwayat [ ] jadwal terlewat dari konfigurasi
- **Test:** [ ] restart di tengah job [ ] dua instance
- **Security:** [ ] payload task tanpa secret di log
- **Risk:** HIGH. **Prasyarat:** R-03 selesai.
- **Rollback:** kembalikan flag pemilik
- **DoD:** tiap job tepat satu pemilik

### Phase 6 — Modul operasional
- **Objective / scope:** admin, teknisi, kolektor non-uang, absensi, geofencing, selfie, tiket, work order, inventaris, peta FTTH, notifikasi.
- **Implementasi:** [ ] multipart dan kompresi gambar setara `sharp` [ ] lokasi file sama [ ] FCM
- **Test:** [ ] contract multipart [ ] smoke tiap APK
- **Security:** [ ] upload, path traversal, akses per role
- **Risk:** MEDIUM
- **Rollback:** upstream Nginx
- **DoD:** 5 APK lulus smoke test

### Phase 7 — Billing dan keuangan
- **Objective / scope:** invoice, pembayaran, ledger, gateway, kolektor, agen, saldo, isolir, reaktivasi, gaji/kasbon yang menyentuh ledger.
- **Files:** `services/payment/*`, `services/billing/*`, `cron/invoice-jobs.ts`, `auto-isolir.ts`, seluruh penulis status `PAID`.
- **Implementasi:** [ ] satu fungsi settlement untuk semua jalur [ ] constraint unik setelah data dibersihkan [ ] outbox
- **Test:** [ ] webhook ganda dan konkuren [ ] crash di tiap titik [ ] nominal dan pembulatan [ ] sandbox saja
- **Security:** [ ] signature, replay, amount
- **Risk:** CRITICAL
- **Rollback:** drain writer + rekonsiliasi, bukan sekadar balik route
- **DoD:** rekonsiliasi keuangan nol selisih; tidak ada dual write

### Phase 8 — Auth final dan hardening
- **Scope:** endpoint login/OTP, CSRF untuk mutasi berbasis cookie, rotasi sesi, rate limit.
- **Test:** negative test seluruh endpoint per role
- **Risk:** HIGH
- **DoD:** matriks otorisasi lengkap hijau

### Phase 9 — Performa dan hardening produksi
- **Scope:** profiling, query, pool, load test.
- **Risk:** MEDIUM
- **DoD:** hasil dilaporkan apa adanya terhadap baseline

### Phase 10 — Cutover dan pensiun backend lama
- **Scope:** installer biner, systemd, updater, kepemilikan migration ke SQLx.
- **Risk:** HIGH
- **DoD:** [16](16-production-readiness-checklist.md) penuh dan disetujui
