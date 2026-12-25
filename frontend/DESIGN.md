---
version: alpha
name: Salfanet Radius Web
description: Acuan huruf dan responsif web Salfanet Radius. Warna, sidebar, menu pintas, dan kartu mengikuti Azure Ocean.
typography:
  page-title: { fontFamily: Plus Jakarta Sans, fontSize: 24px, lineHeight: 32px, fontWeight: 700 }
  section-title: { fontFamily: Plus Jakarta Sans, fontSize: 16px, lineHeight: 24px, fontWeight: 600 }
  body: { fontFamily: Plus Jakarta Sans, fontSize: 14px, lineHeight: 20px, fontWeight: 400 }
  table: { fontFamily: Plus Jakarta Sans, fontSize: 13px, lineHeight: 20px, fontWeight: 400 }
  caption: { fontFamily: Plus Jakarta Sans, fontSize: 12px, lineHeight: 18px, fontWeight: 400 }
  technical: { fontFamily: IBM Plex Mono, fontSize: 13px, lineHeight: 20px, fontWeight: 400 }
---

## Overview

Warna, sidebar, menu pintas, kartu, dan tombol mengikuti `docs/AZURE_OCEAN_DESIGN_SYSTEM.md`. Jangan mengubah bentuknya tanpa persetujuan pemilik.

## Typography

- Skala: 12, 13, 14, 16, 18, 20, 24, 28px, diatur di `src/app/globals.css`. Tidak ada teks di bawah 12px; jangan memakai `text-[11px]`.
- Font disimpan di `src/app/fonts` (OFL 1.1) dan variabelnya dipasang di `<html>`.

## Layout

- Layar sentuh: sasaran 44px, isian 16px.
- Di bawah 1280px, kepala halaman admin hanya menampilkan nama halaman yang dibuka.
- Tabel lebar bergulir di dalam panelnya; halaman tidak bergulir ke samping.
