# 06 — Paritas fitur

Aturan: perubahan penyempurnaan UI hanya tampilan. Tidak ada perubahan API, logika, izin, atau alur.

## Bukti dari diff (baseline `9b452ee` sampai 2.0.9)

File `lib/` yang berubah (selain detail ONU Admin dari PR terpisah): hanya widget bersama (`entity_tile`, `menu_grid`, `premium_components`, `role_icon_tile`, `result_screen`), tema warna status Pelanggan (`feature_colors.dart`), dan layar dashboard/menu/daftar/tagihan/tiket/beranda. **Tidak ada** file di jalur `api/`, `provider`, `models/`, `auth`, `push`, updater, `android/`, `ios/`, gradle, atau keystore yang berubah. ID aplikasi dan penandatanganan tidak tersentuh.

## Matriks

| Fitur | Admin | Teknisi | Kolektor | Agen | Pelanggan | Dasar penilaian |
|---|---|---|---|---|---|---|
| Login/auth | tak berubah | tak berubah | tak berubah | tak berubah | tak berubah | tidak ada file auth di diff |
| Dashboard | tampilan | tampilan | tampilan | tampilan | tampilan | data dan pemanggilan API tak berubah |
| Menu/navigasi | kolom + badge | tak berubah | spasi | tak berubah | tak berubah | rute tak berubah |
| Tagihan/pembayaran | tampilan daftar | - | tampilan daftar | - | tampilan kartu/status | logika bayar tak berubah |
| Tiket | tak berubah | tak berubah | - | - | lencana status | - |
| Absensi | - | kartu status | tak berubah | - | - | logika absensi tak berubah |
| Push/updater | tak berubah | tak berubah | tak berubah | tak berubah | tak berubah | tidak ada file push/updater di diff |
| Nama dan ikon aplikasi | tak berubah | tak berubah | tak berubah | tak berubah | tak berubah | tidak ada file android/ios di diff |

Keterbatasan: dinilai dari diff dan build CI, ditambah rekaman layar HP 11 Des 2026 yang memperlihatkan alur utama berjalan. Bukan uji fungsional per fitur.

## Matriks fitur per role dari rute dan menu (13 Des 2026)

Dibuat otomatis dari definisi menu dan navigasi di kode terbaru (APK 2.0.18+118). Kolom izin Admin diambil dari peta `_permissions` yang sama dengan pemeriksaan API. Kolom bukti hanya mencatat apakah berkas test otomatis menyebut layar atau tombol menu itu. Itu bukti bahwa layar bisa dirender, BUKAN bukti bahwa fungsinya benar: alur seperti simpan, bayar, setor, atau kirim belum diuji secara fungsional di sini (tanpa perangkat, tanpa server uji). Kolom "perilaku sebelum/sesudah" tidak diisi per fitur karena perubahan Phase 2 tidak menyentuh logika (lihat `10-implementation-progress.md` untuk daftar perubahan nyata).

### Admin

| Fitur (menu) | Layar | Berkas | Izin API | Bukti otomatis |
|---|---|---|---|---|
| Tagihan | `InvoiceListScreen` | `features/invoices/invoice_list_screen.dart` | - | layar dirender: invoices_responsive_test.dart |
| Pusat Panduan | `GuideHubScreen` | `core/guides/guides.dart` | - | layar dirender: screens_test.dart |
| Registrasi | `RegistrationListScreen` | `features/registrations/registration_list_screen.dart` | /admin/pppoe/registrations | layar dirender: registrations_screen_test.dart |
| Persetujuan | `ApprovalListScreen` | `features/approvals/approval_list_screen.dart` | /admin/pppoe/approvals | hanya tombol menu tampil: screens_test.dart |
| Permintaan Suspend | `SuspendRequestListScreen` | `features/suspend_requests/suspend_request_list_screen.dart` | /admin/suspend-requests | layar dirender: suspend_requests_screen_test.dart |
| Laporan Agent | `AgentReportScreen` | `features/reports/report_screens.dart` | /admin/hotspot/agent-report | layar dirender: report_screens_test.dart |
| Tugas Cabut ONT | `OntRemovalScreen` | `features/ont_removal/ont_removal_screen.dart` | /admin/ont-removal-tasks | hanya tombol menu tampil: more_menu_test.dart |
| Ajak Teman | `ReferralListScreen` | `features/referrals/referral_list_screen.dart` | /admin/referrals | layar dirender: referrals_screen_test.dart |
| Pembayaran Manual | `ManualPaymentListScreen` | `features/manual_payments/manual_payment_list_screen.dart` | /admin/manual-payments | hanya tombol menu tampil: screens_test.dart |
| Payment Gateway | `PaymentGatewayScreen` | `features/resources/settings_resources.dart` | /admin/payment-gateway | layar dirender: payment_gateway_screen_test.dart |
| Kasir QRIS | `QrisCashierScreen` | `features/qris_cashier/qris_cashier_screen.dart` | settings.payment | layar dirender: qris_cashier_test.dart |
| Riwayat Transaksi | `KeuanganScreen` | `features/keuangan/keuangan_screen.dart` | /admin/keuangan | hanya tombol menu tampil: more_menu_test.dart |
| Biaya Operasional | `BiayaScreen` | `features/keuangan/biaya_screen.dart` | /admin/keuangan/pengeluaran | layar dirender: biaya_screen_test.dart |
| Top Up Saldo | `TopupRequestListScreen` | `features/topup_requests/topup_request_list_screen.dart` | invoices.approve | tidak ada |
| Deposit Agent | `AgentDepositListScreen` | `features/agents/agent_deposit_list_screen.dart` | /admin/hotspot/agent/deposits | tidak ada |
| Setoran Kolektor | `CollectorSettlementScreen` | `features/collector_settlements/collector_settlement_screen.dart` | /admin/collector-settlements | layar dirender: collector_settlements_screen_test.dart |
| Bukti Pembayaran Kolektor | `PaymentProofListScreen` | `features/payment_proofs/payment_proof_list_screen.dart` | /admin/payment-proofs | tidak ada |
| Laporan | `LaporanScreen` | `features/reports/report_screens.dart` | /admin/laporan | layar dirender: report_screens_test.dart |
| Rekap Voucher | `RekapVoucherScreen` | `features/reports/report_screens.dart` | /admin/hotspot/rekap-voucher | layar dirender: report_screens_test.dart |
| Sesi Online | `SessionListScreen` | `features/sessions/session_list_screen.dart` | /admin/sessions/pppoe | hanya tombol menu tampil: screens_test.dart |
| Status OLT | `OltStatusScreen` | `features/olt/olt_status_screen.dart` | /admin/olt/monitoring | layar dirender: olt_status_screen_test.dart |
| Alert OLT | `OltAlertScreen` | `features/olt_alerts/olt_alert_screen.dart` | /admin/olt/alerts | tidak ada |
| GenieACS | `GenieacsScreen` | `features/resources/genieacs_resources.dart` | /admin/genieacs/devices | layar dirender: genieacs_screen_test.dart |
| FreeRADIUS | `FreeradiusScreen` | `features/resources/radius_resources.dart` | /admin/freeradius/status | tidak ada |
| Peta Jaringan | `NetworkMapScreen` | `features/network_map/network_map_screen.dart` | /admin/network/unified-map | layar dirender: screens_test.dart |
| Trace Fiber | `FiberTraceScreen` | `features/reports/report_screens.dart` | /admin/network/trace | layar dirender: report_screens_test.dart |
| Tiket Bantuan | `TicketListScreen` | `features/tickets/ticket_list_screen.dart` | /admin/tickets | layar dirender: screens_test.dart, tickets_responsive_test.dart |
| Log Aktivitas | `ActivityLogScreen` | `features/activity_log/activity_log_screen.dart` | settings.view | tidak ada |
| Keamanan Akun (2FA) | `TwoFactorSettingsScreen` | `features/resources/settings_resources.dart` | - | tidak ada |
| Sistem & Pembaruan | `SystemUpdateScreen` | `features/resources/settings_resources.dart` | /admin/system | tidak ada |
| Cloudflare Tunnel | `CloudflareTunnelScreen` | `features/resources/settings_resources.dart` | /admin/settings/cloudflare-tunnel | tidak ada |
| Build APK | `ApkBuilderScreen` | `features/resources/settings_resources.dart` | /admin/download-apk | tidak ada |
| Asisten AI | `AiAssistantScreen` | `features/ai_assistant/ai_assistant_screen.dart` | - | layar dirender: ai_assistant_screen_test.dart |
| Profil & Tampilan | `ProfileScreen` | `features/profile/profile_screen.dart` | - | layar dirender: screens_test.dart |
| Pembaruan Aplikasi | `AppUpdateScreen` | `core/update/app_updater.dart` | - | tidak ada |
| Notifikasi | `NotificationsScreen` | `features/notifications/notifications_screen.dart` | notifications.view | layar dirender: screens_test.dart |
| Broadcast Notifikasi | `PushBroadcastScreen` | `features/push_broadcast/push_broadcast_screen.dart` | /admin/notifications/push | layar dirender: push_qris_test.dart |
| Kirim WhatsApp | `WhatsappSendScreen` | `features/more/more_menu_screen.dart` | /admin/settings/whatsapp | tidak ada |

Ringkasan Admin: 38 fitur menu; 14 dengan layar dirender di test, 5 hanya tombol menu tampil, 19 tanpa bukti otomatis.

### Teknisi

| Fitur (menu) | Layar | Berkas | Izin API | Bukti otomatis |
|---|---|---|---|---|
| Daftar pelanggan baru | `RegisterScreen` | `features/register/register_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Tugas cabut ONT | `OntScreen` | `features/ont/ont_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Perangkat ONT (GenieACS) | `GenieacsScreen` | `features/genieacs/genieacs_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Jaringan | `NetworkScreen` | `features/network/network_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Riwayat absen | `HistoryScreen` | `features/history/history_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Kasbon | `AdvanceScreen` | `features/advance/advance_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Notifikasi | `NotificationsScreen` | `features/notifications/notifications_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Profil | `ProfileScreen` | `features/profile/profile_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |
| Pengaturan | `AccountScreen` | `features/account/account_screen.dart` | - | hanya tombol menu tampil: menu_screen_test.dart |

Ringkasan Teknisi: 9 fitur menu; 0 dengan layar dirender di test, 9 hanya tombol menu tampil, 0 tanpa bukti otomatis.

### Kolektor

| Fitur (menu) | Layar | Berkas | Izin API | Bukti otomatis |
|---|---|---|---|---|
| Absensi | `AttendancePage` | `features/attendance/attendance_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Setoran Saya | `SettlementsScreen` | `features/settlements/settlements_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Pelanggan Terisolir | `IsolirScreen` | `features/isolir/isolir_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Koleksi Saya | `CollectionsScreen` | `features/collections/collections_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Bukti Transfer | `ProofsScreen` | `features/proofs/proofs_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Cabut ONT | `OntScreen` | `features/ont/ont_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Notifikasi | `NotificationsScreen` | `features/notifications/notifications_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Pembaruan Aplikasi | `AppUpdateScreen` | `core/update/app_updater.dart` | - | hanya tombol menu tampil: more_screen_test.dart |

Ringkasan Kolektor: 8 fitur menu; 0 dengan layar dirender di test, 8 hanya tombol menu tampil, 0 tanpa bukti otomatis.

### Agen

| Fitur (menu) | Layar | Berkas | Izin API | Bukti otomatis |
|---|---|---|---|---|
| Tiket Bantuan | `TicketsScreen` | `features/tickets/tickets_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Notifikasi | `NotificationsScreen` | `features/notifications/notifications_screen.dart` | - | hanya tombol menu tampil: more_screen_test.dart |
| Pembaruan Aplikasi | `AppUpdateScreen` | `core/update/app_updater.dart` | - | hanya tombol menu tampil: more_screen_test.dart |

Ringkasan Agen: 3 fitur menu; 0 dengan layar dirender di test, 3 hanya tombol menu tampil, 0 tanpa bukti otomatis.

### Pelanggan

| Fitur (menu) | Layar | Berkas | Izin API | Bukti otomatis |
|---|---|---|---|---|
| Profile | `ProfileScreen` | `features/more/profile_screen.dart` | - | layar dirender: screens_test.dart |
| Renewal | `RenewalScreen` | `features/renewal/renewal_screen.dart` | - | layar dirender: screens_test.dart |
| Upgrade | `UpgradeScreen` | `features/upgrade/upgrade_screen.dart` | - | layar dirender: screens_test.dart |
| Suspend | `SuspendScreen` | `features/suspend/suspend_screen.dart` | - | layar dirender: screens_test.dart |
| Topup | `TopupScreen` | `features/topup/topup_screen.dart` | - | layar dirender: forms_responsive_test.dart, screens_test.dart |
| Referral | `ReferralScreen` | `features/referral/referral_screen.dart` | - | layar dirender: screens_test.dart |
| Speedtest | `SpeedtestScreen` | `features/speedtest/speedtest_screen.dart` | - | tidak ada |
| Guide | `GuideScreen` | `features/more/guide_screen.dart` | - | tidak ada |
| App Update | `AppUpdateScreen` | `core/update/app_updater.dart` | - | tidak ada |
| Wifi | `WifiScreen` | `features/wifi/wifi_screen.dart` | - | layar dirender: screens_test.dart |
| Tickets | `TicketsScreen` | `features/tickets/tickets_screen.dart` | - | layar dirender: screens_responsive_test.dart, screens_test.dart, screenshots_test.dart |

Ringkasan Pelanggan: 11 fitur menu; 8 dengan layar dirender di test, 0 hanya tombol menu tampil, 3 tanpa bukti otomatis.

## Bukti per kemampuan (dari berkas test yang ada)

| Kemampuan | Admin | Teknisi | Kolektor | Agen | Pelanggan |
|---|---|---|---|---|---|
| Login | 3 berkas | tidak ada | tidak ada | tidak ada | 2 berkas |
| Logout | 1 berkas | tidak ada | 1 berkas | 1 berkas | 3 berkas |
| Validasi form | 3 berkas | tidak ada | tidak ada | tidak ada | tidak ada |
| Paginasi/infinite list | 1 berkas | tidak ada | tidak ada | tidak ada | 1 berkas |
| Pencarian/filter | 8 berkas | tidak ada | 3 berkas | 2 berkas | tidak ada |
| Izin per role | 3 berkas | tidak ada | tidak ada | tidak ada | tidak ada |
| Updater APK | tidak ada | tidak ada | tidak ada | tidak ada | tidak ada |
| Push/notifikasi | 11 berkas | 2 berkas | 3 berkas | 3 berkas | 6 berkas |
| Cetak invoice | tidak ada | tidak ada | tidak ada | tidak ada | tidak ada |
| Teks besar/responsif | 7 berkas | 5 berkas | 6 berkas | 5 berkas | 6 berkas |

Catatan: hitungan kemampuan memakai pencocokan kata pada isi dan nama berkas test; angka itu perkiraan keberadaan test, bukan cakupan. Login, logout, sesi, CRUD, pembayaran, setoran, absensi, kamera, GPS, dan tracking: tidak ada test fungsional otomatis yang ditemukan untuk alur ujung-ke-ujung; statusnya NOT TESTED sampai ada uji integrasi atau uji manual di perangkat. Pengecualian: logika cetak invoice dan pesan WhatsApp diuji di `shared_ui/test/invoice_print_test.dart` (bukan di tiap APK), sehingga baris "Cetak invoice" di tabel itu bernilai "tidak ada" hanya karena berkasnya berada di paket bersama.

## Test render yang ditambahkan setelah matriks (13 Des 2026)

Semua memakai adapter HTTP palsu dan menguji data utuh, kosong, dan galat server pada 320 dan 412 dp, teks 1x dan 2x, tema terang dan gelap. Lolos di CI (build 5 APK dan shared_ui). Ini bukti layar bisa dirender, bukan bukti alurnya benar.

| Role | Layar | Berkas test |
|---|---|---|
| Teknisi | Tugas cabut ONT | `technician_app/test/ont_screen_test.dart` |
| Teknisi | Jaringan: tab Online, Offline | `network_screen_test.dart` |
| Teknisi | Jaringan: tab Gangguan, Terisolir | `network_tabs_test.dart` |
| Teknisi | Riwayat absen | `history_screen_test.dart` |
| Kolektor | Setoran Saya (harian, bulan ini) | `collector_app/test/settlements_screen_test.dart` |
| Kolektor | Pelanggan Isolir | `isolir_screen_test.dart` |
| Agen | Tiket Bantuan (daftar) | `agent_app/test/tickets_screen_test.dart` |
| Agen | Notifikasi | `notifications_screen_test.dart` |

Status tabel di atas yang berubah: layar-layar ini kini TESTED (render), bukan lagi "tidak ada bukti". Belum diuji: detail tiket, buat tiket, balas, tandai dibaca, hapus, aksi cabut ONT, konfirmasi setoran.

