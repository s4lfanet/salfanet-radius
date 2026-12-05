# Penyempurnaan Design System

Identitas Azure Ocean (primary `#465fff`) dipertahankan.

## Aturan efek (web)
- Warna solid secara default. Gradient hanya untuk scrim gambar, area chart, latar login gelap, dan welcome/branding.
- Shadow: `shadow-sm` untuk tombol dan elemen kecil, `shadow-md` untuk hover, `shadow-lg` untuk dropdown dan modal. Tanpa shadow berwarna.
- Radius: input dan tombol `rounded-lg`, kartu `rounded-xl`/`rounded-2xl`, modal `rounded-2xl`. `rounded-3xl` tidak dipakai.
- Tanpa gradient teks dan tanpa blob blur dekoratif.
- Ikon: `lucide-react`. Emoji hanya di template pesan.

## Perubahan token
- `globals.css`: aturan "teks putih di dalam parent berwarna" (mode terang) kini mencakup kelas solid `bg-primary`, `bg-brand-500`, dan warna aksen yang menggantikan gradient. Tanpa ini ikon putih di dalam kotak ikon berubah gelap di mode terang.
- `.text-white[class*="bg-brand-"]` ditambahkan pada aturan elemen yang sama.

## APK
- `company_brand.dart` dan `azure.dart`: shadow glow dikurangi (blur 12, alpha 0.10–0.18).
- Skala tipografi dari pekerjaan sebelumnya (#144) tidak diubah.
