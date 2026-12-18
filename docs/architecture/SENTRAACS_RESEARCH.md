# Riset SentraACS (Phase 1)

## Status: tidak dapat dikerjakan dari sini
- `https://github.com/sentraacs/deploy` ditolak allowlist sesi untuk WebFetch; dua pencarian web tidak menemukan repo tersebut (hanya proyek GenieACS/ACS lain yang tidak terkait).
- Image `ghcr.io/sentraacs/app:latest` tidak bisa ditarik/dianalisis di sandbox ini (tidak ada Docker, jaringan hanya allowlist).

## Verified / Inferred / Unverified
- Verified: tidak ada. Tidak satu pun klaim tentang arsitektur, RAM, Rust, atau PostgreSQL SentraACS yang bisa dikonfirmasi.
- Inferred dari master prompt (bukan bukti): SentraACS memakai PostgreSQL, binary tunggal dengan frontend tertanam, mode Lite/Full.
- Unverified: semua angka efisiensi RAM/CPU SentraACS.

Perbandingan teknologi (BENCHMARK, `TECHNOLOGY_COMPARISON.md`) **tidak dibuat** karena akan berupa karangan. Untuk melanjutkan: tempel isi `docker-compose.yml`/README repo tersebut ke chat, atau unggah sebagai file.
