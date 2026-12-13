# Audit UI — Premium Colorful redesign (Fase 1)

Dasar: pembacaan kode di branch `design/premium-colorful-audit` (9 Des 2026). Flutter tidak terpasang di lingkungan kerja, jadi **belum ada render, screenshot, atau profiling**. Semua temuan di bawah berasal dari kode, bukan dari tampilan layar nyata.

## 1. Ukuran dan inventaris

| Aplikasi | File Dart | Screen/page | `Color(0x…)` mentah | `Colors.*` mentah | `Card(` | Tes |
|---|---|---|---|---|---|---|
| admin_app | 98 | 40 | 36 | 24 | 62 | 14 |
| technician_app | 39 | 18 | 40 | 31 | 41 | 5 |
| collector_app | 42 | 17 | 36 | 14 | 31 | 3 |
| agent_app | 35 | 13 | 38 | 14 | 16 | 3 |
| customer_app | 71 | 25 | 36 | 28 | 60 | 4 |
| shared_ui | 12 | 0 | 0 | 1 | 0 | golden: 1 berkas |

Navigasi bawah: kelimanya memakai 5 `NavigationDestination` di `shell/main_shell.dart`.

## 2. Temuan utama

1. **Lima tema hampir kembar.** `app_theme.dart` ±458 baris di admin/technician/collector/agent, 382 di customer; selisihnya hanya beberapa hex (brand, background, border). Tiap perbaikan visual harus dilakukan 5 kali. Customer berbeda struktur (`kBrandSeed`, `feature_colors.dart`).
2. **Surface rata.** Di admin: `surfaceContainerLowest`, `Low`, dan `surfaceContainer` semuanya = `surface` (putih), `High` = `Highest` = satu abu. Hierarki lapisan hilang, sehingga halaman terbaca putih/abu seperti keluhan Anda.
3. **Warna hanya di ikon dan teks.** `Tone` sudah ada (primary/accent/success/warning/danger/neutral/violet) tetapi dipakai untuk warna ikon, teks, dan pill kecil. Tidak ada pasangan container/onContainer semantik; tint dibuat ad hoc dengan `withValues(alpha:)` (admin 32, technician 19, collector 18, agent 16, customer 24 pemakaian di luar tema).
4. **Warna role tidak sesuai brief.** technician `brand` = `#465FFF` (sama dengan admin), brief meminta Ocean Blue `#0369A1`. Collector (`#B45309`) dan agent (`#047857`) sudah sesuai. Customer `#465FFF` sesuai.
5. **Komponen kartu angka terduplikasi** dengan nama berbeda: `_MetricCard`/`_HeroStat` (admin), `_StatTile` (collector), `StatCard`/`QuickActionCard`/`StatusBadge` (technician `azure.dart`), `StatBlock` (customer), `_StatCard` (customer referral), `_Summary` (admin reports). `StatusPill` ada tiga salinan identik (admin, collector, agent). `TrendCard` ada dua salinan (admin, collector). Quick action: `_QuickActions` (admin), `_QuickMenu` (customer), `QuickActionCard` (technician).
6. **Hero** sudah ada di admin (`_RevenueHero`), customer (`_StatusHeroCard`), dan sebagian teknisi/kolektor, tetapi implementasinya terpisah-pisah, belum satu `HeroCard`.
7. **Dark mode:** admin sudah punya palet gelap lengkap (ikut komponen yang sama). Risiko: dark memakai surface yang hampir sama untuk semua lapisan, dan `Colors.white/black/grey` mentah masih tersebar (total ±111 pemakaian `Colors.*` + ±186 hex mentah di luar tema) yang tidak ikut berganti tema.
8. **Typography** konsisten (Plus Jakarta Sans, skala sama). Angka belum memakai tabular figures; nominal panjang di statcard bergantung `maxLines/ellipsis`, bukan skala-turun.
9. **Motion** dasar sudah ada dari pekerjaan sebelumnya (menu grid bertahap, transisi halaman, press-scale pada menu). Belum ada: animasi nilai statcard, entrance dashboard, progress animasi.
10. **Cakupan tes rendah di app non-admin** (3–5 berkas tes) dan golden test hanya di shared_ui. Brief meminta golden light/dark untuk halaman utama: harus ditambah.
11. **Benturan arahan:** `admin_app/DESIGN.md` menetapkan "profesional-tegas, animasi diminimalkan, ENERGY 2". Redesain ini menaikkan warna dan gerak; `DESIGN.md` admin dan collector/customer perlu diperbarui agar tidak saling bertentangan.

Yang tidak bisa saya nilai tanpa render: overflow aktual, jank, kontras visual nyata, kepadatan layar. Itu masuk Fase 9 (CI + perangkat Anda).

## 3. Pemetaan fitur (semua harus tetap ada)

| Aplikasi | Fitur (folder `lib/features`) |
|---|---|
| admin | activity_log, agents, ai_assistant, approvals, auth, collector_settlements, dashboard, invoices, keuangan, manual_payments, more, network_hub, network_map, notifications, olt, olt_alerts, ont_removal, payment_proofs, pppoe, print, profile, push_broadcast, qris_cashier, referrals, registrations, reports, resources, sessions, shell, splash, suspend_requests, tickets, topup_requests |
| technician | account, advance, attendance, auth, customers, genieacs, history, home, menu, network, notifications, ont, profile, register, shell, splash, tickets |
| collector | attendance, auth, billing, collections, customers, dashboard, isolir, more, notifications, ont, print, proofs, settlements, shell, splash |
| agent | auth, balance, dashboard, deposit, more, notifications, print, sessions, shell, splash, tickets, vouchers |
| customer | auth, dashboard, hub, invoices, more, notifications, payment, referral, renewal, shell, speedtest, splash, suspend, tickets, topup, upgrade, wifi |

Data dashboard yang boleh dipakai dibatasi pada yang sudah dikembalikan API sekarang. Brief menyebut beberapa item (mis. "penggunaan internet" pelanggan, "grafik pendapatan", "progress penagihan", "komisi") — ketersediaannya per app harus dikonfirmasi saat implementasi; yang tidak ada di API **tidak** ditampilkan.

## 4. Usulan arsitektur (menunggu persetujuan)

1. `shared_ui` mendapat: `RoleColorTokens`, `SemanticColors` (fg/container/onContainer L+D), `SurfaceTokens`, `buildSalfanetTheme(role)` yang menghasilkan `ThemeData` untuk kelima app, plus komponen `HeroCard`, `ColoredStatCard`, `ProgressCard`, `QuickActionTile`, `StatusChip`, `ChartCard`, `ProfileHeader`.
2. Lima `app_theme.dart` dikecilkan menjadi pemanggil `buildSalfanetTheme` + API lama (`Tone`, `Gap`, `statusTone`) dipertahankan sebagai lapisan kompatibel agar screen lama tidak pecah sekaligus.
3. Penerapan bertahap, satu PR per tahap dan per app, setiap PR lulus CI sebelum lanjut: (a) shared_ui + tema, (b) dashboard tiap role, (c) layar daftar/detail/form, (d) golden test light/dark, (e) motion.
4. Tiap rilis APK menaikkan versi pubspec.

## 5. Risiko dan hal yang perlu keputusan Anda

- Teknisi berpindah dari `#465FFF` ke `#0369A1`: identitas visual berubah.
- Redesain "seluruh screen" di lima app adalah pekerjaan besar (±130 screen); saya usulkan dikerjakan per tahap di atas, bukan satu PR.
- Screenshot before/after dan profiling DevTools butuh emulator/perangkat; di lingkungan ini tidak ada. Alternatif: golden test di CI yang menghasilkan gambar, dan Anda cek di HP.
