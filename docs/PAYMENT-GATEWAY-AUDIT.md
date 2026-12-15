# Audit payment gateway (15 Des 2026)

| Gateway | Yang dipakai | Hasil cek dokumentasi resmi | Tindak lanjut |
|---|---|---|---|
| Midtrans | Snap, SDK `midtrans-client` 1.4.3, webhook SHA512 | Tidak ada paksaan migrasi. API Core berbasis BI-SNAP bersifat opsional (lewat sales Midtrans). | Tidak ada |
| Xendit | Payment Session (`POST /sessions`, mode PAYMENT_LINK) sejak 15 Des 2026; sebelumnya Invoice API | Kebijakan harga resmi Xendit: akun yang masih memakai API lama dikenai Monthly Maintenance Fee USD 250 per bulan sejak 1 Okt 2026. | Sudah dimigrasikan. Atur webhook Payment Session di Dashboard Xendit (lihat bawah) |
| Duitku | API v2 inquiry, signature MD5 | Tidak ditemukan pengumuman perubahan. Dokumentasi resmi tidak terbaca penuh saat audit. | Pantau docs.duitku.com |
| Tripay | Transaction create, callback HMAC-SHA256 body | Tidak ditemukan informasi perubahan. Dokumentasi resmi tidak terbaca saat audit. | Pantau tripay.co.id/developer |
| QRIS Mandiri | Milik sendiri | Tidak bergantung API pihak lain | Tidak ada |

## Perbaikan di kode

- Webhook Duitku dan Tripay kini ditolak (500) di produksi bila API key atau private key belum diisi,
  sama seperti Midtrans dan Xendit. Sebelumnya verifikasi dilewati tanpa kunci.
- Respons error webhook tidak lagi memuat detail galat internal (hanya tercatat di log).
- Duitku `transactionStatus`: alamat tidak lagi memuat `/merchant` dua kali.
- Duitku daftar metode: jam signature memakai WIB eksplisit, bukan jam server.

## Migrasi Xendit ke Payment Session

- Tautan bayar dibuat lewat `POST https://api.xendit.co/sessions` (auth Basic, secret key sebagai username). Masa berlaku 24 jam
  seperti Invoice lama (bawaan Xendit hanya 30 menit). Alamat kembali hanya dikirim bila HTTPS.
- Webhook: `payment_session.completed` dianggap lunas, `payment_session.expired` kedaluwarsa. Diverifikasi lewat header
  `x-callback-token` (Xendit tidak menandatangani body). Webhook invoice legacy tetap diterima untuk invoice yang sudah terbit.
- **Yang perlu dilakukan sekali di Dashboard Xendit** (bukan di VPS): Settings, Webhooks, isi URL
  `https://<domain>/api/payment/webhook` untuk notifikasi Payment Session (Completed dan Expired). Tanpa itu pembayaran
  berhasil tetapi tagihan tidak otomatis lunas. Token verifikasi memakai yang sudah tersimpan di Salfanet.
- Email dan nomor telepon pelanggan tidak dikirim ke Xendit (Xendit memvalidasi formatnya dan session ini tidak mengirim notifikasi).
- Paket `xendit-node` tidak lagi dipakai kode; masih terpasang di `package.json` dan bisa dihapus dengan `pnpm remove xendit-node`.
