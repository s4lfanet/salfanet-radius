# Audit AI Slop

Audit statis atas repo `master` (commit `b27c4ccf`). Angka diukur dengan grep; belum ada tinjauan visual di browser atau perangkat.

Cakupan: `frontend/src` (321 file tsx), `backend/src` (755 file), `mobile/*` (5 APK + `shared_ui`, 534 file).

## Temuan

| # | Temuan | Lokasi | Sebelum | Prioritas | Status |
|---|--------|--------|---------|-----------|--------|
| 1 | Gradient pada ikon, tombol, kartu, header | 53 file tsx, terbanyak `admin/network/vpn-client`, `payment/success`, `evoucher/pay`, `daftar` | 172 | Tinggi | Dikerjakan. Sisa 18 (scrim gambar, latar login gelap, aksen dinamis) |
| 2 | Shadow glow berwarna dan shadow berat | 84x `shadow-[0_6px_16px_-6px_rgb(70_95_255/…)]`, 35x `shadow-[0_24px_60px…]`, 98x `shadow-lg/xl/2xl`, 33x shadow berwarna | ±250 (129 glow, 25 xl/2xl, sisanya berwarna/lg) | Tinggi | Dikerjakan |
| 3 | Gradient teks (`bg-clip-text`) pada judul | 9 file | 9 | Sedang | Dikerjakan |
| 4 | Blob blur dekoratif di halaman login | customer, admin, agen, teknisi | 8 | Sedang | Dikerjakan |
| 5 | `animate-ping`/`animate-bounce` dekoratif | `payment/success`, `payment/pending` | 3 | Rendah | Dikerjakan. `animate-pulse` indikator live dan skeleton dipertahankan |
| 6 | Emoji dekoratif pada label UI | 40 file, 124 baris | 124 | Sedang | Dikerjakan untuk label UI (44 baris). Sisa: template pesan, marker peta, ikon tab di `pppoe/users/new` |
| 7 | `rounded-3xl` | 2 file | beberapa | Rendah | Dikerjakan |
| 8 | Teks error generik ("Oops!") | `payment/success`, `payment/pending` | 2 | Rendah | Dikerjakan. Ikon error juga kosong, diganti `AlertCircle` |
| 9 | Warna hex hardcoded di tsx | seluruh frontend | 493 | Sedang | Belum |
| 10 | Aturan `!important` di `globals.css` yang bergantung pada kelas gradient dan `text-white` | `globals.css` baris 521–617, 889–915 | n/a | Tinggi | Disesuaikan agar teks putih tetap terbaca pada kelas solid baru |
| 11 | Shadow glow dan gradient di APK | `company_brand.dart` (4 app), `azure.dart` teknisi | 5 | Rendah | Dikerjakan (blur 24–28 menjadi 12) |
| 12 | Gradient splash/login/saldo APK | splash 5 app, login teknisi, saldo agen | 11 | Rendah | Dipertahankan: area branding dan welcome |
| 13 | `console.log` di backend | `backend/src` | 528 | Sedang | Belum. Perlu dipilah: log operasional (cron, RADIUS, webhook) tidak boleh dihapus |
| 14 | Kartu bersarang, stat card tak simetris, header tinggi | belum diukur | — | Sedang | Belum |
| 15 | Dependency dan kode tak terpakai | `depcheck` frontend: 8 paket tak terpakai; ESLint: 1 query ganda, 1 impor | 8 paket | Sedang | Kode dibersihkan. Paket dicatat, belum dihapus (perlu update lockfile) |
| 16 | Komentar yang hanya mengulang kode | belum diaudit | — | Rendah | Belum |

## Bukan slop (sengaja dipertahankan)

- Font Plus Jakarta Sans sudah dipakai web (`layout.tsx`) dan APK (`PlusJakartaSans`).
- Gradient pada scrim gambar (`from-black/70 to-transparent`), area chart, splash, dan header welcome.
- `debugPrint` pada push service APK: dipakai untuk diagnosis kegagalan FCM.
- Emoji pada template WhatsApp, Telegram, email, dan push.
