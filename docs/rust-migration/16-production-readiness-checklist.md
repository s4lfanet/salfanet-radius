# 16 — Production Readiness Checklist

Semua belum dicentang: belum ada implementasi.

## Fungsi
- [ ] Setiap baris [08](08-feature-parity-matrix.md) PARITY VERIFIED atau diputuskan dipensiunkan
- [ ] Setiap job [05](05-cronjob-inventory.md) punya tepat satu pemilik
- [ ] Frontend build dan 5 APK lulus smoke test

## Integritas data
- [ ] Test idempotensi dan konkurensi pembayaran lulus
- [ ] Rekonsiliasi keuangan dan RADIUS nol selisih
- [ ] Konvensi waktu terbukti pada data nyata anonim
- [ ] Backup dan restore diuji

## Keamanan
- [ ] Temuan CRITICAL dan HIGH di [10](10-security-risk-register.md) tertutup
- [ ] Matriks otorisasi lulus
- [ ] Tanpa secret di repo; log tidak memuat data sensitif
- [ ] Port internal hanya loopback
- [ ] `cargo audit` / `cargo deny` bersih

## Operasional
- [ ] Health, readiness, metrics, log rotation
- [ ] FreeRADIUS tetap menerima login saat API Rust direstart
- [ ] Install dan update teruji di Debian 12 dan 13
- [ ] Rollback diuji
- [ ] Benchmark dilaporkan
- [ ] Persetujuan pemilik
