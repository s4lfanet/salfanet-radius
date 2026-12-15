# Audit payment gateway (15 Des 2026)

| Gateway | Yang dipakai | Hasil cek dokumentasi resmi | Tindak lanjut |
|---|---|---|---|
| Midtrans | Snap, SDK `midtrans-client` 1.4.3, webhook SHA512 | Tidak ada paksaan migrasi. API Core berbasis BI-SNAP bersifat opsional (lewat sales Midtrans). | Tidak ada |
| Xendit | Invoice API lewat `xendit-node` 7.0.0, webhook token | Invoice/Payment Links ditandai legacy; tetap berfungsi tetapi tanpa channel atau fitur baru. Pengganti: Payment Sessions. Tanpa tanggal penghentian. | Rencanakan migrasi ke Payment Sessions (PR terpisah) |
| Duitku | API v2 inquiry, signature MD5 | Tidak ditemukan pengumuman perubahan. Dokumentasi resmi tidak terbaca penuh saat audit. | Pantau docs.duitku.com |
| Tripay | Transaction create, callback HMAC-SHA256 body | Tidak ditemukan informasi perubahan. Dokumentasi resmi tidak terbaca saat audit. | Pantau tripay.co.id/developer |
| QRIS Mandiri | Milik sendiri | Tidak bergantung API pihak lain | Tidak ada |

## Perbaikan di kode

- Webhook Duitku dan Tripay kini ditolak (500) di produksi bila API key atau private key belum diisi,
  sama seperti Midtrans dan Xendit. Sebelumnya verifikasi dilewati tanpa kunci.
- Respons error webhook tidak lagi memuat detail galat internal (hanya tercatat di log).
- Duitku `transactionStatus`: alamat tidak lagi memuat `/merchant` dua kali.
- Duitku daftar metode: jam signature memakai WIB eksplisit, bukan jam server.
