# Inventaris Layar Native APK Salfanet Radius

> PHASE 0 — dibuat dari pembacaan kode nyata (`mobile/*/lib`), commit `68b7965` (master). Tidak ada kode yang diubah.

Catatan metodologi: jumlah file Dart bukan jumlah layar. Layar dihitung dari class publik `*Screen/*Page/*Form/*Sheet/*Shell/*Gate`; layar admin tambahan dibangkitkan dari konfigurasi generik (`CrudConfig`, `SettingsFormScreen`) di `features/resources/*` sehingga satu file bisa mewakili banyak layar.

## Ringkasan

| App | Versi | File Dart | Baris | Class layar publik | Bottom sheet | Dialog/konfirmasi | Push rute |
|---|---|---|---|---|---|---|---|
| Admin | 1.0.54+55 | 94 | 25258 | 56 | 12 | 57 | 50 |
| Agent | 1.4.4+12 | 33 | 6557 | 15 | 5 | 9 | 18 |
| Collector | 1.4.9+18 | 37 | 7348 | 17 | 7 | 12 | 15 |
| Customer | 1.2.0+25 | 68 | 10445 | 27 | 6 | 5 | 31 |

## Admin — `mobile/admin_app/`

Bottom nav (`mobile/admin_app/lib/features/shell/main_shell.dart`): Beranda · Pelanggan (`customers.view`) · Tagihan (`invoices.view`) · Lainnya. Tab difilter oleh `user.can(permission)`; `IndexedStack` menjaga state tab. Seluruh fitur lain lewat `MoreMenuScreen` (`features/more/more_menu_screen.dart`, ±100 entri `_Entry` dalam 17+ grup, tiap entri dikunci permission).

| Layar / class | File | Baris |
|---|---|---|
| `CrudListScreen` | `mobile/admin_app/lib/core/crud/crud_list_screen.dart` | 757 |
| `SettingsFormScreen` | `mobile/admin_app/lib/core/forms/form_screen.dart` | 1021 |
| `FormScreen` | `mobile/admin_app/lib/core/forms/form_screen.dart` | 1021 |
| `GuideHubScreen` | `mobile/admin_app/lib/core/guides/guides.dart` | 368 |
| `AppUpdateScreen` | `mobile/admin_app/lib/core/update/app_updater.dart` | 456 |
| `ActivityLogScreen` | `mobile/admin_app/lib/features/activity_log/activity_log_screen.dart` | 161 |
| `AgentDepositListScreen` | `mobile/admin_app/lib/features/agents/agent_deposit_list_screen.dart` | 172 |
| `ApprovalListScreen` | `mobile/admin_app/lib/features/approvals/approval_list_screen.dart` | 147 |
| `LoginScreen` | `mobile/admin_app/lib/features/auth/login_screen.dart` | 218 |
| `ServerSettingsScreen` | `mobile/admin_app/lib/features/auth/server_settings_screen.dart` | 132 |
| `TwoFactorScreen` | `mobile/admin_app/lib/features/auth/two_factor_screen.dart` | 94 |
| `CollectorSettlementScreen` | `mobile/admin_app/lib/features/collector_settlements/collector_settlement_screen.dart` | 211 |
| `DashboardScreen` | `mobile/admin_app/lib/features/dashboard/dashboard_screen.dart` | 870 |
| `InvoiceDetailScreen` | `mobile/admin_app/lib/features/invoices/invoice_detail_screen.dart` | 153 |
| `InvoiceListScreen` | `mobile/admin_app/lib/features/invoices/invoice_list_screen.dart` | 232 |
| `BiayaScreen` | `mobile/admin_app/lib/features/keuangan/biaya_screen.dart` | 434 |
| `KeuanganScreen` | `mobile/admin_app/lib/features/keuangan/keuangan_screen.dart` | 339 |
| `ManualPaymentDetailScreen` | `mobile/admin_app/lib/features/manual_payments/manual_payment_detail_screen.dart` | 119 |
| `ManualPaymentListScreen` | `mobile/admin_app/lib/features/manual_payments/manual_payment_list_screen.dart` | 86 |
| `MoreMenuScreen` | `mobile/admin_app/lib/features/more/more_menu_screen.dart` | 700 |
| `WhatsappSendScreen` | `mobile/admin_app/lib/features/more/more_menu_screen.dart` | 700 |
| `NetworkMapScreen` | `mobile/admin_app/lib/features/network_map/network_map_screen.dart` | 879 |
| `NotificationsScreen` | `mobile/admin_app/lib/features/notifications/notifications_screen.dart` | 274 |
| `OltStatusScreen` | `mobile/admin_app/lib/features/olt/olt_status_screen.dart` | 145 |
| `OltAlertScreen` | `mobile/admin_app/lib/features/olt_alerts/olt_alert_screen.dart` | 174 |
| `OntRemovalScreen` | `mobile/admin_app/lib/features/ont_removal/ont_removal_screen.dart` | 309 |
| `PaymentProofListScreen` | `mobile/admin_app/lib/features/payment_proofs/payment_proof_list_screen.dart` | 170 |
| `PppoeDetailScreen` | `mobile/admin_app/lib/features/pppoe/pppoe_detail_screen.dart` | 464 |
| `PppoeListScreen` | `mobile/admin_app/lib/features/pppoe/pppoe_list_screen.dart` | 331 |
| `CustomerAddonsSheet` | `mobile/admin_app/lib/features/pppoe/pppoe_user_form.dart` | 488 |
| `ProfileScreen` | `mobile/admin_app/lib/features/profile/profile_screen.dart` | 103 |
| `PushBroadcastScreen` | `mobile/admin_app/lib/features/push_broadcast/push_broadcast_screen.dart` | 253 |
| `QrisCashierScreen` | `mobile/admin_app/lib/features/qris_cashier/qris_cashier_screen.dart` | 377 |
| `ReferralListScreen` | `mobile/admin_app/lib/features/referrals/referral_list_screen.dart` | 205 |
| `RegistrationDetailScreen` | `mobile/admin_app/lib/features/registrations/registration_detail_screen.dart` | 255 |
| `RegistrationListScreen` | `mobile/admin_app/lib/features/registrations/registration_list_screen.dart` | 86 |
| `LaporanScreen` | `mobile/admin_app/lib/features/reports/report_screens.dart` | 1091 |
| `RekapVoucherScreen` | `mobile/admin_app/lib/features/reports/report_screens.dart` | 1091 |
| `AgentReportScreen` | `mobile/admin_app/lib/features/reports/report_screens.dart` | 1091 |
| `FiberTraceScreen` | `mobile/admin_app/lib/features/reports/report_screens.dart` | 1091 |
| `GenieacsScreen` | `mobile/admin_app/lib/features/resources/genieacs_resources.dart` | 588 |
| `AgentHistoryScreen` | `mobile/admin_app/lib/features/resources/hotspot_resources.dart` | 871 |
| `FreeradiusScreen` | `mobile/admin_app/lib/features/resources/radius_resources.dart` | 375 |
| `RadiusConfigFilesScreen` | `mobile/admin_app/lib/features/resources/radius_resources.dart` | 375 |
| `PaymentGatewayScreen` | `mobile/admin_app/lib/features/resources/settings_resources.dart` | 1221 |
| `TwoFactorSettingsScreen` | `mobile/admin_app/lib/features/resources/settings_resources.dart` | 1221 |
| `CloudflareTunnelScreen` | `mobile/admin_app/lib/features/resources/settings_resources.dart` | 1221 |
| `SystemUpdateScreen` | `mobile/admin_app/lib/features/resources/settings_resources.dart` | 1221 |
| `ApkBuilderScreen` | `mobile/admin_app/lib/features/resources/settings_resources.dart` | 1221 |
| `SessionListScreen` | `mobile/admin_app/lib/features/sessions/session_list_screen.dart` | 277 |
| `MainShell` | `mobile/admin_app/lib/features/shell/main_shell.dart` | 75 |
| `SplashScreen` | `mobile/admin_app/lib/features/splash/splash_screen.dart` | 144 |
| `SuspendRequestListScreen` | `mobile/admin_app/lib/features/suspend_requests/suspend_request_list_screen.dart` | 148 |
| `TicketDetailScreen` | `mobile/admin_app/lib/features/tickets/ticket_detail_screen.dart` | 554 |
| `TicketListScreen` | `mobile/admin_app/lib/features/tickets/ticket_list_screen.dart` | 127 |
| `TopupRequestListScreen` | `mobile/admin_app/lib/features/topup_requests/topup_request_list_screen.dart` | 158 |

## Agent — `mobile/agent_app/`

Bottom nav (`mobile/agent_app/lib/features/shell/main_shell.dart`): Ringkasan · Voucher · Sesi · Tiket · Menu. Menu (`features/more/more_screen.dart`): Notifikasi, Pembaruan Aplikasi, Server, Keluar, profil.

| Layar / class | File | Baris |
|---|---|---|
| `AppUpdateScreen` | `mobile/agent_app/lib/core/update/app_updater.dart` | 455 |
| `LoginScreen` | `mobile/agent_app/lib/features/auth/login_screen.dart` | 243 |
| `ServerSettingsScreen` | `mobile/agent_app/lib/features/auth/server_settings_screen.dart` | 132 |
| `DashboardScreen` | `mobile/agent_app/lib/features/dashboard/dashboard_screen.dart` | 241 |
| `DepositScreen` | `mobile/agent_app/lib/features/deposit/deposit_screen.dart` | 316 |
| `MoreScreen` | `mobile/agent_app/lib/features/more/more_screen.dart` | 109 |
| `NotificationsScreen` | `mobile/agent_app/lib/features/notifications/notifications_screen.dart` | 111 |
| `SessionsScreen` | `mobile/agent_app/lib/features/sessions/sessions_screen.dart` | 96 |
| `MainShell` | `mobile/agent_app/lib/features/shell/main_shell.dart` | 68 |
| `SplashScreen` | `mobile/agent_app/lib/features/splash/splash_screen.dart` | 144 |
| `CreateTicketScreen` | `mobile/agent_app/lib/features/tickets/create_ticket_screen.dart` | 309 |
| `TicketsScreen` | `mobile/agent_app/lib/features/tickets/tickets_screen.dart` | 327 |
| `TicketDetailScreen` | `mobile/agent_app/lib/features/tickets/tickets_screen.dart` | 327 |
| `VouchersScreen` | `mobile/agent_app/lib/features/vouchers/vouchers_screen.dart` | 796 |
| `GeneratedVouchersScreen` | `mobile/agent_app/lib/features/vouchers/vouchers_screen.dart` | 796 |

## Collector — `mobile/collector_app/`

Bottom nav (`mobile/collector_app/lib/features/shell/main_shell.dart`): Ringkasan · Tagihan · Pelanggan · Isolir · Menu. Menu (`features/more/more_screen.dart`): Setoran Saya, Koleksi Saya, Bukti Transfer, Cabut ONT, Notifikasi, Pembaruan Aplikasi, Server, Keluar.

| Layar / class | File | Baris |
|---|---|---|
| `SettingsFormScreen` | `mobile/collector_app/lib/core/forms/form_screen.dart` | 1019 |
| `FormScreen` | `mobile/collector_app/lib/core/forms/form_screen.dart` | 1019 |
| `AppUpdateScreen` | `mobile/collector_app/lib/core/update/app_updater.dart` | 455 |
| `LoginScreen` | `mobile/collector_app/lib/features/auth/login_screen.dart` | 218 |
| `ServerSettingsScreen` | `mobile/collector_app/lib/features/auth/server_settings_screen.dart` | 132 |
| `BillingScreen` | `mobile/collector_app/lib/features/billing/billing_screen.dart` | 116 |
| `CollectionsScreen` | `mobile/collector_app/lib/features/collections/collections_screen.dart` | 131 |
| `CustomersScreen` | `mobile/collector_app/lib/features/customers/customers_screen.dart` | 664 |
| `DashboardScreen` | `mobile/collector_app/lib/features/dashboard/dashboard_screen.dart` | 267 |
| `IsolirScreen` | `mobile/collector_app/lib/features/isolir/isolir_screen.dart` | 96 |
| `MoreScreen` | `mobile/collector_app/lib/features/more/more_screen.dart` | 207 |
| `NotificationsScreen` | `mobile/collector_app/lib/features/notifications/notifications_screen.dart` | 107 |
| `OntScreen` | `mobile/collector_app/lib/features/ont/ont_screen.dart` | 202 |
| `ProofsScreen` | `mobile/collector_app/lib/features/proofs/proofs_screen.dart` | 117 |
| `SettlementsScreen` | `mobile/collector_app/lib/features/settlements/settlements_screen.dart` | 213 |
| `MainShell` | `mobile/collector_app/lib/features/shell/main_shell.dart` | 63 |
| `SplashScreen` | `mobile/collector_app/lib/features/splash/splash_screen.dart` | 144 |

## Customer — `mobile/customer_app/`

Bottom nav (`mobile/customer_app/lib/features/shell/main_shell.dart`): Beranda · Tagihan · WiFi · Tiket · Lainnya. Lainnya (`features/more/more_screen.dart`): Perpanjang, Upgrade/Ganti Paket, Ajukan Suspend, Top Up Saldo, Ajak Teman, Speed Test, Panduan, Pembaruan Aplikasi, Profil, Keluar.

| Layar / class | File | Baris |
|---|---|---|
| `AppUpdateScreen` | `mobile/customer_app/lib/core/update/app_updater.dart` | 455 |
| `LoginScreen` | `mobile/customer_app/lib/features/auth/login_screen.dart` | 211 |
| `OtpScreen` | `mobile/customer_app/lib/features/auth/otp_screen.dart` | 122 |
| `ServerSettingsScreen` | `mobile/customer_app/lib/features/auth/server_settings_screen.dart` | 146 |
| `DashboardScreen` | `mobile/customer_app/lib/features/dashboard/dashboard_screen.dart` | 697 |
| `InvoiceDetailScreen` | `mobile/customer_app/lib/features/invoices/invoice_detail_screen.dart` | 403 |
| `InvoicesScreen` | `mobile/customer_app/lib/features/invoices/invoices_screen.dart` | 205 |
| `GuideScreen` | `mobile/customer_app/lib/features/more/guide_screen.dart` | 193 |
| `MoreScreen` | `mobile/customer_app/lib/features/more/more_screen.dart` | 286 |
| `ProfileScreen` | `mobile/customer_app/lib/features/more/profile_screen.dart` | 160 |
| `NotificationsScreen` | `mobile/customer_app/lib/features/notifications/notifications_screen.dart` | 177 |
| `ManualTransferScreen` | `mobile/customer_app/lib/features/payment/manual_transfer_screen.dart` | 170 |
| `InvoicePaymentScreen` | `mobile/customer_app/lib/features/payment/payment_flow.dart` | 275 |
| `PaymentWebViewScreen` | `mobile/customer_app/lib/features/payment/payment_webview_screen.dart` | 171 |
| `QrisPayScreen` | `mobile/customer_app/lib/features/payment/qris_pay_screen.dart` | 246 |
| `ReferralScreen` | `mobile/customer_app/lib/features/referral/referral_screen.dart` | 167 |
| `RenewalScreen` | `mobile/customer_app/lib/features/renewal/renewal_screen.dart` | 124 |
| `MainShell` | `mobile/customer_app/lib/features/shell/main_shell.dart` | 57 |
| `SpeedtestScreen` | `mobile/customer_app/lib/features/speedtest/speedtest_screen.dart` | 60 |
| `SplashScreen` | `mobile/customer_app/lib/features/splash/splash_screen.dart` | 147 |
| `SuspendScreen` | `mobile/customer_app/lib/features/suspend/suspend_screen.dart` | 133 |
| `CreateTicketScreen` | `mobile/customer_app/lib/features/tickets/create_ticket_screen.dart` | 694 |
| `TicketDetailScreen` | `mobile/customer_app/lib/features/tickets/ticket_detail_screen.dart` | 549 |
| `TicketsScreen` | `mobile/customer_app/lib/features/tickets/tickets_screen.dart` | 184 |
| `TopupScreen` | `mobile/customer_app/lib/features/topup/topup_screen.dart` | 328 |
| `UpgradeScreen` | `mobile/customer_app/lib/features/upgrade/upgrade_screen.dart` | 151 |
| `WifiScreen` | `mobile/customer_app/lib/features/wifi/wifi_screen.dart` | 280 |

## Layar generik Admin (dibangkitkan dari konfigurasi)

`CrudListScreen` (`mobile/admin_app/lib/core/crud/crud_list_screen.dart`) merender daftar + form tambah/ubah/hapus untuk tiap `CrudConfig`; `SettingsFormScreen` (`core/forms/form_screen.dart`) merender form pengaturan. Konfigurasi ada di `mobile/admin_app/lib/features/resources/*.dart`:

| File konfigurasi | Jumlah `CrudConfig` |
|---|---|
| `mobile/admin_app/lib/features/resources/genieacs_resources.dart` | 8 |
| `mobile/admin_app/lib/features/resources/hotspot_resources.dart` | 5 |
| `mobile/admin_app/lib/features/resources/messaging_resources.dart` | 5 |
| `mobile/admin_app/lib/features/resources/network_resources.dart` | 16 |
| `mobile/admin_app/lib/features/resources/olt_resources.dart` | 1 |
| `mobile/admin_app/lib/features/resources/pppoe_resources.dart` | 6 |
| `mobile/admin_app/lib/features/resources/radius_resources.dart` | 3 |
| `mobile/admin_app/lib/features/resources/settings_resources.dart` | 7 |
| `mobile/admin_app/lib/features/resources/team_resources.dart` | 3 |

Setiap perubahan komponen `CrudListScreen`/`SettingsFormScreen` berdampak pada puluhan layar sekaligus — ini titik leverage sekaligus titik risiko terbesar.

## Fitur per role (dipertahankan)

- **Admin**: autentikasi+2FA, dashboard, PPPoE (daftar/detail/form/bulk), tagihan, pembayaran manual, bukti bayar, registrasi, persetujuan, suspend, tiket, agen+deposit+laporan, setoran kolektor, keuangan/biaya/laporan, peta jaringan, OLT+alert+cabut ONT, GenieACS, hotspot+cetak voucher (A4/thermal Bluetooth), jaringan/RADIUS/FreeRADIUS, tim, pengaturan, notifikasi, broadcast push, WhatsApp/Email/Telegram, QRIS kasir, log aktivitas, sesi, profil, panduan, pembaruan aplikasi.
- **Agent**: login OTP, dashboard+promo, voucher (generate/cetak A4/thermal), deposit, sesi, tiket, notifikasi, update app.
- **Collector**: login, dashboard, tagihan, penagihan+GPS+navigasi, pelanggan, isolir, bukti transfer, setoran, koleksi, cabut ONT, cetak kuitansi thermal, notifikasi, update app.
- **Customer**: login+OTP, dashboard+promo, tagihan+PDF, bayar (transfer manual, QRIS, WebView gateway), perpanjang, top up, upgrade, suspend, WiFi+edit, tiket, referral, speed test, notifikasi, profil (auto-renew, reboot ONT), panduan, update app.
