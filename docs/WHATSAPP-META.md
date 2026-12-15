# WhatsApp Cloud API resmi Meta

Provider "WhatsApp Cloud API (Meta resmi)" mengirim lewat WhatsApp Business Platform milik Meta.
Tanpa SMS, tanpa BSP, tanpa biaya platform tambahan: hanya tarif per pesan dari Meta
(utility sekitar Rp 357 per pesan, belum PPN; cek kartu harga Meta terbaru).

## Yang perlu disiapkan di Meta

1. Akun Meta Business terverifikasi dan WhatsApp Business Account (WABA).
2. Nomor telepon yang didaftarkan ke WABA. Catat **Phone Number ID** (WhatsApp Manager, Phone numbers).
3. **Access token permanen**: Business Settings, Users, System users, buat system user, beri aset WABA,
   lalu buat token dengan izin `whatsapp_business_messaging` dan `whatsapp_business_management`.
4. Metode pembayaran di WABA.
5. Sebuah **template** kategori *Utility*, bahasa Indonesia (`id`), dengan satu variabel. Contoh isi body:

   ```
   Halo, ada pemberitahuan dari layanan internet Anda:

   {{1}}

   Terima kasih.
   ```

   Variabel tidak boleh berada di awal atau akhir body. Beri nama, misalnya `salfanet_notifikasi`.

## Di Salfanet

Admin, WhatsApp, Providers, Tambah:

| Kolom | Isi |
|---|---|
| Tipe | WhatsApp Cloud API (Meta resmi) |
| Access Token | token permanen System User |
| Phone Number ID | angka dari WhatsApp Manager |
| Nama template | `salfanet_notifikasi` (nama template di Meta) |
| Bahasa | `id` |

Gunakan tombol Test dengan nomor sendiri. Provider bisa disusun berprioritas bersama provider lain;
bila Meta gagal, Salfanet lanjut ke provider berikutnya.

## Cara kerja pengiriman

- Pesan dikirim sebagai **teks bebas** lebih dulu. Ini gratis dan berhasil bila pelanggan membalas dalam 24 jam terakhir.
- Bila Meta menolak dengan kode 131047 (di luar jendela 24 jam), pesan dikirim ulang memakai **template**,
  dengan seluruh isi pesan masuk ke `{{1}}`. Baris baru diganti ` | ` karena parameter template tidak boleh berisi baris baru.
- Tanpa nama template, pesan di luar jendela 24 jam ditolak dengan petunjuk perbaikan yang jelas.

## Batasan saat ini

- Hanya pengiriman. Status terkirim/dibaca dan balasan pelanggan (webhook Meta) belum diproses.
- Template memakai satu variabel berisi seluruh pesan, bukan template terpisah per jenis pesan.
  Meta dapat menolak atau menurunkan kualitas template yang terlalu umum.
- Template kategori *Authentication* (OTP dengan tombol salin) belum didukung; OTP dikirim lewat template Utility.

## BSP resmi lain: 360dialog dan Twilio

Keduanya penyedia resmi (BSP) WhatsApp Business API dengan cara kerja yang sama: teks bebas dulu,
lalu template bila di luar jendela 24 jam. Pilih tipe di Admin, WhatsApp, Providers.

| | 360dialog | Twilio |
|---|---|---|
| API Key | D360-API-KEY dari 360dialog Hub | `AccountSid:AuthToken` |
| Nomor pengirim | tidak perlu | nomor WhatsApp, mis. `+14155238886` |
| Template | nama template + bahasa | Content SID (`HX...`) |

Alamat server dikunci ke host resmi masing-masing agar kunci tidak terkirim ke tempat lain.
Biaya mengikuti tarif BSP ditambah tarif Meta.

## Qiscus dan Mekari Qontak

| | Qiscus | Mekari Qontak |
|---|---|---|
| API Key | `AppID:SecretKey` | access token API |
| Nomor Pengirim | Channel ID | Channel Integration ID |
| Template | `namespace/nama_template` (opsional, untuk di luar 24 jam) | Message Template ID (wajib) |
| Cara kirim | teks bebas dulu, template bila ditolak | selalu template |

- **Qiscus**: dokumentasi Qiscus tidak mencantumkan kode galat untuk pesan di luar 24 jam, jadi
  galat 4xx selain kredensial dicoba ulang sebagai template. Namespace dan nama ada di
  Outbound, WhatsApp Broadcast Template.
- **Qontak**: hanya mendukung kirim lewat template (broadcast direct), tanpa teks bebas, sehingga
  setiap pesan memakai template dan tarifnya mengikuti kategori template. Template butuh satu
  variabel body `{{1}}`. Alamat dikunci ke `service-chat.qontak.com` dengan token Bearer;
  akun yang memakai gerbang Mekari (HMAC) belum didukung.
