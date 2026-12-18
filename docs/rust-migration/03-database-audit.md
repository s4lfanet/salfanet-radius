# 03 — Database Audit

Sumber: `backend/prisma/schema.prisma` dan pemakaian di `backend/src`, commit `c8d1f0f0`. Audit statis; **tidak ada database yang dijalankan atau disentuh**.

## Angka pokok

| Item | Jumlah |
|---|---:|
| Model | 147 |
| Enum | 36 |
| Relasi dengan foreign key | 99 (Cascade 54, SetNull 19, Restrict 1, default 25) |
| `@@index` | 335 |
| Model dengan `@updatedAt` (tanpa default di DB) | 91 |
| Model dengan ID `cuid()`/`uuid()` dari aplikasi | 81 |
| Kolom DateTime / Json / Decimal / Float | 348 / 27 / 17 / 52 |
| Pemakaian `$transaction` | 52 di 37 file |
| Pemakaian raw SQL | 178 di 41 file (7 `Unsafe` di 4 file) |
| `SELECT ... FOR UPDATE` atau `isolationLevel` | 0 |

Datasource: MySQL, `connection_limit=10&pool_timeout=20` (`backend/.env.example`).

## Temuan

### D-1 CRITICAL — Dua konvensi waktu dalam satu database (R-05)

- Baris yang ditulis Prisma berisi **UTC** (`backend/src/lib/timezone.ts`, komentar kepala file).
- `radacct` dan `radpostauth` ditulis FreeRADIUS dalam **waktu lokal**. Kode mengompensasi dengan `Date.now() + getTimezoneOffsetMs()` (`app/api/sessions/route.ts:176`, `app/api/agent/sessions/route.ts:122`, `services/technician/connectivity.service.ts:100`).
- MySQL dikonfigurasi `default-time-zone` lokal oleh installer, jadi `NOW()` di raw SQL menghasilkan waktu lokal. Contoh: ledger ditulis dengan `NOW()` di `services/payment/invoice-payment.service.ts:286`, sedangkan ledger auto-renewal ditulis Prisma dalam UTC (`cron/invoice-jobs.ts`).
- `services/billing/transaction-customer.service.ts:47` mencampur `UTC_TIMESTAMP(3)` dan `NOW(3)` dalam satu statement.

**Dampak ke Rust:** driver SQLx MySQL menyetel `time_zone` sesi ke `+00:00` secara default, sehingga `NOW()` dan `CURRENT_TIMESTAMP` akan berbeda hasil dari backend lama. Opsi koneksi harus diset eksplisit dan dibuktikan dengan test di PHASE 1.

**Keputusan yang diperlukan:** pertahankan konvensi per tabel apa adanya (disarankan), dengan tipe Rust berbeda untuk "UTC" dan "waktu lokal NAS" agar tidak tercampur.

### D-2 CRITICAL — Skema dikelola `db push --accept-data-loss`, tanpa riwayat migration (R-03)

Tidak ada `backend/prisma/migrations/`. Perintah dengan `--accept-data-loss` ada di `frontend/vps-install/updater.sh:394,734`, `install-app.sh:379`, `install-pm2.sh:734`, `deploy/deploy.sh:86`, `frontend/production/smart-deploy.sh:145`.

**Dampak:** tabel atau kolom yang dibuat Rust di luar `schema.prisma` (misalnya job queue SQLx) dapat dihapus pada update berikutnya. Selama koeksistensi, **semua objek baru wajib dideklarasikan di `schema.prisma`**, dan `sqlx migrate` tidak boleh dipakai.

### D-3 HIGH — Nilai yang diisi Prisma, bukan database

91 model memakai `@updatedAt` tanpa default DB, dan 81 model membuat ID di aplikasi (banyak model lain mengisi ID manual dengan `nanoid()`, `crypto.randomUUID()`, atau pola `txn_<ms>_<random>`). Insert/update dari SQLx harus mengisi `updatedAt` dan ID sendiri, dengan format ID yang sama.

### D-4 HIGH — Idempotensi tidak dijamin constraint (R-11, R-12, R-13)

- `transactions.reference` hanya di-index. `INSERT IGNORE` dengan `id` acak (`invoice-payment.service.ts:286`, `order-settlement.service.ts:240,686`) tidak mencegah duplikat.
- `invoices` tidak punya unique atas pelanggan + periode. Dedup hanya `findFirst` di dalam transaksi tanpa lock (`cron/invoice-jobs.ts:163`).
- `payments.invoiceId` unik (baik), artinya pembayaran parsial tidak didukung skema.

Constraint baru harus didahului pemeriksaan duplikat di data produksi.

### D-5 MEDIUM — Uang

Hampir semua kolom uang bertipe `Int` (rupiah utuh). Pengecualian `Decimal`: `invoice.taxRate`, `registrationRequest.installationFee`, `manualPayment.amount`. PPN dihitung dengan floating point JS lalu `Math.round` (`cron/invoice-jobs.ts`). Rust memakai `i64` untuk rupiah dan `rust_decimal` untuk tarif, dengan test yang membandingkan pembulatan terhadap hasil lama. Kolom `Float` hanya dipakai untuk koordinat dan telemetri.

### D-6 MEDIUM — Cascade dan relasi

25 relasi memakai perilaku default Prisma dan 54 `Cascade`. Rust harus mengandalkan FK di DB; verifikasi pada dump skema nyata bahwa FK memang ada (drift mungkin terjadi pada instalasi lama).

### D-7 LOW — Raw SQL `Unsafe`

7 pemakaian di `hotspot/voucher/delete-multiple`, `telegram/send-health`, `services/hotspot.service.ts:143`, `services/radius/stale-sessions.ts:33`. Belum diverifikasi satu per satu apakah inputnya berparameter; periksa saat modul dimigrasikan.

## Tabel FreeRADIUS

`radcheck`, `radreply`, `radusergroup`, `radgroupcheck`, `radgroupreply`, `radacct`, `radpostauth`, `nas`, `nasreload`, `radippool`, ditambah `radius_sync_queue` milik aplikasi. `radcheck` memakai kolom tambahan `nas_identifier`. Prosedur IP pool ada di `deploy/freeradius/fr_allocate_sp.sql` (di luar Prisma).

## Belum diaudit

Perlu database staging: skema aktual vs Prisma, charset/collation, slow query log, `EXPLAIN` pada query dashboard, jumlah baris, dan penggunaan connection pool. N+1 belum dipetakan menyeluruh; indikasi ada pada loop per pelanggan di `cron/invoice-jobs.ts` dan `cron/additional-jobs.ts`.

## Lampiran A — Seluruh model Prisma

147 model, dari `backend/prisma/schema.prisma`. Kolom "Dari app" = nilai yang diisi Prisma di aplikasi, sehingga Rust wajib mengisinya sendiri.

| Model | Tabel | Baris skema | Kolom | PK | FK (onDelete) | Unique | Index | Dari app |
|---|---|---:|---:|---|---|---|---:|---|
| agentSale | agent_sales | 10 | 11 | id String app-supplied | agentId→agent (Cascade) | — | 3 | — |
| agentDeposit | agent_deposits | 30 | 19 | id String app-supplied | agentId→agent (Cascade) | paymentToken | 3 | updatedAt |
| agent | agents | 58 | 13 | id String app-supplied | routerId→router (SetNull) | phone | 2 | updatedAt |
| company | companies | 85 | 50 | id String app-supplied | — | — | 0 | updatedAt |
| qrisPending | qris_pending | 151 | 13 | id String app-supplied | — | orderId | 3 | updatedAt |
| isolationTemplate | isolation_templates | 172 | 9 | id String app-supplied | — | — | 2 | updatedAt |
| hotspotProfile | hotspot_profiles | 194 | 18 | id String app-supplied | — | name | 0 | updatedAt |
| hotspotVoucher | hotspot_vouchers | 219 | 16 | id String app-supplied | orderId→voucherOrder (default); profileId→hotspotProfile (default); routerId→router (default); agentId→agent (default) | code | 6 | updatedAt |
| invoice | invoices | 250 | 29 | id String app-supplied | userId→pppoeUser (default) | invoiceNumber; paymentToken | 7 | updatedAt |
| vpnServer | vpn_servers | 321 | 21 | id String uuid() | — | — | 0 | id (id), updatedAt |
| vpnClient | vpn_clients | 349 | 17 | id String uuid() | vpnServerId→vpnServer (Cascade) | username; vpnServerId, vpnIp | 0 | id (id), updatedAt |
| router | nas | 375 | 21 | id String app-supplied | vpnClientId→vpnClient (SetNull) | nasname, ports, secret | 3 | updatedAt |
| paymentGateway | payment_gateways | 411 | 19 | id String app-supplied | — | provider | 0 | updatedAt |
| payment | payments | 437 | 9 | id String app-supplied | gatewayId→paymentGateway (default); invoiceId→invoice (default) | invoiceId | 4 | — |
| registrationRequest | registration_requests | 458 | 20 | id String app-supplied | areaId→pppoeArea (default); profileId→pppoeProfile (default); invoiceId→invoice (default); pppoeUserId→pppoeUser (default) | phone; invoiceId; pppoeUserId | 4 | updatedAt |
| pppoeCustomer | pppoe_customers | 491 | 12 | id String app-supplied | areaId→pppoeArea (default) | customerId | 4 | updatedAt |
| pppoeProfile | pppoe_profiles | 514 | 26 | id String app-supplied | — | name | 1 | updatedAt |
| pppoeArea | pppoe_areas | 548 | 6 | id String app-supplied | — | name | 0 | updatedAt |
| pppoeUser | pppoe_users | 564 | 47 | id String app-supplied | pppoeCustomerId→pppoeCustomer (SetNull); profileId→pppoeProfile (default); areaId→pppoeArea (default); routerId→router (default); referredById→pppoeUser (SetNull); registeredByTechnicianId→technician (SetNull); installerId→installer (Restrict) | username; customerId; referralCode | 19 | updatedAt |
| radacct | radacct | 682 | 29 | radacctid BigInt autoincrement() | — | acctuniqueid | 10 | — |
| radcheck | radcheck | 726 | 6 | id Int autoincrement() | — | username, attribute, nas_identifier | 2 | — |
| radgroupcheck | radgroupcheck | 739 | 5 | id Int autoincrement() | — | — | 1 | — |
| radgroupreply | radgroupreply | 749 | 5 | id Int autoincrement() | — | — | 1 | — |
| radpostauth | radpostauth | 759 | 5 | id Int autoincrement() | — | — | 3 | — |
| radreply | radreply | 772 | 6 | id Int autoincrement() | — | username, attribute, nas_identifier | 2 | — |
| radusergroup | radusergroup | 785 | 5 | id Int autoincrement() | — | username, groupname, nas_identifier | 3 | — |
| sessions | sessions | 798 | 10 | id String app-supplied | userId→pppoeUser (default) | sessionId | 1 | — |
| users | users | 814 | 7 | id String app-supplied | — | email | 0 | updatedAt |
| voucherOrder | voucher_orders | 824 | 14 | id String app-supplied | profileId→hotspotProfile (default) | orderNumber; paymentToken | 3 | updatedAt |
| voucherTemplate | voucher_templates | 848 | 7 | id String app-supplied | — | — | 0 | updatedAt |
| webhookLog | webhook_logs | 860 | 12 | id String app-supplied | gatewayId→paymentGateway (default) | — | 4 | — |
| whatsapp_history | whatsapp_history | 882 | 8 | id String app-supplied | — | — | 0 | — |
| whatsapp_providers | whatsapp_providers | 893 | 11 | id String app-supplied | — | — | 0 | updatedAt |
| whatsapp_templates | whatsapp_templates | 907 | 7 | id String app-supplied | — | type | 0 | updatedAt |
| whatsapp_reminder_settings | whatsapp_reminder_settings | 917 | 11 | id String app-supplied | — | — | 0 | updatedAt |
| customerSession | customer_sessions | 931 | 10 | id String cuid() | — | token | 3 | id (id), updatedAt |
| pushSubscription | push_subscriptions | 949 | 11 | id String cuid() | userId→pppoeUser (Cascade) | endpoint | 2 | id (id), updatedAt |
| customerPushToken | customer_push_tokens | 970 | 6 | id String cuid() | userId→pppoeUser (Cascade) | token | 1 | id (id) |
| appFlag | app_flags | 985 | 3 | key String app-supplied | — | — | 0 | — |
| customerAppNotice | customer_app_notices | 995 | 6 | id String cuid() | userId→pppoeUser (Cascade) | — | 1 | id (id) |
| agentPushSubscription | agent_push_subscriptions | 1008 | 11 | id String cuid() | agentId→agent (Cascade) | endpoint | 2 | id (id), updatedAt |
| technicianPushSubscription | technician_push_subscriptions | 1027 | 11 | id String cuid() | technicianId→technician (Cascade) | endpoint | 2 | id (id), updatedAt |
| transactionCategory | transaction_categories | 1046 | 7 | id String app-supplied | — | name | 1 | updatedAt |
| transaction | transactions | 1060 | 13 | id String app-supplied | categoryId→transactionCategory (default); pppoeUserId→pppoeUser (SetNull) | — | 6 | updatedAt |
| regulatorySetting | regulatory_settings | 1094 | 9 | id String "default" | — | — | 0 | updatedAt |
| regulatoryAdjustment | regulatory_adjustments | 1110 | 9 | id String app-supplied | — | invoiceNumber | 1 | — |
| cronHistory | cron_history | 1125 | 8 | id String app-supplied | — | — | 3 | — |
| cronScheduleConfig | cron_schedule_config | 1141 | 5 | jobType String app-supplied | — | — | 0 | updatedAt |
| radiusSyncQueue | radius_sync_queue | 1154 | 14 | id String app-supplied | — | — | 3 | updatedAt |
| externalTask | external_task | 1184 | 16 | id String uuid() | — | entityType, entityId, operation | 3 | id (id), updatedAt |
| cronLock | cron_lock | 1212 | 4 | jobKey String app-supplied | — | — | 0 | — |
| networkServer | network_servers | 1273 | 9 | id String app-supplied | routerId→router (default) | — | 1 | updatedAt |
| networkOLT | network_olts | 1289 | 35 | id String app-supplied | — | — | 0 | updatedAt |
| oltOnuStatus | olt_onu_status | 1343 | 29 | id String cuid() | oltId→networkOLT (Cascade); customerId→pppoeUser (default) | oltId, frame, slot, port, onuId | 5 | id (id), updatedAt |
| oltPerformanceMetric | olt_performance_metrics | 1388 | 14 | id String cuid() | oltId→networkOLT (Cascade) | — | 2 | id (id) |
| oltAlert | olt_alerts | 1412 | 16 | id String cuid() | oltId→networkOLT (Cascade); onuId→oltOnuStatus (Cascade) | — | 6 | id (id), updatedAt |
| oltAlertSettings | olt_alert_settings | 1443 | 12 | id String cuid() | oltId→networkOLT (Cascade) | — | 2 | id (id), updatedAt |
| oltMonitoringLog | olt_monitoring_logs | 1465 | 7 | id String cuid() | oltId→networkOLT (Cascade) | — | 4 | id (id) |
| oltCustomAlertRule | olt_custom_alert_rules | 1484 | 15 | id String cuid() | oltId→networkOLT (Cascade) | — | 3 | id (id), updatedAt |
| networkOLTRouter | network_olt_routers | 1548 | 8 | id String app-supplied | oltId→networkOLT (Cascade); routerId→router (Cascade) | oltId, routerId | 2 | updatedAt |
| networkODC | network_odcs | 1566 | 19 | id String app-supplied | oltId→networkOLT (Cascade); otbId→network_otbs (default) | — | 3 | updatedAt |
| networkODP | network_odps | 1596 | 28 | id String app-supplied | oltId→networkOLT (SetNull); odcId→networkODC (SetNull); parentOdpId→networkODP (default) | — | 5 | updatedAt |
| odpCustomerAssignment | odp_customer_assignments | 1639 | 8 | id String app-supplied | customerId→pppoeUser (Cascade); odpId→networkODP (Cascade) | customerId; odpId, portNumber | 2 | updatedAt |
| mapSettings | map_settings | 1657 | 9 | id String app-supplied | — | — | 0 | updatedAt |
| genieacsSettings | genieacs_settings | 1671 | 8 | id String app-supplied | — | — | 0 | updatedAt |
| notification | notifications | 1688 | 7 | id String cuid() | — | — | 2 | id (id) |
| pushBroadcast | push_broadcasts | 1702 | 11 | id String cuid() | — | — | 2 | id (id) |
| agentNotification | agent_notifications | 1720 | 8 | id String cuid() | agentId→agent (Cascade) | — | 3 | id (id) |
| customerNotificationRead | customer_notification_reads | 1737 | 4 | id String cuid() | — | userId, eventKey | 1 | id (id) |
| adminUser | admin_users | 1748 | 15 | id String cuid() | areaId→pppoeArea (SetNull) | username; email | 4 | id (id), updatedAt |
| adminPushToken | admin_push_tokens | 1785 | 6 | id String cuid() | adminId→adminUser (Cascade) | token | 1 | id (id) |
| collectorPushToken | collector_push_tokens | 1800 | 6 | id String cuid() | collectorId→adminUser (Cascade) | token | 1 | id (id) |
| technicianPushToken | technician_push_tokens | 1815 | 6 | id String cuid() | — | token | 1 | id (id) |
| agentPushToken | agent_push_tokens | 1828 | 6 | id String cuid() | agentId→agent (Cascade) | token | 1 | id (id) |
| collectorNotification | collector_notifications | 1843 | 8 | id String cuid() | collectorId→adminUser (Cascade) | — | 2 | id (id) |
| collectorPushSubscription | collector_push_subscriptions | 1862 | 11 | id String cuid() | collectorId→adminUser (Cascade) | endpoint | 1 | id (id), updatedAt |
| adminPushSubscription | admin_push_subscriptions | 1880 | 11 | id String cuid() | adminId→adminUser (Cascade) | endpoint | 2 | id (id), updatedAt |
| adminTwoFactorPending | admin_two_factor_pending | 1899 | 5 | id String cuid() | — | token | 2 | id (id) |
| permission | permissions | 1912 | 8 | id String cuid() | — | key | 2 | id (id), updatedAt |
| rolePermission | role_permissions | 1930 | 4 | id String cuid() | permissionId→permission (Cascade) | role, permissionId | 2 | id (id) |
| userPermission | user_permissions | 1944 | 4 | id String cuid() | userId→adminUser (Cascade); permissionId→permission (Cascade) | userId, permissionId | 2 | id (id) |
| manualPayment | manual_payments | 1979 | 16 | id String cuid() | userId→pppoeUser (Cascade); invoiceId→invoice (Cascade) | — | 4 | id (id), updatedAt |
| ontRemoval | ont_removals | 2006 | 6 | id String cuid() | — | — | 3 | id (id) |
| ontRemovalTask | ont_removal_tasks | 2028 | 16 | id String cuid() | — | — | 4 | id (id), updatedAt |
| collectorSettlementConfirmation | collector_settlement_confirmations | 2059 | 6 | id String cuid() | — | collectorId, date | 2 | id (id) |
| paymentProof | payment_proofs | 2073 | 11 | id String cuid() | — | — | 3 | id (id) |
| backupHistory | backup_history | 2092 | 9 | id String cuid() | — | — | 3 | id (id) |
| telegramBackupSettings | telegram_backup_settings | 2109 | 11 | id String cuid() | — | — | 0 | id (id), updatedAt |
| telegramBotSettings | telegram_bot_settings | 2127 | 10 | id String cuid() | — | — | 0 | id (id), updatedAt |
| activityLog | activity_logs | 2147 | 11 | id String cuid() | — | — | 4 | id (id) |
| emailSettings | email_settings | 2167 | 18 | id String cuid() | — | — | 0 | id (id), updatedAt |
| emailHistory | email_history | 2195 | 8 | id String cuid() | — | — | 3 | id (id) |
| emailTemplate | email_templates | 2211 | 8 | id String cuid() | — | type | 2 | id (id), updatedAt |
| genieacsVirtualParameter | genieacs_virtual_parameters | 2226 | 15 | id String cuid() | — | parameter | 3 | id (id), updatedAt |
| genieacsProvision | genieacs_provisions | 2250 | 8 | id String cuid() | — | name | 1 | id (id), updatedAt |
| genieacsPreset | genieacs_presets | 2264 | 13 | id String cuid() | — | name | 1 | id (id), updatedAt |
| genieacsVpScript | genieacs_vp_scripts | 2283 | 8 | id String cuid() | — | name | 1 | id (id), updatedAt |
| parameterDisplayConfig | parameter_display_config | 2297 | 14 | id Int autoincrement() | — | configType, section, parameterName | 3 | updatedAt |
| inventoryCategory | inventory_categories | 2326 | 5 | id String cuid() | — | name | 0 | id (id), updatedAt |
| inventorySupplier | inventory_suppliers | 2337 | 10 | id String cuid() | — | name | 0 | id (id), updatedAt |
| inventoryItem | inventory_items | 2353 | 16 | id String cuid() | categoryId→inventoryCategory (SetNull); supplierId→inventorySupplier (SetNull) | sku | 3 | id (id), updatedAt |
| inventoryMovement | inventory_movements | 2380 | 11 | id String cuid() | itemId→inventoryItem (Cascade) | — | 3 | id (id) |
| technician | technicians | 2401 | 11 | id String cuid() | — | phoneNumber | 3 | id (id), updatedAt |
| installer | installers | 2432 | 6 | id String cuid() | technicianId→technician (SetNull) | name; technicianId | 1 | id (id), updatedAt |
| technicianOtp | technician_otps | 2448 | 7 | id String cuid() | technicianId→technician (Cascade) | — | 4 | id (id) |
| workOrder | work_orders | 2465 | 17 | id String cuid() | technicianId→technician (SetNull) | — | 4 | id (id), updatedAt |
| ticket | tickets | 2492 | 26 | id String cuid() | customerId→pppoeUser (SetNull); categoryId→ticketCategory (SetNull) | ticketNumber | 7 | id (id), updatedAt |
| ticketMessage | ticket_messages | 2537 | 9 | id String cuid() | ticketId→ticket (Cascade) | — | 2 | id (id) |
| ticketCategory | ticket_categories | 2554 | 7 | id String cuid() | — | name | 0 | id (id), updatedAt |
| promoBanner | promo_banners | 2567 | 8 | id String cuid() | — | — | 1 | id (id), updatedAt |
| suspendRequest | suspend_requests | 2581 | 11 | id String cuid() | userId→pppoeUser (default) | — | 3 | id (id), updatedAt |
| referralReward | referral_rewards | 2602 | 9 | id String cuid() | referrerId→pppoeUser (Cascade); referredId→pppoeUser (Cascade) | — | 4 | id (id), updatedAt |
| addonType | addon_types | 2725 | 8 | id String cuid() | — | — | 1 | id (id), updatedAt |
| customerAddon | customer_addons | 2741 | 9 | id String cuid() | pppoeUserId→pppoeUser (Cascade); addonTypeId→addonType (Cascade) | — | 3 | id (id) |
| invoiceAddon | invoice_addons | 2761 | 5 | id String cuid() | invoiceId→invoice (Cascade); addonTypeId→addonType (SetNull) | — | 1 | id (id) |
| paymentPromise | payment_promises | 2777 | 12 | id String cuid() | pppoeUserId→pppoeUser (Cascade) | — | 3 | id (id), updatedAt |
| network_otbs | network_otbs | 2809 | 23 | id String app-supplied | oltId→networkOLT (SetNull) | code | 4 | updatedAt |
| fiber_cables | fiber_cables | 2842 | 14 | id String app-supplied | — | code | 2 | updatedAt |
| fiber_tubes | fiber_tubes | 2864 | 12 | id String app-supplied | cableId→fiber_cables (Cascade) | cableId, tubeNumber | 2 | updatedAt |
| fiber_cores | fiber_cores | 2885 | 12 | id String app-supplied | tubeId→fiber_tubes (Cascade) | tubeId, coreNumber | 4 | updatedAt |
| splice_points | splice_points | 2910 | 15 | id String app-supplied | incomingCoreId→fiber_cores (Cascade); outgoingCoreId→fiber_cores (Cascade) | — | 4 | updatedAt |
| cable_segments | cable_segments | 2935 | 16 | id String app-supplied | cableId→fiber_cables (Cascade) | — | 4 | updatedAt |
| core_assignment_history | core_assignment_history | 2960 | 12 | id String app-supplied | coreId→fiber_cores (Cascade) | — | 3 | — |
| network_joint_closures | network_joint_closures | 2980 | 22 | id String app-supplied | — | code | 4 | updatedAt |
| network_maintenance_history | network_maintenance_history | 3010 | 11 | id String app-supplied | — | — | 4 | — |
| network_nodes | network_nodes | 3029 | 12 | id String app-supplied | — | code | 4 | updatedAt |
| network_fiber_paths | network_fiber_paths | 3049 | 12 | id String app-supplied | — | — | 1 | updatedAt |
| radippool | radippool | 3070 | 9 | id Int autoincrement() | — | — | 3 | — |
| data_usage_by_period | data_usage_by_period | 3096 | 5 | @@id([username, period_start]) | — | — | 2 | — |
| cui | cui | 3114 | 6 | @@id([username, clientipaddress, callingstationid]) | — | — | 0 | — |
| nasreload | nasreload | 3130 | 2 | nasipaddress String app-supplied | — | — | 0 | — |
| paymentAttempt | payment_attempts | 3151 | 18 | id String cuid() | invoiceId→invoice (default) | orderId | 6 | id (id), updatedAt |
| employee | employees | 3190 | 17 | id String cuid() | defaultShiftId→workShift (SetNull) | technicianId; adminUserId | 4 | id (id), updatedAt |
| trackingConsent | tracking_consents | 3223 | 6 | id String cuid() | employeeId→employee (Cascade) | — | 1 | id (id) |
| workLocation | work_locations | 3238 | 8 | id String cuid() | — | — | 1 | id (id), updatedAt |
| technicianArea | technician_areas | 3256 | 4 | id String cuid() | areaId→pppoeArea (Cascade) | technicianId, areaId | 2 | id (id) |
| workShift | work_shifts | 3270 | 15 | id String cuid() | workLocationId→workLocation (SetNull) | — | 2 | id (id), updatedAt |
| shiftRoster | shift_roster | 3298 | 5 | id String cuid() | employeeId→employee (Cascade); shiftId→workShift (Cascade) | employeeId, workDate | 2 | id (id) |
| attendance | attendance | 3316 | 30 | id String cuid() | — | employeeId, workDate | 2 | id (id), updatedAt |
| locationPing | location_pings | 3358 | 12 | id String cuid() | — | — | 3 | id (id) |
| attendanceBreak | attendance_breaks | 3380 | 5 | id String cuid() | — | — | 2 | id (id) |
| salaryProfile | salary_profiles | 3394 | 12 | id String cuid() | — | employeeId | 0 | id (id), updatedAt |
| payrollPeriod | payroll_periods | 3412 | 10 | id String cuid() | — | month | 1 | id (id), updatedAt |
| payslip | payslips | 3430 | 15 | id String cuid() | periodId→payrollPeriod (Cascade) | periodId, employeeId | 1 | id (id), updatedAt |
| payslipLine | payslip_lines | 3457 | 8 | id String cuid() | payslipId→payslip (Cascade) | — | 1 | id (id) |
| cashAdvance | cash_advances | 3478 | 19 | id String cuid() | — | — | 2 | id (id), updatedAt |
| cashAdvanceRepayment | cash_advance_repayments | 3506 | 8 | id String cuid() | advanceId→cashAdvance (Cascade) | advanceId, payslipId | 1 | id (id) |

## Lampiran B — Enum

| Enum | Nilai |
|---|---|
| isolationTemplate_type | whatsapp, email, html_page |
| PostpaidIsolirMode | DUE_DATE // Isolir mengikuti tanggal jatuh tempo tagihan, PAYMENT_DATE // Isolir mengikuti tanggal bayar terakhir |
| InvoiceType | MONTHLY // Tagihan bulanan regular, INSTALLATION // Biaya pemasangan, ADDON // Biaya tambahan, TOPUP // Top up saldo (prepaid), RENEWAL // Perpanjangan (prepaid) |
| ConnectionType | PPPOE, HOTSPOT, STATIC_IP |
| hotspot_vouchers_status | WAITING, ACTIVE, EXPIRED, SOLD |
| invoices_status | PENDING, PAID, OVERDUE, CANCELLED |
| users_role | ADMIN, AGENT, USER |
| voucher_orders_status | PENDING, PAID, CANCELLED, EXPIRED |
| pppoe_profiles_validityUnit | MINUTES, HOURS, DAYS, MONTHS |
| hotspot_profiles_validityUnit | MINUTES, HOURS, DAYS, MONTHS |
| category_type | INCOME, EXPENSE |
| transaction_type | INCOME, EXPENSE |
| OltOnuStatus | online, offline, dying_gasp, los, auth_failed |
| OltAlertType | olt_offline, olt_high_temp, onu_offline, low_signal, high_errors, dying_gasp, unauthorized_onu |
| OltAlertSeverity | info, warning, critical |
| OltMonitoringLogType | poll, alert, command, error, reboot |
| OltMonitoringLogSeverity | info, warning, error, critical |
| AdminRole | SUPER_ADMIN, FINANCE, CUSTOMER_SERVICE, TECHNICIAN, MARKETING, VIEWER, COLLECTOR |
| SubscriptionType | POSTPAID // Pascabayar, PREPAID // Prabayar |
| ManualPaymentStatus | PENDING, APPROVED, REJECTED |
| ConfigType | DEVICE_LIST, DEVICE_DETAIL |
| cable_segments_status | ACTIVE, INACTIVE, DAMAGED |
| core_assignment_history_action | ASSIGN, RELEASE, RESERVE, TRANSFER, DAMAGE, REPAIR |
| fiber_cables_cableType | GPON, ADSS, OPGW, Figure_8, Aerial, Underground, Indoor, SM_G652, SM_G657A1, SM_G657A2, MM_OM3, MM_OM4 |
| fiber_cables_status | ACTIVE, INACTIVE, DAMAGED |
| fiber_cores_status | AVAILABLE, ASSIGNED, RESERVED, DAMAGED, DARK |
| fiber_tubes_status | ACTIVE, DAMAGED, RESERVED |
| network_joint_closures_closureType | INLINE, BRANCHING, TERMINAL |
| network_nodes_status | active, inactive, maintenance, damaged |
| network_nodes_type | OLT, OTB, ODC, ODP, JOINT_CLOSURE |
| network_odps_fbtRatioType | even, uneven |
| network_odps_upstreamType | OLT, OTB, JC, ODC, ODP_PARENT, ODP_SUB_PARENT |
| splice_points_deviceType | OTB, JOINT_CLOSURE, ODC, ODP |
| splice_points_spliceType | FUSION, MECHANICAL |
| splice_points_status | ACTIVE, REPAIRED, DAMAGED |
| PaymentAttemptStatus | CREATED, PROCESSING, PENDING, PAID, FAILED, EXPIRED, CANCELLED |

## Lampiran C — Kolom bernilai uang

| Model | Kolom:tipe |
|---|---|
| agentSale | amount:Int, paidAmount:Int |
| agentDeposit | amount:Int |
| agent | balance:Int, minBalance:Int |
| company | referralRewardAmount:Int, referralReferredAmount:Int |
| qrisPending | baseAmount:Int, uniqueAmount:Int |
| hotspotProfile | costPrice:Int, resellerFee:Int, sellingPrice:Int |
| invoice | amount:Int, baseAmount:Int, taxRate:Decimal, addonAmount:Int |
| payment | amount:Int |
| registrationRequest | installationFee:Decimal |
| pppoeProfile | price:Int |
| pppoeUser | balance:Int, discount:Int |
| voucherOrder | totalAmount:Int |
| webhookLog | amount:Int |
| transaction | amount:Int |
| regulatoryAdjustment | amount:Int |
| manualPayment | amount:Decimal |
| paymentProof | amount:Int |
| inventoryItem | purchasePrice:Int, sellingPrice:Int |
| referralReward | amount:Int |
| addonType | price:Int |
| customerAddon | priceOverride:Int |
| invoiceAddon | amount:Int |
| paymentAttempt | amount:Int, gatewayAmount:Int |
| salaryProfile | baseSalary:Int |
| payslip | grossAmount:Int, deductionAmount:Int, netAmount:Int |
| payslipLine | amount:Int |
| cashAdvance | amount:Int, installments:Int, monthlyInstallment:Int, repaidAmount:Int |
| cashAdvanceRepayment | amount:Int |
