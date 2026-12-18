# Arah Desain

Arah yang sudah dipilih dan dipakai: **Refined Native Material** (Material 3, permukaan netral, aksen warna per role). Rincian dan alasan ada di `docs/NATIVE_APK_PREMIUM_DESIGN_SPEC.md` (§1 prinsip, §2 warna, §3 tipografi) dan `docs/AZURE_OCEAN_DESIGN_SYSTEM.md`.

Tiga alternatif yang diminta master prompt (Modern Enterprise, Premium Soft Surface, Refined Native Material) tidak dibuat ulang: arah sudah terpasang di kelima app dan diubah sekarang akan membatalkan pekerjaan fase 1–14 sebelumnya. Jika Tian ingin membandingkan arah lain, itu pekerjaan baru yang perlu keputusan.

## Aturan anti-AI-slop (ringkas)
- Hierarki lewat ukuran, bobot, dan spasi; satu aksi utama per layar.
- Role = aksen identitas, bukan cat seluruh layar.
- Tanpa gradien dekoratif, glassmorphism, neon, kartu bersarang, ikon emoji.
- Status tidak boleh hanya warna (wajib ikon/teks).
- Kontras teks ≥ 4,5:1 (diuji di `shared_ui/test/contrast_audit_test.dart`).
- Audit lengkap: `docs/AI_SLOP_AUDIT.md`, `docs/flutter-ui-refinement/07-anti-ai-slop-audit.md`.
