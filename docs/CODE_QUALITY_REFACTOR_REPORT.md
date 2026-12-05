# Laporan Refactor Kualitas Kode

Pada tahap ini perubahan terbatas pada kelas Tailwind, CSS, dan teks UI. Tidak ada perubahan logika bisnis, API, auth, tenant, billing, atau integrasi.

## Dikerjakan
- Codemod terskrip untuk 145 file tsx (341 baris): gradient menjadi solid, shadow glow dan berat diperingan, `rounded-3xl` menjadi `rounded-2xl`. Codemod hanya mengubah string className statis; string dengan `${}` dan gradient gelap/scrim dilewati.
- Hapus 8 blob dekoratif dan 3 animasi ping/bounce.
- Hapus gradient teks di 9 judul.
- Ikon error kosong pada halaman pembayaran diganti `AlertCircle`.

- ESLint frontend: 0 error. Perbaikan: query `/api/admin/employees` yang hasilnya tidak dipakai di `admin/kepegawaian/absensi` (request ganda) dihapus, impor `showSuccess` tak terpakai, dua ternary-sebagai-pernyataan diubah ke `if/else`, satu `eslint-disable` yang tidak perlu dihapus.

- Komentar: 1107 komentar satu baris yang hanya mengulang kode ("// Get ...", "// Create ...", "// Check if ...") dihapus di 344 file backend, frontend, dan APK. Komentar dengan alasan teknis (mengandung "karena", "must", "never", "only", "—", dan sejenisnya) dipertahankan. Hasil transpile tanpa komentar identik sebelum dan sesudah untuk seluruh 344 file ts/tsx.
- Teks UI: 9 kalimat panjang di `id.json` diringkas, tanpa mengubah key atau placeholder.
- `console.log` backend (528): hampir semuanya berprefiks operasional (`[CoA]`, `[Webhook]`, `[AUTHORIZE]`, `[Disconnect]`, dsb.), jadi dipertahankan.
- IconButton APK: sudah punya tooltip hampir seluruhnya, tidak diubah.

- File tak terpakai (hasil `knip` + grep seluruh repo, tanpa importer, tanpa referensi dinamis) dihapus:
  - frontend: `app/customer/head.tsx` (konvensi `head.tsx` tidak didukung App Router; metadata PWA ada di `layout.tsx`), `components/genieacs/ParameterTree.tsx`, `components/network/FreeRadiusStatusCard.tsx`, `components/network/NetworkTopologyMap.tsx`, `lib/utils/validation.ts` (442 baris), dan tiga barrel `index.ts` yang tidak diimpor (`data-display`, `genieacs`, `layout`).
  - backend: `services/company.service.ts`, `services/session-monitor.service.ts`.
  - Dipertahankan walau dilaporkan knip: `components/ui/popover.tsx` (primitif shadcn), `server/db/repositories/*` (dipakai `features/*/queries.ts`), `wa-service.js` dan `tests/*` (entry point), `public/sw.js`, `production/ecosystem.config.js`.
- `docs/TYPE_SAFETY_EXCEPTIONS.md` disesuaikan dengan file yang dihapus.

## Dependency frontend tak terpakai (terverifikasi grep di `src`, config, dan script)
`@ducanh2912/next-pwa`, `@radix-ui/react-avatar`, `@radix-ui/react-dropdown-menu`, `@salfanet/shared-types`, `cross-env`, `next-intl`, `next-themes`, `zod`. `tw-animate-css` dipakai di `globals.css`.
Belum dihapus: `pnpm-lock.yaml` harus ikut diperbarui, dan itu tidak bisa dilakukan di sesi ini (paket `xlsx` dari cdn.sheetjs.com diblokir). Hapus bersama lockfile di lingkungan dengan akses penuh.

## Belum dikerjakan
Dead code lanjutan (butuh `knip`), duplikasi komponen, token warna (hex di className tidak dipetakan otomatis karena `globals.css` punya override mode terang per kelas palet, jadi perlu dilihat visual). Butuh `knip`/`depcheck` dan tinjauan per file; tidak dihapus tanpa bukti.

## Dependency yang dihapus
Tidak ada.
