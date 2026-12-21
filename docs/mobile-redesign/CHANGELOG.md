# Changelog redesain

## 2.0.25 (22 Des 2026)

- Admin: status perangkat ACS dibaca tanpa peduli huruf besar/kecil (API mengirim "Online"), jadi tidak lagi tampil Offline semua; filter Online/Offline ikut benar. Uji: `admin_app/test/acs_status_test.dart`.
- Semua versi APK dinaikkan bersama ke 2.0.25+125, `shared_ui` 2.0.25.

## 2.0.24 (18 Des 2026)
- Splash kelima APK menghormati `MediaQuery.disableAnimationsOf` (langsung ke keadaan akhir bila animasi dimatikan).
- Semua versi APK dinaikkan bersama ke 2.0.24+124, `shared_ui` 2.0.24.
- Dokumen konsolidasi `docs/mobile-redesign/*` ditambahkan.

Rilis sebelumnya: lihat `CHANGELOG.md` di root dan `docs/NATIVE_APK_PHASE_9_14_PROGRESS.md`.
