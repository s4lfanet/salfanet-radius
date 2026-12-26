---
version: alpha
name: Salfanet Radius Web
description: Acuan huruf dan responsif web Salfanet Radius. Warna, sidebar, menu pintas, dan kartu mengikuti Azure Ocean.
typography:
  page-title: { fontFamily: Plus Jakarta Sans, fontSize: 22px, lineHeight: 30px, fontWeight: 700 }
  section-title: { fontFamily: Plus Jakarta Sans, fontSize: 14px, lineHeight: 21px, fontWeight: 600 }
  body: { fontFamily: Plus Jakarta Sans, fontSize: 13px, lineHeight: 19px, fontWeight: 400 }
  table: { fontFamily: Plus Jakarta Sans, fontSize: 12px, lineHeight: 18px, fontWeight: 400 }
  caption: { fontFamily: Plus Jakarta Sans, fontSize: 11px, lineHeight: 16px, fontWeight: 400 }
  technical: { fontFamily: IBM Plex Mono, fontSize: 12px, lineHeight: 18px, fontWeight: 400 }
---

## Overview

Warna, sidebar, menu pintas, kartu, dan tombol mengikuti `docs/AZURE_OCEAN_DESIGN_SYSTEM.md`. Jangan mengubah bentuknya tanpa persetujuan pemilik.

## Typography

- Skala: 11, 12, 13, 14, 16, 18, 22, 26px, diatur di `src/app/globals.css`. Tidak ada teks di bawah 11px; pakai kelas skala, bukan `text-[..px]`.
- Pengecualian: tombol Beli di halaman e-voucher tetap 14px atas permintaan pemilik.
- Font disimpan di `src/app/fonts` (OFL 1.1) dan variabelnya dipasang di `<html>`.

## Layout

- Layar sentuh: sasaran 44px, isian 16px hanya di iPhone/iPad (mencegah halaman membesar sendiri).
- Di bawah 1280px, kepala halaman admin hanya menampilkan nama halaman yang dibuka.
- Tabel lebar bergulir di dalam panelnya; halaman tidak bergulir ke samping.
