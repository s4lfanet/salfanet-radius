# Log dan penelusuran masalah

Panduan singkat untuk mencari penyebab error di VPS.

## Cara membaca log

```bash
pm2 logs salfanet-backend --lines 300          # log terbaru
pm2 logs salfanet-backend --err --lines 300    # hanya error dan peringatan
pm2 logs salfanet-backend --lines 2000 --nostream | grep '"level":"error"'
```

Di produksi setiap kejadian adalah satu baris JSON: `t` (waktu), `level`, `scope` (bagian
aplikasi, mis. `pppoe.users`), `msg`, `err` (nama, pesan, stack), dan konteks lain.
Nilai sensitif (password, token, secret, cookie, authorization, OTP) otomatis disamarkan.

## Mencari satu kejadian dengan requestId

Bila route gagal, klien menerima:

```json
{ "error": "Internal server error", "requestId": "a1b2c3d4e5f6" }
```

Header `X-Request-Id` berisi nilai yang sama. Cari di log:

```bash
pm2 logs salfanet-backend --lines 5000 --nostream | grep a1b2c3d4e5f6
```

Bila nginx meneruskan header `x-request-id`, ID yang sama dipakai di log nginx dan backend.

## Menulis log di kode

```ts
import { createLogger } from '@/lib/logger';
const log = createLogger('pembayaran.webhook');

log.info('Pembayaran diterima', { invoiceId });
log.warn('Tanda tangan tidak cocok', { provider });
log.error('Gagal memperbarui tagihan', error, { invoiceId });
```

Level diatur lewat `LOG_LEVEL` (`debug`, `info`, `warn`, `error`); bawaan `info` di produksi.

## Menangani error di route

```ts
import { routeError } from '@/lib/route-error';

} catch (error) {
  return routeError('pppoe.users', error, request);
}
```

Atau bungkus seluruh handler dengan `withErrorHandling('scope', handler)`.
Detail error hanya masuk log server, tidak dikirim ke klien.

## Status migrasi

Route lain masih memakai `console.error`. Ganti bertahap saat menyentuh route tersebut,
mulai dari jalur pembayaran, RADIUS, dan pembaruan sistem.

## Rollback saat update web gagal

Updater (Pengaturan > Pembaruan Sistem) kini mencadangkan build yang sedang berjalan ke
`backend/.next.prev` dan `frontend/.next.prev` sebelum membangun yang baru.

- Build gagal: build lama dipulihkan, aplikasi tetap berjalan di versi sebelumnya.
- Setelah restart, backend (`/api/health`) dan frontend (`/`) diperiksa sampai 90 detik. Bila tidak
  menjawab, build dan commit sebelumnya dipulihkan, PM2 dimuat ulang, dan status update menjadi
  galat dengan keterangan "Versi sebelumnya dipulihkan".
- Database tidak dipulihkan (prisma db push bersifat aditif).
- Rincian langkah ada di log update: `/var/www/salfanet-radius/.update/update.log` atau lihat
  tombol log di halaman Pembaruan Sistem.
- Berlaku mulai update berikutnya setelah rilis ini terpasang, karena skrip updater yang sedang
  berjalan masih milik versi lama.
