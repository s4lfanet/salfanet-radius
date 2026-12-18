# 13 — Deployment Strategy (Strangler Fig)

```mermaid
flowchart LR
    subgraph Awal
      N1[Nginx] --> L1[Node :3001]
    end
    subgraph Transisi
      N2[Nginx] -->|default| L2[Node :3001]
      N2 -->|daftar path + method| R2[Rust :3002]
    end
    subgraph Final
      N3[Nginx] --> R3[Rust]
    end
```

`/api/auth/*` tetap ke frontend :3000 di semua tahap. Baileys tetap di 127.0.0.1:4000.

## Routing

- Daftar endpoint yang dipindah disimpan sebagai file include Nginx yang dihasilkan, sehingga mengaktifkan/membatalkan = ganti file + `nginx -t && nginx -s reload`.
- Routing berdasarkan method (GET pindah, POST pada path sama belum) memakai `map $request_method`.
- **Port 3001 punya dua pemanggil di luar Nginx:** FreeRADIUS (`mods-available/rest`) dan cron runner (`CRON_API_URL`), serta frontend (`BACKEND_URL`). Cutover Nginx tidak memindahkan ketiganya; ubah masing-masing secara eksplisit.

## Biner dan service

- CI membangun `x86_64` dan `aarch64` Linux (glibc setua Debian 12), dengan SHA-256.
- Pasang ke `/opt/salfanet/releases/<versi>/`, aktifkan lewat symlink (ganti atomik), simpan versi sebelumnya.
- systemd `salfanet-api.service`, `salfanet-worker.service`; user khusus; env file `0600`; sudoers sempit hanya untuk perintah yang diperlukan.
- VPS pelanggan tidak mengompilasi Rust.
- Update: backup terverifikasi → pasang → migration skema (tetap Prisma) → restart → health check → rollback otomatis bila gagal.

## Prasyarat sebelum rilis pertama

1. R-03: updater tidak lagi memakai `--accept-data-loss` untuk jalur otomatis.
2. R-04: hasil uji FreeRADIUS dengan backend mati.
3. Installer lama tetap berfungsi selama transisi.

Tidak ada push, merge, atau deploy tanpa persetujuan.
