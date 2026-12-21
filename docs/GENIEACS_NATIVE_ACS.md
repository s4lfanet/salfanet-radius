# Native ACS (Salfanet NMS) sebagai server ACS

Salfanet Radius dapat memakai **GenieACS asli** atau **Native ACS Salfanet NMS**. Pilih di *Admin → GenieACS → Pengaturan → Penyedia ACS*.

## Langkah
1. **NMS** → Kustomisasi → buat token API (`acs:read,acs:write`; tambah `acs:reset` hanya bila perlu factory reset). Salin token `snms_...`.
2. **Radius** → Pengaturan GenieACS → pilih *Native ACS (Salfanet NMS)*.
3. URL: `http://IP-NMS:PORT/api/v1/acs/nbi`; username bebas (mis. `radius`); password = token. Tes Koneksi → Simpan.

Perubahan skema (`genieacs_settings.provider`, default `genieacs`) diterapkan otomatis oleh updater; instalasi lama tetap memakai GenieACS asli.

## Perbedaan
- Didukung: daftar/detail perangkat, refresh, baca/ubah parameter, reboot, tambah/hapus objek, tugas, fault.
- Factory reset: hanya token dengan `acs:reset`. Download firmware dan hapus perangkat: tidak didukung.
- Preset, Provision, Virtual Parameter, VP Script, Config: tidak dipakai (menu disembunyikan); atur lewat Provisioning/Preset di NMS.
- Batas 100 permintaan/menit per token NMS.

Dokumentasi endpoint sisi NMS: `docs/acs/NBI_API.md` di repo Salfanet NMS.
