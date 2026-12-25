---
version: alpha
name: Salfanet Radius Web
description: Panel tagihan dan jaringan ISP untuk admin, teknisi, kolektor, agen, dan pelanggan. Papan kerja netral, satu biru untuk aksi, warna status hanya untuk status.
colors:
  primary: "#1F5FD6"
  primary-hover: "#1A50B8"
  primary-soft: "#EBF2FE"
  on-primary: "#FFFFFF"
  background: "#F4F5F7"
  surface: "#FFFFFF"
  surface-muted: "#F1F3F6"
  text-primary: "#141A24"
  text-secondary: "#465063"
  text-muted: "#5D687A"
  border: "#E3E7ED"
  border-strong: "#CBD2DC"
  success: "#04704F"
  warning: "#9A4D08"
  danger: "#C0253B"
  info: "#1A55BD"
  dark-primary: "#2F6FE4"
  dark-primary-text: "#6EA8FE"
  dark-primary-soft: "#16263F"
  dark-background: "#0D1117"
  dark-surface: "#151A22"
  dark-surface-muted: "#1A202A"
  dark-text-primary: "#EEF1F6"
  dark-text-secondary: "#C3CBD8"
  dark-text-muted: "#97A2B3"
  dark-border: "#29313E"
  dark-success: "#3FC795"
  dark-warning: "#EFB040"
  dark-danger: "#FF7F8E"
typography:
  page-title: { fontFamily: Plus Jakarta Sans, fontSize: 24px, lineHeight: 32px, fontWeight: 600 }
  page-title-mobile: { fontFamily: Plus Jakarta Sans, fontSize: 20px, lineHeight: 28px, fontWeight: 600 }
  section-title: { fontFamily: Plus Jakarta Sans, fontSize: 16px, lineHeight: 24px, fontWeight: 600 }
  body: { fontFamily: Plus Jakarta Sans, fontSize: 14px, lineHeight: 20px, fontWeight: 400 }
  button: { fontFamily: Plus Jakarta Sans, fontSize: 14px, lineHeight: 20px, fontWeight: 500 }
  table: { fontFamily: Plus Jakarta Sans, fontSize: 13px, lineHeight: 20px, fontWeight: 400 }
  caption: { fontFamily: Plus Jakarta Sans, fontSize: 12px, lineHeight: 18px, fontWeight: 400 }
  statistic: { fontFamily: Plus Jakarta Sans, fontSize: 24px, lineHeight: 32px, fontWeight: 600 }
  technical: { fontFamily: IBM Plex Mono, fontSize: 13px, lineHeight: 20px, fontWeight: 400 }
rounded:
  badge: 6px
  control: 8px
  inner: 10px
  panel: 12px
  dialog: 14px
spacing:
  "1": 4px
  "2": 8px
  "3": 12px
  "4": 16px
  "5": 20px
  "6": 24px
components:
  page: { backgroundColor: "{colors.background}", textColor: "{colors.text-primary}" }
  panel: { backgroundColor: "{colors.surface}", rounded: "{rounded.panel}", padding: "{spacing.5}" }
  button-primary: { backgroundColor: "{colors.primary}", textColor: "{colors.on-primary}", rounded: "{rounded.control}", height: 36px }
  button-primary-hover: { backgroundColor: "{colors.primary-hover}", textColor: "{colors.on-primary}" }
  nav-active: { backgroundColor: "{colors.primary-soft}", textColor: "{colors.text-primary}", rounded: "{rounded.control}", height: 36px }
---

## Overview

Dipakai admin berjam-jam di meja dan oleh teknisi, kolektor, serta pelanggan sebentar-sebentar di HP. Karakternya papan kerja NOC: padat, tenang, angka mudah dibandingkan. Sekeluarga dengan Native ACS dan Salfanet NMS.

Nilai token ada di `src/app/globals.css`. Ubah bersama berkas ini. Dokumen Azure Ocean dan panduan cyberpunk tidak lagi menjadi acuan.

## Colors

- Permukaan netral. Satu biru untuk aksi utama, pilihan aktif, tautan, dan fokus.
- Hijau, kuning, dan merah hanya untuk status, selalu bersama teks. Tandanya berbeda bentuk: bulat, belah ketupat, kotak.
- Tone `violet` dan `slate` tampil netral. Jangan mewarnai ikon menu atau kartu untuk hiasan.
- Nama warna Tailwind yang serumpun menunjuk ke enam keluarga: gray, blue, green, amber, red, violet. Kelas lama tetap jalan; kode baru memakai token (`bg-card`, `text-muted-foreground`, `text-success`).
- `chart-1` sampai `chart-5` hanya untuk grafik.
- Kontras teks minimal 4,5:1 di terang dan gelap.

## Typography

- Skala: 12, 13, 14, 16, 18, 20, 24, 28. Tidak ada teks di bawah 12px. Ukuran dalam px, bukan rem.
- Bobot kerja 500 dan 600. Huruf kalimat, tanpa kapital berjarak renggang.
- IBM Plex Mono untuk nomor tagihan, serial, IP, MAC, dan username. Uang dan jumlah memakai `tabular-nums`.
- Kedua font disimpan di `src/app/fonts` (OFL 1.1), jadi build tidak mengunduh dari Google.

## Layout

| Lebar layar | Perilaku |
|---|---|
| < 640px | satu kolom, angka 2 kolom, judul 20px, bilah bawah di portal pelanggan dan kolektor |
| 640 sampai 1023px | menu berupa laci, angka 3 kolom, lokasi halaman hanya nama halaman |
| >= 1024px | menu tetap 256px, bisa diciutkan ke 68px |
| >= 1280px | lokasi halaman lengkap, angka 5 kolom |

Layar sentuh: sasaran 44px dan isian 16px. Tabel lebar bergulir di dalam panelnya; halaman tidak pernah bergulir ke samping.

## Elevation & Depth

Panel memakai garis 1px tanpa bayangan. Bayangan hanya untuk menu, dialog, dan toast. Tanpa kaca buram.

## Shapes

Lencana 6px, kontrol 8px, panel 12px, dialog 14px. Bentuk pil hanya untuk titik dan foto.

## Motion & Micro-interaction

Sorot 120 sampai 150ms, dialog 160ms. Tidak ada gerak berulang selain penanda memuat. Mati saat `prefers-reduced-motion`.

## Voice & Content Strategy

Bahasa Indonesia yang lugas. Tombol menyebut hasilnya. Pesan gagal menyebut sebabnya. Emoji hanya di isi pesan ke pelanggan, tidak sebagai ikon antarmuka.

## Components

- `components/ao`: PageHeader, SectionCard, StatCard, MiniStat, QuickActionCard, StatusPill, ActionButton, SearchField, EmptyState, ErrorState.
- Tanda khas: papan angka. Deretan `StatCard` langsung di dalam satu `grid` menyatu jadi satu panel bergaris tipis; jangan bungkus tiap kartu dengan `div`.
- Tabel: `components/ui/table` atau `<table className="ao-table">`.

## Do's and Don'ts

- Lakukan: tambah token di `globals.css` dan di sini.
- Lakukan: pakai angka dari API saja.
- Jangan: gradien, bayangan berwarna, `text-[11px]`, warna hex di komponen, kartu di dalam kartu, `transition-all`.
- Jangan: menambah kelas yang bergantung pada bagian "Kompatibilitas mode terang".

Proses mengacu pada [unslop](https://github.com/heydamir/unslop) oleh Damir Sokolovsky (CC BY 4.0) dan format [DESIGN.md](https://github.com/google-labs-code/design.md).
