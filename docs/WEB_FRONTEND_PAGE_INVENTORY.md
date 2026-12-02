# Inventaris Halaman Web Frontend

Dihasilkan dari source code (`frontend/src/app/**/page.tsx`) pada branch `feature/web-azure-ocean-redesign`. Bukan daftar asumsi: setiap baris adalah file `page.tsx` yang ada.

Total: **185 halaman**.

Kolom: baris = panjang file; hex = jumlah warna hex tertulis langsung di file (indikator warna hardcoded); fitur = deteksi kasar dari import/markup.

## Admin (123)

| Route | File | Baris | Hex | Fitur |
|---|---|---:|---:|---|
| `/admin/auth/two-factor` | `app/admin/auth/two-factor/page.tsx` | 178 | 2 | form |
| `/admin/collector-settlements` | `app/admin/collector-settlements/page.tsx` | 559 | 0 | tabel |
| `/admin/collectors` | `app/admin/collectors/page.tsx` | 353 | 0 | tabel |
| `/admin/download-apk` | `app/admin/download-apk/page.tsx` | 915 | 0 |  |
| `/admin/freeradius/auth-log` | `app/admin/freeradius/auth-log/page.tsx` | 230 | 0 | tabel |
| `/admin/freeradius/backup` | `app/admin/freeradius/backup/page.tsx` | 397 | 0 | Cyber* |
| `/admin/freeradius/config` | `app/admin/freeradius/config/page.tsx` | 317 | 1 | Cyber* |
| `/admin/freeradius/logs` | `app/admin/freeradius/logs/page.tsx` | 154 | 1 |  |
| `/admin/freeradius/radcheck` | `app/admin/freeradius/radcheck/page.tsx` | 300 | 0 | Cyber*, tabel |
| `/admin/freeradius/radtest` | `app/admin/freeradius/radtest/page.tsx` | 283 | 0 | Cyber* |
| `/admin/freeradius/status` | `app/admin/freeradius/status/page.tsx` | 346 | 0 | Cyber* |
| `/admin/genieacs/auto-provision` | `app/admin/genieacs/auto-provision/page.tsx` | 287 | 0 |  |
| `/admin/genieacs/config` | `app/admin/genieacs/config/page.tsx` | 167 | 0 | tabel |
| `/admin/genieacs/devices/[deviceId]` | `app/admin/genieacs/devices/[deviceId]/page.tsx` | 348 | 0 | Cyber*, tabel |
| `/admin/genieacs/devices/[deviceId]/parameters` | `app/admin/genieacs/devices/[deviceId]/parameters/page.tsx` | 566 | 0 | Cyber*, tabel |
| `/admin/genieacs/devices` | `app/admin/genieacs/devices/page.tsx` | 1877 | 0 | Cyber*, modal, tabel |
| `/admin/genieacs/faults` | `app/admin/genieacs/faults/page.tsx` | 218 | 0 | tabel |
| `/admin/genieacs/guide` | `app/admin/genieacs/guide/page.tsx` | 618 | 0 | tabel |
| `/admin/genieacs/parameter-config` | `app/admin/genieacs/parameter-config/page.tsx` | 770 | 0 | Cyber*, modal |
| `/admin/genieacs/presets` | `app/admin/genieacs/presets/page.tsx` | 224 | 0 | tabel |
| `/admin/genieacs/provisions` | `app/admin/genieacs/provisions/page.tsx` | 219 | 0 | tabel |
| `/admin/genieacs/settings` | `app/admin/genieacs/settings/page.tsx` | 341 | 0 | Cyber*, form |
| `/admin/genieacs/tasks` | `app/admin/genieacs/tasks/page.tsx` | 469 | 0 | Cyber*, tabel |
| `/admin/genieacs/virtual-parameters` | `app/admin/genieacs/virtual-parameters/page.tsx` | 626 | 0 | Cyber*, modal, form |
| `/admin/genieacs/vp-scripts` | `app/admin/genieacs/vp-scripts/page.tsx` | 515 | 0 | tabel |
| `/admin/hotspot/agent-report` | `app/admin/hotspot/agent-report/page.tsx` | 400 | 0 | tabel |
| `/admin/hotspot/agent/deposits` | `app/admin/hotspot/agent/deposits/page.tsx` | 315 | 0 | tabel |
| `/admin/hotspot/agent` | `app/admin/hotspot/agent/page.tsx` | 829 | 0 | Cyber*, modal, tabel, form |
| `/admin/hotspot/evoucher` | `app/admin/hotspot/evoucher/page.tsx` | 480 | 0 | tabel |
| `/admin/hotspot/profile` | `app/admin/hotspot/profile/page.tsx` | 794 | 0 | Cyber*, modal, tabel, form |
| `/admin/hotspot/rekap-voucher` | `app/admin/hotspot/rekap-voucher/page.tsx` | 571 | 0 | tabel |
| `/admin/hotspot/template` | `app/admin/hotspot/template/page.tsx` | 518 | 12 | Cyber*, modal, tabel, form |
| `/admin/hotspot/voucher` | `app/admin/hotspot/voucher/page.tsx` | 1225 | 0 | modal, tabel, form |
| `/admin/invoices/import` | `app/admin/invoices/import/page.tsx` | 408 | 0 | tabel |
| `/admin/invoices` | `app/admin/invoices/page.tsx` | 1668 | 54 | modal, tabel, form |
| `/admin/ippool` | `app/admin/ippool/page.tsx` | 533 | 0 | Cyber*, modal, tabel |
| `/admin/isolated-users` | `app/admin/isolated-users/page.tsx` | 479 | 0 |  |
| `/admin/keuangan/kewajiban` | `app/admin/keuangan/kewajiban/page.tsx` | 572 | 0 | modal, tabel, form |
| `/admin/keuangan` | `app/admin/keuangan/page.tsx` | 1089 | 0 | modal, tabel, form |
| `/admin/keuangan/pengeluaran` | `app/admin/keuangan/pengeluaran/page.tsx` | 537 | 0 | modal, form |
| `/admin/laporan` | `app/admin/laporan/page.tsx` | 519 | 1 | tabel |
| `/admin/login` | `app/admin/login/page.tsx` | 442 | 0 | form |
| `/admin/logs/activity` | `app/admin/logs/activity/page.tsx` | 248 | 0 | tabel |
| `/admin/management` | `app/admin/management/page.tsx` | 637 | 0 | Cyber*, modal, tabel, form |
| `/admin/manual-payments` | `app/admin/manual-payments/page.tsx` | 814 | 0 | modal, tabel |
| `/admin/network/customers` | `app/admin/network/customers/page.tsx` | 638 | 0 | Cyber*, modal, tabel, form |
| `/admin/network/diagrams` | `app/admin/network/diagrams/page.tsx` | 1031 | 0 | tabel |
| `/admin/network/fiber-cables` | `app/admin/network/fiber-cables/page.tsx` | 692 | 12 | form |
| `/admin/network/fiber-cores` | `app/admin/network/fiber-cores/page.tsx` | 669 | 12 |  |
| `/admin/network/fiber-joint-closures` | `app/admin/network/fiber-joint-closures/page.tsx` | 661 | 0 | Cyber*, modal, tabel, peta, form |
| `/admin/network/fiber-odcs` | `app/admin/network/fiber-odcs/page.tsx` | 5 | 0 |  |
| `/admin/network/fiber-odps` | `app/admin/network/fiber-odps/page.tsx` | 5 | 0 |  |
| `/admin/network/infrastruktur` | `app/admin/network/infrastruktur/page.tsx` | 532 | 0 | tabel |
| `/admin/network/map` | `app/admin/network/map/page.tsx` | 5 | 0 |  |
| `/admin/network/odcs` | `app/admin/network/odcs/page.tsx` | 593 | 0 | Cyber*, modal, tabel, peta, form |
| `/admin/network/odps` | `app/admin/network/odps/page.tsx` | 863 | 0 | Cyber*, modal, tabel, peta, form |
| `/admin/network/olts` | `app/admin/network/olts/page.tsx` | 1502 | 0 | tabel, peta, form |
| `/admin/network/onus` | `app/admin/network/onus/page.tsx` | 17 | 0 |  |
| `/admin/network/routers` | `app/admin/network/routers/page.tsx` | 1126 | 7 | Cyber*, peta, form |
| `/admin/network/splice-points` | `app/admin/network/splice-points/page.tsx` | 991 | 12 | form |
| `/admin/network/trace` | `app/admin/network/trace/page.tsx` | 371 | 6 |  |
| `/admin/network/unified-map` | `app/admin/network/unified-map/page.tsx` | 401 | 7 |  |
| `/admin/network/vpn-client` | `app/admin/network/vpn-client/page.tsx` | 1878 | 1 | form |
| `/admin/network/vpn-server` | `app/admin/network/vpn-server/page.tsx` | 1674 | 4 | Cyber*, form |
| `/admin/notifications` | `app/admin/notifications/page.tsx` | 489 | 1 |  |
| `/admin/notifications/push` | `app/admin/notifications/push/page.tsx` | 0 | 0 |  |
| `/admin/olt/[id]` | `app/admin/olt/[id]/page.tsx` | 3360 | 95 | tabel |
| `/admin/olt/alerts` | `app/admin/olt/alerts/page.tsx` | 316 | 0 |  |
| `/admin/olt/monitoring` | `app/admin/olt/monitoring/page.tsx` | 485 | 0 |  |
| `/admin/ont-removal-tasks` | `app/admin/ont-removal-tasks/page.tsx` | 371 | 0 | tabel |
| `/admin` | `app/admin/page.tsx` | 698 | 0 | tabel, grafik |
| `/admin/panduan` | `app/admin/panduan/page.tsx` | 134 | 0 |  |
| `/admin/payment-gateway` | `app/admin/payment-gateway/page.tsx` | 994 | 0 | tabel |
| `/admin/payment-proofs` | `app/admin/payment-proofs/page.tsx` | 308 | 0 | tabel |
| `/admin/payment/bank-accounts` | `app/admin/payment/bank-accounts/page.tsx` | 210 | 0 | Cyber*, form |
| `/admin/pppoe/addons` | `app/admin/pppoe/addons/page.tsx` | 241 | 1 | tabel |
| `/admin/pppoe/approvals` | `app/admin/pppoe/approvals/page.tsx` | 297 | 0 |  |
| `/admin/pppoe/areas` | `app/admin/pppoe/areas/page.tsx` | 391 | 0 | Cyber*, modal, tabel, form |
| `/admin/pppoe/customers` | `app/admin/pppoe/customers/page.tsx` | 5 | 0 |  |
| `/admin/pppoe/installers` | `app/admin/pppoe/installers/page.tsx` | 282 | 0 | Cyber*, modal, form |
| `/admin/pppoe/profiles` | `app/admin/pppoe/profiles/page.tsx` | 1321 | 1 | Cyber*, modal, tabel, form |
| `/admin/pppoe/registrations` | `app/admin/pppoe/registrations/page.tsx` | 722 | 0 | Cyber*, modal, tabel |
| `/admin/pppoe/stopped` | `app/admin/pppoe/stopped/page.tsx` | 654 | 0 | tabel |
| `/admin/pppoe/users/[id]/balance` | `app/admin/pppoe/users/[id]/balance/page.tsx` | 498 | 0 | Cyber*, modal, tabel, form |
| `/admin/pppoe/users/[id]` | `app/admin/pppoe/users/[id]/page.tsx` | 657 | 0 |  |
| `/admin/pppoe/users/new` | `app/admin/pppoe/users/new/page.tsx` | 698 | 0 | Cyber*, peta, form |
| `/admin/pppoe/users` | `app/admin/pppoe/users/page.tsx` | 2833 | 57 | Cyber*, modal, tabel, peta, form |
| `/admin/push-notifications` | `app/admin/push-notifications/page.tsx` | 975 | 0 | tabel |
| `/admin/referrals` | `app/admin/referrals/page.tsx` | 368 | 0 | Cyber*, tabel |
| `/admin/sessions/hotspot` | `app/admin/sessions/hotspot/page.tsx` | 480 | 0 | Cyber*, tabel |
| `/admin/sessions` | `app/admin/sessions/page.tsx` | 702 | 1 | Cyber*, tabel |
| `/admin/sessions/pppoe` | `app/admin/sessions/pppoe/page.tsx` | 436 | 0 | Cyber*, tabel |
| `/admin/settings/cloudflare-tunnel` | `app/admin/settings/cloudflare-tunnel/page.tsx` | 507 | 0 |  |
| `/admin/settings/company` | `app/admin/settings/company/page.tsx` | 595 | 0 | Cyber*, form |
| `/admin/settings/cron` | `app/admin/settings/cron/page.tsx` | 669 | 0 | Cyber*, tabel |
| `/admin/settings/database` | `app/admin/settings/database/page.tsx` | 660 | 1 | tabel |
| `/admin/settings/email` | `app/admin/settings/email/page.tsx` | 1447 | 4 | Cyber*, tabel |
| `/admin/settings/footer` | `app/admin/settings/footer/page.tsx` | 171 | 0 | Cyber*, form |
| `/admin/settings/genieacs/[deviceId]` | `app/admin/settings/genieacs/[deviceId]/page.tsx` | 10 | 0 |  |
| `/admin/settings/genieacs` | `app/admin/settings/genieacs/page.tsx` | 5 | 0 |  |
| `/admin/settings/isolation/mikrotik` | `app/admin/settings/isolation/mikrotik/page.tsx` | 697 | 0 | Cyber* |
| `/admin/settings/isolation` | `app/admin/settings/isolation/page.tsx` | 514 | 0 | Cyber* |
| `/admin/settings/isolation/templates` | `app/admin/settings/isolation/templates/page.tsx` | 575 | 0 | Cyber* |
| `/admin/settings/promo-banner` | `app/admin/settings/promo-banner/page.tsx` | 321 | 2 | Cyber*, modal, form |
| `/admin/settings/referral` | `app/admin/settings/referral/page.tsx` | 199 | 0 | Cyber* |
| `/admin/settings/security` | `app/admin/settings/security/page.tsx` | 390 | 0 |  |
| `/admin/settings/telegram-bot` | `app/admin/settings/telegram-bot/page.tsx` | 428 | 0 |  |
| `/admin/settings/telegram` | `app/admin/settings/telegram/page.tsx` | 515 | 1 |  |
| `/admin/settings/whatsapp` | `app/admin/settings/whatsapp/page.tsx` | 127 | 0 |  |
| `/admin/suspend-requests` | `app/admin/suspend-requests/page.tsx` | 368 | 0 | modal, tabel |
| `/admin/system` | `app/admin/system/page.tsx` | 474 | 2 |  |
| `/admin/technicians` | `app/admin/technicians/page.tsx` | 302 | 0 | tabel |
| `/admin/tickets/[id]` | `app/admin/tickets/[id]/page.tsx` | 270 | 0 | form |
| `/admin/tickets/categories` | `app/admin/tickets/categories/page.tsx` | 331 | 15 | Cyber*, modal, form |
| `/admin/tickets` | `app/admin/tickets/page.tsx` | 755 | 1 | tabel |
| `/admin/tickets/system-categories` | `app/admin/tickets/system-categories/page.tsx` | 132 | 5 |  |
| `/admin/topup-requests` | `app/admin/topup-requests/page.tsx` | 296 | 0 |  |
| `/admin/whatsapp/history` | `app/admin/whatsapp/history/page.tsx` | 400 | 1 | tabel |
| `/admin/whatsapp/notifications` | `app/admin/whatsapp/notifications/page.tsx` | 433 | 0 |  |
| `/admin/whatsapp` | `app/admin/whatsapp/page.tsx` | 14 | 0 |  |
| `/admin/whatsapp/providers` | `app/admin/whatsapp/providers/page.tsx` | 778 | 0 | Cyber*, modal, form |
| `/admin/whatsapp/send` | `app/admin/whatsapp/send/page.tsx` | 676 | 0 | Cyber*, tabel, form |
| `/admin/whatsapp/templates` | `app/admin/whatsapp/templates/page.tsx` | 558 | 5 |  |

## Agen (5)

| Route | File | Baris | Hex | Fitur |
|---|---|---:|---:|---|
| `/agent/dashboard` | `app/agent/dashboard/page.tsx` | 1194 | 0 |  |
| `/agent` | `app/agent/page.tsx` | 326 | 0 | form |
| `/agent/sessions` | `app/agent/sessions/page.tsx` | 371 | 0 | tabel |
| `/agent/tickets` | `app/agent/tickets/page.tsx` | 545 | 0 |  |
| `/agent/vouchers` | `app/agent/vouchers/page.tsx` | 540 | 0 | tabel |

## Kolektor (10)

| Route | File | Baris | Hex | Fitur |
|---|---|---:|---:|---|
| `/collector/billing` | `app/collector/(portal)/billing/page.tsx` | 814 | 0 | tabel |
| `/collector/customers` | `app/collector/(portal)/customers/page.tsx` | 492 | 0 | tabel |
| `/collector/dashboard` | `app/collector/(portal)/dashboard/page.tsx` | 192 | 0 |  |
| `/collector/isolir` | `app/collector/(portal)/isolir/page.tsx` | 403 | 0 | tabel |
| `/collector/my-collections` | `app/collector/(portal)/my-collections/page.tsx` | 120 | 0 |  |
| `/collector/ont` | `app/collector/(portal)/ont/page.tsx` | 204 | 0 |  |
| `/collector/proofs` | `app/collector/(portal)/proofs/page.tsx` | 170 | 0 |  |
| `/collector/settlements` | `app/collector/(portal)/settlements/page.tsx` | 218 | 0 |  |
| `/collector/login` | `app/collector/login/page.tsx` | 192 | 0 | form |
| `/collector` | `app/collector/page.tsx` | 5 | 0 |  |

## Pelanggan (17)

| Route | File | Baris | Hex | Fitur |
|---|---|---:|---:|---|
| `/customer/history` | `app/customer/history/page.tsx` | 1151 | 42 | Cyber*, modal, tabel |
| `/customer/invoices` | `app/customer/invoices/page.tsx` | 606 | 0 | Cyber*, modal |
| `/customer/login` | `app/customer/login/page.tsx` | 418 | 0 | form |
| `/customer/offline` | `app/customer/offline/page.tsx` | 38 | 0 |  |
| `/customer` | `app/customer/page.tsx` | 793 | 0 | Cyber* |
| `/customer/profile` | `app/customer/profile/page.tsx` | 277 | 0 | Cyber* |
| `/customer/referral` | `app/customer/referral/page.tsx` | 559 | 0 | Cyber* |
| `/customer/renewal` | `app/customer/renewal/page.tsx` | 653 | 0 | Cyber* |
| `/customer/speedtest` | `app/customer/speedtest/page.tsx` | 87 | 0 | Cyber* |
| `/customer/suspend` | `app/customer/suspend/page.tsx` | 273 | 0 | Cyber* |
| `/customer/tickets/[id]` | `app/customer/tickets/[id]/page.tsx` | 219 | 0 | Cyber* |
| `/customer/tickets/create` | `app/customer/tickets/create/page.tsx` | 602 | 0 | Cyber*, form |
| `/customer/tickets` | `app/customer/tickets/page.tsx` | 170 | 0 |  |
| `/customer/topup-direct` | `app/customer/topup-direct/page.tsx` | 487 | 0 | Cyber* |
| `/customer/topup-request` | `app/customer/topup-request/page.tsx` | 297 | 0 | Cyber*, form |
| `/customer/upgrade` | `app/customer/upgrade/page.tsx` | 442 | 0 | Cyber* |
| `/customer/wifi` | `app/customer/wifi/page.tsx` | 574 | 0 | Cyber*, tabel |

## Teknisi (13)

| Route | File | Baris | Hex | Fitur |
|---|---|---:|---:|---|
| `/technician/customers` | `app/technician/(portal)/customers/page.tsx` | 568 | 3 | Cyber*, tabel |
| `/technician/dashboard` | `app/technician/(portal)/dashboard/page.tsx` | 258 | 2 | Cyber* |
| `/technician/genieacs` | `app/technician/(portal)/genieacs/page.tsx` | 622 | 0 | Cyber*, tabel |
| `/technician/isolated` | `app/technician/(portal)/isolated/page.tsx` | 272 | 0 | Cyber*, tabel |
| `/technician/monitor` | `app/technician/(portal)/monitor/page.tsx` | 419 | 0 | Cyber*, tabel |
| `/technician/offline` | `app/technician/(portal)/offline/page.tsx` | 220 | 0 | Cyber*, tabel |
| `/technician/online` | `app/technician/(portal)/online/page.tsx` | 260 | 0 | Cyber*, tabel |
| `/technician/ont-tasks` | `app/technician/(portal)/ont-tasks/page.tsx` | 207 | 0 | Cyber* |
| `/technician/profile` | `app/technician/(portal)/profile/page.tsx` | 185 | 0 | Cyber* |
| `/technician/register` | `app/technician/(portal)/register/page.tsx` | 677 | 0 | Cyber*, form |
| `/technician/tickets` | `app/technician/(portal)/tickets/page.tsx` | 492 | 0 | Cyber* |
| `/technician/login` | `app/technician/login/page.tsx` | 216 | 0 | form |
| `/technician` | `app/technician/page.tsx` | 6 | 0 |  |

## Publik / Auth (17)

| Route | File | Baris | Hex | Fitur |
|---|---|---:|---:|---|
| `/daftar` | `app/daftar/page.tsx` | 588 | 0 | Cyber*, peta, form |
| `/docs/isolation` | `app/docs/isolation/page.tsx` | 558 | 0 | tabel |
| `/evoucher` | `app/evoucher/page.tsx` | 326 | 2 | form |
| `/evoucher/pay/[token]` | `app/evoucher/pay/[token]/page.tsx` | 160 | 0 |  |
| `/isolated` | `app/isolated/page.tsx` | 502 | 83 |  |
| `/login` | `app/login/page.tsx` | 5 | 0 |  |
| `/offline` | `app/offline/page.tsx` | 73 | 0 |  |
| `/` | `app/page.tsx` | 8 | 0 |  |
| `/pay-manual/[token]` | `app/pay-manual/[token]/page.tsx` | 457 | 0 | form |
| `/pay-manual` | `app/pay-manual/page.tsx` | 542 | 0 | form |
| `/pay/[token]` | `app/pay/[token]/page.tsx` | 444 | 0 |  |
| `/pay/qris/[orderId]` | `app/pay/qris/[orderId]/page.tsx` | 212 | 0 |  |
| `/payment/cancel` | `app/payment/cancel/page.tsx` | 21 | 0 |  |
| `/payment/failed` | `app/payment/failed/page.tsx` | 141 | 0 |  |
| `/payment/failure` | `app/payment/failure/page.tsx` | 22 | 0 |  |
| `/payment/pending` | `app/payment/pending/page.tsx` | 191 | 0 |  |
| `/payment/success` | `app/payment/success/page.tsx` | 361 | 0 |  |
