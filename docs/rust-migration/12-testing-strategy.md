# 12 — Testing Strategy

## Kondisi sekarang

22 file test di `backend/tests/` (a.l. pembayaran konkuren, integritas RADIUS, cron lock, timezone, IDOR). Tidak ada script `test` di `backend/package.json` dan tidak ada workflow CI untuk backend. Test belum dijalankan dalam audit ini, jadi status lulusnya **tidak diketahui**. Langkah pertama: jalankan dan jadikan CI.

## Lapisan

| Jenis | Cakupan | Alat |
|---|---|---|
| Unit | uang, tanggal tagihan, expiry, parser OLT/RouterOS | `cargo test` |
| Characterization | rekam perilaku backend lama sebelum porting | script HTTP + snapshot DB |
| Contract / differential | request sama ke :3001 dan :3002, bandingkan status, header penting, JSON (abaikan field waktu/ID) | harness di `backend-rust/tests` |
| Integration | SQLx terhadap MariaDB/MySQL versi produksi dengan skema dari `prisma db push` | database test terpisah |
| Concurrency | webhook ganda, mark-paid vs webhook, auto-renewal ganda | test paralel |
| Failure | router/OLT/Redis/DB mati, worker restart, timeout | fault injection |
| Authorization | tiap endpoint × tiap role × tanpa token × token milik orang lain | tabel dari [08](08-feature-parity-matrix.md) |
| Load | profil dari access log | k6 / oha |
| Klien | `pnpm typecheck && pnpm build` frontend; smoke 5 APK | CI + manual |
| Operasional | backup/restore, install, update, rollback | VM |

## Aturan

- Differential test untuk mutasi dijalankan pada **dua salinan database** terpisah, bukan mirroring.
- Gateway hanya sandbox atau fixture signature. Tidak ada transaksi uang nyata.
- Fixture tidak memuat data pelanggan asli.

## Gate setiap commit Rust

```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
cargo build --release --workspace
```
