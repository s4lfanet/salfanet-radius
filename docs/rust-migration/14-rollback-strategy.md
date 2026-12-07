# 14 — Rollback Strategy

```mermaid
flowchart TD
    A[Masalah terdeteksi] --> B{Endpoint menulis?}
    B -- tidak --> C[Alihkan Nginx ke Node, reload]
    B -- ya --> D[Hentikan terima request baru di Rust]
    D --> E[Drain request dan worker]
    E --> F[Inventaris yang sudah commit dan side effect terkirim]
    F --> G[Rekonsiliasi DB, RADIUS, MikroTik, ledger]
    G --> H[Pindahkan ownership ke Node]
    H --> I[Smoke test dan monitor]
```

| Jenis | Rollback | Yang harus diperiksa |
|---|---|---|
| Baca | Ubah upstream | — |
| Mutasi jaringan | Alur di atas | `radius_reconciliation`, PPP secret, sesi aktif |
| Job | Kembalikan flag pemilik | `cron_lock`, `external_task` berstatus `PROCESSING` |
| Billing | Alur di atas | `financial_reconciliation`, webhook yang diterima selama jendela masalah, notifikasi yang sudah terkirim |
| Biner | Symlink ke versi sebelumnya | health check |
| Skema | Tidak di-rollback destruktif; hanya expand-contract | kolom baru harus nullable atau punya default |

Aturan: setiap task `external_task` yang dibuat Rust harus bisa diproses Node.js (operasi dan bentuk payload sama) selama keduanya masih hidup, agar rollback tidak meninggalkan task yatim.

Pemicu rollback (ambang disepakati sebelum cutover): error rate, p95, selisih rekonsiliasi di atas nol untuk uang, kegagalan login RADIUS.
