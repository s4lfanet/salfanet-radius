# Rencana Penyempurnaan Profesional

Branch: `refactor/professional-quality-remove-ai-slop`. Tidak di-merge sebelum disetujui.

## Tahap selesai
1. Audit statis (`AI_SLOP_AUDIT.md`).
2. Web: gradient, shadow, gradient teks, blob login, animasi dekoratif, emoji label UI, teks "Oops!".
3. APK: shadow glow logo dan header teknisi. Versi pubspec dinaikkan (admin, agen, kolektor, teknisi).

## Tahap berikutnya (perlu keputusan atau waktu tinjauan visual)
1. Token warna: ganti hex hardcoded (493 tempat) dengan token `--ao-*` / kelas tema, per halaman.
2. Kartu bersarang dan stat card: butuh tinjauan visual per halaman.
3. Dead code, impor, dependency: jalankan `knip`/`depcheck`, hapus hanya yang terbukti.
4. `console.log` backend: ganti logger terpusat untuk log operasional, hapus log debug.
5. Komentar: hapus yang mengulang kode.
6. Teks UI di `id.json` (±196 KB): ringkas kalimat panjang.
7. Aksesibilitas: label ikon-saja, kontras, target sentuh 48dp (APK).
8. Screenshot sebelum dan sesudah, uji Flutter.
