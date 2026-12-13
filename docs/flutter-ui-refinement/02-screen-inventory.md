# 02 — Inventaris layar

Dibuat otomatis dari kode sumber master `9b452ee` (pemindaian file `lib/features/**`), lalu dikoreksi manual saat layar dikerjakan.

- **Komponen premium**: komponen `salfanet_shared_ui` yang dipakai di file itu.
- **Warna hardcode**: jumlah `Color(0x…)` dan `Colors.*` (selain transparent/white/black). Bukan otomatis salah; dicek per kasus.
- **Status**: NOT STARTED, AUDITED, IN PROGRESS, IMPLEMENTED, TESTED, VERIFIED, BLOCKED. TESTED berarti lolos `flutter analyze` dan build di CI. VERIFIED berarti sudah dilihat di perangkat atau golden; belum ada yang VERIFIED.

Status per 11 Des 2026: **20 dari 124 layar TESTED** (termasuk uji layar nyata dengan data contoh), sisanya AUDITED (sudah dipindai, belum disentuh). Layar yang belum diubah tetap memakai widget bersama yang lolos uji lebar dan teks besar (detail, dialog, sheet, form), tetapi layar itu sendiri belum ditinjau satu per satu.

Ringkasan:

| APK | Layar | Memakai komponen premium | Warna hardcode |
|---|---|---|---|
| Pelanggan | 28 | 2 | 84* |
| Admin | 46 | 2 | 1 |
| Teknisi | 19 | 2 | 17 |
| Kolektor | 16 | 2 | 0 |
| Agen | 15 | 2 | 2 |

\* Koreksi: pola hitung juga menangkap `StatusColors.*` dan `FeatureColors.*` (token lokal, bukan hex). Hex sungguhan di APK Pelanggan hanya di `invoice_pdf.dart` (warna PDF, wajar) dan file tema.

Komponen premium baru dipakai di dashboard dan menu. Layar lain masih memakai widget lokal tiap aplikasi (`EntityTile`, `DetailSection`, `StatusPill`, dsb.) yang sudah mengikuti tema, tapi belum seragam antar-APK.

## APK Customer (45 file fitur)

| File | Layar (class) | Komponen premium | Warna hardcode | Gradien | Status |
|---|---|---|---|---|---|
| `features/auth/login_screen.dart` | LoginScreen | - | 0 | 0 | AUDITED |
| `features/auth/otp_screen.dart` | OtpScreen | - | 0 | 0 | AUDITED |
| `features/auth/server_settings_screen.dart` | ServerSettingsScreen | - | 1 | 0 | AUDITED |
| `features/dashboard/dashboard_screen.dart` | DashboardScreen | FadeSlideIn, PremiumBackdrop | 14 | 1 | TESTED (CI, uji lebar 320-600 dp, teks 1x-2x, data contoh online/offline) |
| `features/dashboard/usage_history_screen.dart` | UsageHistoryScreen | - | 2 | 0 | AUDITED |
| `features/hub/hub_screens.dart` | PackageHubScreen, HelpHubScreen | - | 8 | 0 | AUDITED |
| `features/invoices/invoice_detail_screen.dart` | InvoiceDetailScreen | - | 4 | 0 | TESTED (CI) |
| `features/invoices/invoices_screen.dart` | InvoicesScreen | - | 5 | 0 | TESTED (CI, tangkapan layar, uji lebar 320-600 dp dan teks 2x) |
| `features/more/guide_screen.dart` | GuideScreen | - | 0 | 0 | AUDITED |
| `features/more/more_screen.dart` | MoreScreen | MenuGrid, MenuTile | 8 | 0 | TESTED (CI, tangkapan layar, uji lebar 320-600 dp dan teks 2x) |
| `features/more/profile_screen.dart` | ProfileScreen | - | 2 | 0 | IMPLEMENTED (teks bahasa awam; belum diuji) |
| `features/notifications/notifications_screen.dart` | NotificationsScreen | - | 7 | 0 | AUDITED |
| `features/payment/manual_transfer_screen.dart` | ManualTransferScreen | - | 1 | 0 | AUDITED |
| `features/payment/payment_flow.dart` | InvoicePaymentScreen | - | 2 | 0 | AUDITED |
| `features/payment/payment_webview_screen.dart` | PaymentWebViewScreen | - | 0 | 0 | AUDITED |
| `features/payment/qris_pay_screen.dart` | QrisPayScreen | - | 2 | 0 | AUDITED |
| `features/referral/referral_screen.dart` | ReferralScreen | - | 3 | 0 | AUDITED |
| `features/renewal/renewal_screen.dart` | RenewalScreen | - | 1 | 0 | AUDITED |
| `features/speedtest/speedtest_screen.dart` | SpeedtestScreen | - | 1 | 0 | AUDITED |
| `features/splash/splash_screen.dart` | SplashScreen | - | 0 | 1 | AUDITED |
| `features/suspend/suspend_screen.dart` | SuspendScreen | - | 1 | 0 | AUDITED |
| `features/tickets/create_ticket_screen.dart` | CreateTicketScreen | - | 10 | 0 | AUDITED |
| `features/tickets/ticket_detail_screen.dart` | TicketDetailScreen | - | 0 | 0 | AUDITED |
| `features/tickets/tickets_screen.dart` | TicketsScreen | - | 4 | 0 | TESTED (CI, tangkapan layar, uji lebar 320-600 dp dan teks 2x) |
| `features/topup/topup_screen.dart` | TopupScreen, _DirectTopupTab, _ManualTopupTab | - | 1 | 0 | AUDITED |
| `features/upgrade/upgrade_screen.dart` | UpgradeScreen | - | 1 | 0 | IMPLEMENTED (belum diuji di CI/perangkat) |
| `features/wifi/wifi_edit_sheet.dart` | _WifiEditSheet | - | 0 | 0 | AUDITED |
| `features/wifi/wifi_screen.dart` | WifiScreen | - | 6 | 0 | AUDITED |

## APK Admin (66 file fitur)

| File | Layar (class) | Komponen premium | Warna hardcode | Gradien | Status |
|---|---|---|---|---|---|
| `features/activity_log/activity_log_screen.dart` | ActivityLogScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/agents/agent_deposit_list_screen.dart` | AgentDepositListScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/ai_assistant/ai_assistant_screen.dart` | AiAssistantScreen | - | 0 | 0 | AUDITED |
| `features/approvals/approval_list_screen.dart` | ApprovalListScreen, _View | - | 0 | 0 | AUDITED |
| `features/auth/login_screen.dart` | LoginScreen | - | 0 | 0 | AUDITED |
| `features/auth/server_settings_screen.dart` | ServerSettingsScreen | - | 0 | 0 | AUDITED |
| `features/auth/two_factor_screen.dart` | TwoFactorScreen | - | 0 | 0 | AUDITED |
| `features/collector_settlements/collector_settlement_screen.dart` | CollectorSettlementScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/dashboard/dashboard_screen.dart` | DashboardScreen | ColoredStatCard, FadeSlideIn, HeroCard, PremiumBackdrop, QuickActionTile | 0 | 0 | TESTED (CI, terlihat di rekaman HP) |
| `features/invoices/invoice_detail_screen.dart` | InvoiceDetailScreen | - | 0 | 0 | AUDITED |
| `features/invoices/invoice_list_screen.dart` | InvoiceListScreen | - | 0 | 0 | TESTED (uji lebar 320-600 dp, teks 1x-2x, data contoh) |
| `features/keuangan/biaya_screen.dart` | BiayaScreen | - | 0 | 0 | AUDITED |
| `features/keuangan/keuangan_screen.dart` | KeuanganScreen | - | 0 | 0 | AUDITED |
| `features/manual_payments/manual_payment_detail_screen.dart` | ManualPaymentDetailScreen | - | 0 | 0 | AUDITED |
| `features/manual_payments/manual_payment_list_screen.dart` | ManualPaymentListScreen, _View | - | 0 | 0 | AUDITED |
| `features/more/more_menu_screen.dart` | MoreMenuScreen, _CategoryScreen, WhatsappSendScreen | MenuGrid, MenuTile | 0 | 0 | TESTED (CI, tangkapan layar, uji lebar, terlihat di rekaman HP) |
| `features/network_hub/network_hub_screen.dart` | NetworkHubScreen | - | 0 | 0 | TESTED (render CI: menu utuh; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/network_map/network_map_screen.dart` | NetworkMapScreen | - | 0 | 0 | AUDITED |
| `features/notifications/notifications_screen.dart` | NotificationsScreen | - | 0 | 0 | AUDITED |
| `features/olt/olt_status_screen.dart` | OltStatusScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/olt_alerts/olt_alert_screen.dart` | OltAlertScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/ont_removal/ont_removal_screen.dart` | OntRemovalScreen, _CreateSheet | - | 0 | 0 | AUDITED |
| `features/payment_proofs/payment_proof_list_screen.dart` | PaymentProofListScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/pppoe/pppoe_bulk.dart` | _AuditResultScreen | - | 0 | 0 | AUDITED |
| `features/pppoe/pppoe_detail_screen.dart` | PppoeDetailScreen | - | 0 | 0 | AUDITED |
| `features/pppoe/pppoe_list_screen.dart` | PppoeListScreen | - | 0 | 0 | AUDITED |
| `features/pppoe/pppoe_user_form.dart` | CustomerAddonsSheet | - | 0 | 0 | AUDITED |
| `features/print/voucher_print.dart` | _PrintSheet | - | 0 | 0 | AUDITED |
| `features/profile/profile_screen.dart` | ProfileScreen | - | 0 | 0 | AUDITED |
| `features/push_broadcast/push_broadcast_screen.dart` | PushBroadcastScreen | - | 0 | 0 | AUDITED |
| `features/qris_cashier/qris_cashier_screen.dart` | QrisCashierScreen | - | 0 | 0 | AUDITED |
| `features/referrals/referral_list_screen.dart` | ReferralListScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/registrations/registration_detail_screen.dart` | RegistrationDetailScreen | - | 0 | 0 | AUDITED |
| `features/registrations/registration_list_screen.dart` | RegistrationListScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/reports/report_screens.dart` | LaporanScreen, RekapVoucherScreen, AgentReportScreen… | - | 0 | 0 | AUDITED |
| `features/resources/genieacs_resources.dart` | GenieacsScreen | - | 0 | 0 | TESTED (render CI: menu utuh; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/resources/hotspot_resources.dart` | AgentHistoryScreen | - | 0 | 0 | AUDITED |
| `features/resources/messaging_resources.dart` | _QrScreen | - | 1 | 0 | AUDITED |
| `features/resources/radius_resources.dart` | FreeradiusScreen, RadiusConfigFilesScreen | - | 0 | 0 | AUDITED |
| `features/resources/settings_resources.dart` | PaymentGatewayScreen, TwoFactorSettingsScreen, CloudflareTunnelScreen… | - | 0 | 0 | AUDITED (render CI hanya PaymentGatewayScreen dan SystemUpdateScreen; sisanya belum) |
| `features/sessions/session_list_screen.dart` | SessionListScreen | - | 0 | 0 | AUDITED |
| `features/splash/splash_screen.dart` | SplashScreen | - | 0 | 1 | AUDITED |
| `features/suspend_requests/suspend_request_list_screen.dart` | SuspendRequestListScreen, _View | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/tickets/ticket_detail_screen.dart` | TicketDetailScreen | - | 0 | 0 | AUDITED |
| `features/tickets/ticket_list_screen.dart` | TicketListScreen, _View | - | 0 | 0 | TESTED (uji lebar 320-600 dp, teks 1x-2x, data contoh) |
| `features/topup_requests/topup_request_list_screen.dart` | TopupRequestListScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |

## APK Technician (22 file fitur)

| File | Layar (class) | Komponen premium | Warna hardcode | Gradien | Status |
|---|---|---|---|---|---|
| `features/account/account_screen.dart` | AccountScreen | - | 0 | 0 | AUDITED |
| `features/advance/advance_screen.dart` | AdvanceScreen, _RequestSheet | - | 0 | 0 | AUDITED |
| `features/attendance/attendance_screen.dart` | AttendanceScreen | - | 0 | 0 | AUDITED |
| `features/attendance/selfie_capture_screen.dart` | SelfieCaptureScreen | - | 0 | 0 | AUDITED |
| `features/auth/login_screen.dart` | LoginScreen | - | 0 | 1 | AUDITED |
| `features/auth/server_settings_screen.dart` | ServerSettingsScreen | - | 0 | 0 | AUDITED |
| `features/customers/customers_screen.dart` | CustomersScreen, CustomerDetailScreen | - | 3 | 0 | AUDITED |
| `features/genieacs/genieacs_screen.dart` | GenieacsScreen, DeviceScreen | - | 0 | 0 | AUDITED |
| `features/history/history_screen.dart` | HistoryScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/home/home_screen.dart` | HomeScreen | PremiumBackdrop | 0 | 0 | TESTED (CI, terlihat di rekaman HP) |
| `features/menu/menu_screen.dart` | _Page, MenuScreen | MenuGrid, MenuTile | 0 | 0 | TESTED (CI, tangkapan layar, uji lebar, terlihat di rekaman HP) |
| `features/network/incidents_screen.dart` | IncidentsTab, IncidentDetailScreen | - | 4 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/network/network_screen.dart` | NetworkScreen, _OnlineTab, _OfflineTab… | - | 10 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/notifications/notifications_screen.dart` | NotificationsScreen | - | 0 | 0 | AUDITED |
| `features/ont/ont_screen.dart` | OntScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/profile/profile_screen.dart` | ProfileScreen | - | 0 | 0 | AUDITED |
| `features/register/register_screen.dart` | RegisterScreen | - | 0 | 0 | AUDITED |
| `features/splash/splash_screen.dart` | SplashScreen | - | 0 | 1 | AUDITED |
| `features/tickets/tickets_screen.dart` | TicketsScreen, TicketDetailScreen | - | 0 | 0 | TESTED (CI, perbaikan overflow header, uji lebar 320-600 dp, teks 1x-2x, data contoh) |

## APK Collector (19 file fitur)

| File | Layar (class) | Komponen premium | Warna hardcode | Gradien | Status |
|---|---|---|---|---|---|
| `features/attendance/attendance_screen.dart` | AttendanceScreen, AttendancePage | - | 0 | 0 | AUDITED |
| `features/attendance/selfie_capture_screen.dart` | SelfieCaptureScreen | - | 0 | 0 | AUDITED |
| `features/auth/login_screen.dart` | LoginScreen | - | 0 | 0 | AUDITED |
| `features/auth/server_settings_screen.dart` | ServerSettingsScreen | - | 0 | 0 | AUDITED |
| `features/billing/billing_screen.dart` | BillingScreen | - | 0 | 0 | TESTED (CI) |
| `features/collections/collections_screen.dart` | CollectionsScreen | - | 0 | 0 | AUDITED |
| `features/customers/customers_screen.dart` | CustomersScreen | - | 0 | 0 | TESTED (CI, perbaikan overflow kartu, uji lebar 320-600 dp, teks 1x-2x, data contoh) |
| `features/dashboard/dashboard_screen.dart` | DashboardScreen | ColoredStatCard, FadeSlideIn, HeroCard, PremiumBackdrop, ProgressCard | 0 | 0 | TESTED (CI, terlihat di rekaman HP) |
| `features/isolir/isolir_screen.dart` | IsolirScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/more/more_screen.dart` | MoreScreen | MenuGrid, MenuTile | 0 | 0 | TESTED (CI, tangkapan layar, uji lebar, terlihat di rekaman HP) |
| `features/notifications/notifications_screen.dart` | NotificationsScreen | - | 0 | 0 | AUDITED |
| `features/ont/ont_screen.dart` | OntScreen | - | 0 | 0 | AUDITED |
| `features/print/receipt_print.dart` | _ReceiptSheet | - | 0 | 0 | AUDITED |
| `features/proofs/proofs_screen.dart` | ProofsScreen | - | 0 | 0 | AUDITED |
| `features/settlements/settlements_screen.dart` | SettlementsScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/splash/splash_screen.dart` | SplashScreen | - | 0 | 1 | AUDITED |

## APK Agent (18 file fitur)

| File | Layar (class) | Komponen premium | Warna hardcode | Gradien | Status |
|---|---|---|---|---|---|
| `features/auth/login_screen.dart` | LoginScreen | - | 0 | 0 | AUDITED |
| `features/auth/server_settings_screen.dart` | ServerSettingsScreen | - | 0 | 0 | AUDITED |
| `features/balance/balance_screen.dart` | BalanceScreen | - | 1 | 1 | TESTED (uji lebar 320-600 dp, teks 1x-2x, data contoh) |
| `features/dashboard/dashboard_screen.dart` | DashboardScreen | ColoredStatCard, FadeSlideIn, HeroCard, PremiumBackdrop, QuickActionTile | 0 | 0 | TESTED (CI, terlihat di rekaman HP) |
| `features/deposit/deposit_screen.dart` | DepositScreen | - | 0 | 0 | AUDITED |
| `features/deposit/payment_webview_screen.dart` | PaymentWebViewScreen | - | 0 | 0 | AUDITED |
| `features/more/more_screen.dart` | MoreScreen | MenuGrid, MenuTile | 0 | 0 | TESTED (CI, tangkapan layar, uji lebar) |
| `features/notifications/notifications_screen.dart` | NotificationsScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/print/voucher_print.dart` | _PrintSheet | - | 0 | 0 | AUDITED |
| `features/sessions/sessions_screen.dart` | SessionsScreen | - | 0 | 0 | AUDITED |
| `features/shell/main_shell.dart` | _TransactionsScreen | - | 0 | 0 | AUDITED |
| `features/splash/splash_screen.dart` | SplashScreen | - | 0 | 1 | AUDITED |
| `features/tickets/create_ticket_screen.dart` | CreateTicketScreen | - | 1 | 0 | AUDITED |
| `features/tickets/tickets_screen.dart` | TicketsScreen, TicketDetailScreen | - | 0 | 0 | TESTED (render CI: data, kosong, galat; 320/412 dp, teks 1x-2x, terang/gelap; fungsi belum diuji) |
| `features/vouchers/vouchers_screen.dart` | VouchersScreen, _GenerateSheet, GeneratedVouchersScreen | - | 0 | 0 | AUDITED |

## Tambahan hasil pemindaian ulang 13 Des 2026 (master `12190280`, APK 2.0.17+117)

Pemindaian ulang `lib/features/**` di kelima APK menemukan file layar yang belum tercatat di atas (hanya file provider, auth_provider, dan `*_provider.dart` yang sengaja tidak dihitung sebagai layar). Baris berikut ditambahkan; statusnya AUDITED karena baru dipindai, belum ditinjau di perangkat.

| APK | File | Widget | Warna hardcode | Gradien | Status |
|---|---|---|---|---|---|
| admin | `features/resources/network_resources.dart` | - | 0 | 0 | AUDITED |
| admin | `features/resources/olt_resources.dart` | - | 0 | 0 | AUDITED |
| admin | `features/resources/onu_detail_screen.dart` | OnuDetailScreen | 0 | 0 | AUDITED |
| admin | `features/resources/pppoe_resources.dart` | - | 0 | 0 | AUDITED |
| admin | `features/resources/team_resources.dart` | LoginLinks | 0 | 0 | AUDITED |
| admin | `features/print/invoice_print.dart` | _InvoicePrintSheet | 0 | 0 | AUDITED |
| admin | `features/tickets/ticket_thread.dart` | _DaySeparator, _SystemLine, TicketBubble | 0 | 0 | AUDITED |
| admin | `features/tickets/ticket_attachments.dart` | TicketAttachments, _Thumb | 0 | 0 | AUDITED |
| collector | `features/print/invoice_print.dart` | _InvoicePrintSheet | 0 | 0 | AUDITED |
| customer | `features/tickets/ticket_thread.dart` | _DaySeparator, _SystemLine, _Bubble | 0 | 0 | AUDITED |
| customer | `features/dashboard/promo_carousel.dart` | PromoCarousel | 0 | 0 | AUDITED |
| agent | `features/dashboard/promo_carousel.dart` | PromoCarousel | 0 | 0 | AUDITED |
| technician | `features/notifications/notification_bell.dart` | NotificationBell | 1 | 0 | AUDITED |

Catatan metode: status di dokumen ini berasal dari pemindaian kode dan CI. Belum ada layar yang VERIFIED (tidak ada perangkat, emulator, atau golden yang ditinjau di lingkungan ini).
