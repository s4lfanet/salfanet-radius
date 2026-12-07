# 02 — API Inventory

> Dihasilkan dengan analisis statis atas `backend/src/app/api/**/route.ts` pada commit `c8d1f0f0`.

## Cara membaca dan batasannya

- Field request, response, status, tabel, dan integrasi diambil dengan pencocokan pola dari handler dan helper di file yang sama. Query yang dilakukan di dalam service **tidak** ikut di kolom Tabel; lihat kolom Service.
- Struktur response hanya berupa nama key tingkat atas yang tertulis literal. Skema persis (tipe, nullability) harus direkam lewat contract test sebelum endpoint dimigrasikan.
- Business logic tidak diringkas per endpoint. Logikanya ada di file route dan service yang dirujuk.
- "Auth" adalah mekanisme yang terdeteksi, bukan bukti bahwa otorisasinya benar. IDOR belum diaudit per endpoint.
- Konsumen dicocokkan dari literal `/api/...` di `frontend/src` dan `mobile/*/lib`. URL yang dirakit dinamis bisa terlewat.
- Risk dan Phase adalah heuristik (menulis tabel uang/RADIUS, perintah ke perangkat, atau masuk daftar temuan), untuk perencanaan awal.
- Route NextAuth (`/api/auth/[...nextauth]`, `/api/auth/logout-log`) ada di **frontend** dan tidak termasuk hitungan ini.

## Ringkasan

- File route: **550**
- Endpoint (method + URL): **829**
- Per method: PUT 71, DELETE 89, GET 331, POST 318, PATCH 20
- Risk: CRITICAL 6, HIGH 235, MEDIUM 279, LOW 309
- Dipakai web: 678; dipakai Flutter: 563; tanpa konsumen terdeteksi: 79
- Tanpa mekanisme auth terdeteksi: 51 (diklasifikasikan di [04](04-authentication-audit.md))
- Dengan raw SQL di handler: 28

| Domain | Endpoint | GET | Mutasi | HIGH+CRITICAL |
|---|---:|---:|---:|---:|
| addon-types | 4 | 1 | 3 | 0 |
| admin/activity-logs | 1 | 1 | 0 | 0 |
| admin/agent-deposits | 2 | 1 | 1 | 1 |
| admin/apk | 8 | 5 | 3 | 2 |
| admin/attendance | 4 | 2 | 2 | 0 |
| admin/auth | 4 | 0 | 4 | 0 |
| admin/cash-advances | 6 | 1 | 5 | 4 |
| admin/cloudflare-tunnel | 2 | 1 | 1 | 2 |
| admin/download-apk | 1 | 1 | 0 | 0 |
| admin/employees | 4 | 1 | 3 | 0 |
| admin/evoucher | 4 | 1 | 3 | 2 |
| admin/external-tasks | 3 | 2 | 1 | 0 |
| admin/invoices | 2 | 1 | 1 | 1 |
| admin/ippool | 7 | 2 | 5 | 3 |
| admin/isolate-user | 1 | 0 | 1 | 1 |
| admin/isolated-users | 1 | 1 | 0 | 0 |
| admin/laporan | 1 | 1 | 0 | 0 |
| admin/olt | 2 | 1 | 1 | 0 |
| admin/ont-removal-tasks | 4 | 2 | 2 | 0 |
| admin/payment-proofs | 2 | 1 | 1 | 1 |
| admin/payroll | 11 | 3 | 8 | 5 |
| admin/permissions | 1 | 0 | 1 | 0 |
| admin/pppoe | 7 | 3 | 4 | 2 |
| admin/profile | 3 | 1 | 2 | 0 |
| admin/push-config | 3 | 1 | 2 | 0 |
| admin/push-notifications | 2 | 1 | 1 | 0 |
| admin/push-token | 2 | 0 | 2 | 0 |
| admin/referrals | 4 | 2 | 2 | 1 |
| admin/registrations | 5 | 1 | 4 | 2 |
| admin/search | 1 | 1 | 0 | 0 |
| admin/settings | 3 | 2 | 1 | 1 |
| admin/shift-roster | 2 | 1 | 1 | 0 |
| admin/shifts | 4 | 1 | 3 | 0 |
| admin/suspend-requests | 2 | 1 | 1 | 1 |
| admin/system | 8 | 4 | 4 | 3 |
| admin/technicians | 6 | 2 | 4 | 0 |
| admin/topup-requests | 3 | 1 | 2 | 1 |
| admin/tracking | 2 | 2 | 0 | 0 |
| admin/users | 8 | 2 | 6 | 1 |
| admin/work-locations | 4 | 1 | 3 | 0 |
| agent | 24 | 8 | 16 | 8 |
| attendance | 4 | 1 | 3 | 0 |
| backup | 11 | 5 | 6 | 0 |
| billing | 1 | 0 | 1 | 0 |
| cash-advance | 2 | 1 | 1 | 0 |
| collector | 29 | 15 | 14 | 3 |
| company | 3 | 2 | 1 | 1 |
| cron | 10 | 4 | 6 | 3 |
| customer | 47 | 19 | 28 | 15 |
| customer-addons | 1 | 0 | 1 | 1 |
| customers | 1 | 1 | 0 | 0 |
| dashboard | 6 | 6 | 0 | 1 |
| email | 1 | 1 | 0 | 0 |
| evoucher | 3 | 2 | 1 | 2 |
| freeradius | 14 | 5 | 9 | 9 |
| genieacs | 51 | 19 | 32 | 32 |
| health | 2 | 2 | 0 | 0 |
| hotspot | 32 | 9 | 23 | 18 |
| invoices | 12 | 6 | 6 | 6 |
| keuangan | 15 | 5 | 10 | 3 |
| manual-payments | 5 | 2 | 3 | 3 |
| network | 125 | 43 | 82 | 26 |
| notifications | 4 | 1 | 3 | 0 |
| olt | 24 | 11 | 13 | 10 |
| pay | 2 | 2 | 0 | 0 |
| payment | 10 | 6 | 4 | 5 |
| payment-gateway | 7 | 4 | 3 | 2 |
| permissions | 3 | 3 | 0 | 0 |
| pppoe | 59 | 21 | 38 | 29 |
| public | 9 | 8 | 1 | 0 |
| push | 13 | 2 | 11 | 0 |
| pwa | 1 | 1 | 0 | 0 |
| radius | 5 | 1 | 4 | 4 |
| registrations | 1 | 0 | 1 | 0 |
| sessions | 5 | 3 | 2 | 1 |
| settings | 49 | 17 | 32 | 19 |
| sse | 1 | 1 | 0 | 0 |
| system | 2 | 1 | 1 | 2 |
| technician | 25 | 14 | 11 | 2 |
| telegram | 12 | 4 | 8 | 0 |
| tickets | 15 | 5 | 10 | 0 |
| tracking | 5 | 1 | 4 | 0 |
| upload | 4 | 0 | 4 | 0 |
| uploads | 2 | 2 | 0 | 0 |
| users | 1 | 1 | 0 | 0 |
| voucher-templates | 7 | 3 | 4 | 0 |
| whatsapp | 20 | 7 | 13 | 2 |

## Kandidat tidak terpakai atau duplikat

Jangan dihapus. Sebagian dipanggil pihak luar (webhook, FreeRADIUS, cron, tautan di notifikasi, APK versi lama). Verifikasi dengan access log produksi sebelum memutuskan.

### Tanpa konsumen terdeteksi

- `POST /api/admin/auth/logout-log`
- `GET /api/admin/external-tasks/failed`
- `POST /api/admin/external-tasks/retry`
- `GET /api/admin/external-tasks/stats`
- `POST /api/admin/isolate-user`
- `POST /api/admin/olt/test-connection`
- `GET /api/admin/pppoe/radius-sync`
- `POST /api/admin/pppoe/radius-sync`
- `POST /api/admin/pppoe/sync-all-radius`
- `GET /api/admin/settings/isolation`
- `PUT /api/admin/settings/isolation`
- `POST /api/agent/deposit/webhook`
- `POST /api/agent/record-sales`
- `POST /api/cron/acs-alert`
- `POST /api/cron/olt-poll`
- `POST /api/customer/login`
- `POST /api/customer/notifications/[id]/read`
- `GET /api/customer/ont`
- `GET /api/customer/profile`
- `PATCH /api/customer/profile`
- `GET /api/dashboard/traffic`
- `GET /api/genieacs/devices`
- `POST /api/genieacs/devices/[deviceId]/factory-reset`
- `POST /api/genieacs/devices/[deviceId]/reboot`
- `POST /api/genieacs/devices/[deviceId]/refresh`
- `GET /api/health/health`
- `POST /api/hotspot/voucher/bulk-delete`
- `POST /api/hotspot/voucher/cleanup-mikrotik`
- `POST /api/hotspot/vouchers/validate`
- `POST /api/invoices/send-reminders-bulk`
- `DELETE /api/keuangan/kewajiban/adjustments`
- `POST /api/keuangan/kewajiban/adjustments`
- `PUT /api/keuangan/kewajiban/settings`
- `POST /api/network/auto-connect`
- `GET /api/network/fiber-paths`
- `POST /api/network/fiber-paths`
- `DELETE /api/network/fiber-paths/[id]`
- `GET /api/network/fiber-paths/[id]`
- `PUT /api/network/fiber-paths/[id]`
- `DELETE /api/network/joint-closures/[id]/segments`
- `GET /api/network/joint-closures/[id]/segments`
- `POST /api/network/joint-closures/[id]/segments`
- `DELETE /api/network/joint-closures/[id]/splices`
- `GET /api/network/joint-closures/[id]/splices`
- `POST /api/network/joint-closures/[id]/splices`
- `POST /api/network/joint-closures/import`
- `GET /api/network/joint-closures/template`
- `DELETE /api/network/nodes/[id]`
- `GET /api/network/nodes/[id]`
- `PUT /api/network/nodes/[id]`
- `GET /api/network/otbs/stats`
- `GET /api/network/vps-info`
- `POST /api/notifications/generate`
- `GET /api/permissions/role/[role]`
- `DELETE /api/pppoe/customers`
- `GET /api/pppoe/customers`
- `POST /api/pppoe/customers`
- `PUT /api/pppoe/customers`
- `GET /api/pppoe/customers/bulk`
- `POST /api/pppoe/customers/bulk`
- `GET /api/pppoe/customers/export`
- `POST /api/pppoe/users/migrate-local-auth`
- `GET /api/pppoe/users/sync-check`
- `POST /api/pppoe/users/sync-check`
- `GET /api/public/stats`
- `POST /api/radius/accounting`
- `POST /api/radius/authorize`
- `GET /api/radius/coa`
- `POST /api/radius/coa`
- `POST /api/radius/post-auth`
- `GET /api/sessions/realtime`
- `GET /api/settings/company`
- `POST /api/settings/timezone`
- `PATCH /api/technician/customers/[id]/location`
- `POST /api/telegram/send-health`
- `GET /api/telegram/webhook`
- `POST /api/telegram/webhook`
- `GET /api/uploads/banners/[filename]`
- `GET /api/uploads/logos/[filename]`

### Alias / forwarder ke handler lain

- `GET /api/admin/push-notifications` → `/api/push/send`
- `POST /api/admin/push-notifications` → `/api/push/send`
- `POST /api/agent/deposit/webhook` → `/api/payment/webhook`
- `DELETE /api/network/odcs/[id]` → `/api/network/odcs`
- `PUT /api/network/odcs/[id]` → `/api/network/odcs`
- `DELETE /api/network/odps/[id]` → `/api/network/odps`
- `PUT /api/network/odps/[id]` → `/api/network/odps`
- `DELETE /api/network/olts/[id]` → `/api/network/olts`
- `PUT /api/network/olts/[id]` → `/api/network/olts`

### Pemanggilan klien yang tidak cocok dengan route mana pun

Banyak yang berupa string prefix atau URL dinamis, bukan bug. Perlu dicek manual saat modulnya dimigrasikan.

- `/api/auth/logout-log` — frontend/src/app/admin/AdminClientLayout.tsx
- `/api/hooks` — frontend/src/app/admin/collectors/page.tsx
- `/api/freeradius/*` — frontend/src/app/admin/freeradius/status/page.tsx
- `/api/genieacs/devices/*/*` — frontend/src/app/admin/genieacs/devices/[deviceId]/page.tsx
- `/api/installers` — frontend/src/app/admin/invoices/page.tsx
- `/api/kepegawaian` — frontend/src/app/admin/kepegawaian/absensi/page.tsx
- `/api/admin/payroll` — frontend/src/app/admin/kepegawaian/gaji/page.tsx
- `/api/server` — frontend/src/app/admin/layout.tsx
- `/api/pppoe` — frontend/src/app/admin/network/routers/page.tsx
- `/api/olt/*/onus/*/assign${query ` — frontend/src/app/admin/olt/[id]/page.tsx
- `/api/client` — frontend/src/app/admin/pppoe/stopped/page.tsx
- `/api/tickets/dispatch-data${search ` — frontend/src/app/admin/tickets/page.tsx
- `/api/customer/wifi${debug ` — frontend/src/app/pelanggan/wifi/page.tsx
- `/api/network/*/*` — frontend/src/components/network/UnifiedNetworkMap.tsx
- `/api/customer/suspend` — frontend/src/lib/api/customer.ts
- `/api/network/routers/*` — frontend/src/lib/api/network.ts
- `/api/cron/history*` — frontend/src/lib/api/settings.ts
- `/api/auth/csrf` — frontend/src/lib/wait-for-services.ts
- `/api/auth/csrf` — mobile/admin_app/lib/core/api/api_client.dart
- `/api/auth/callback/credentials` — mobile/admin_app/lib/core/api/api_client.dart
- `/api/auth/session` — mobile/admin_app/lib/core/api/api_client.dart
- `/api/auth/signout` — mobile/admin_app/lib/core/api/api_client.dart
- `/api/network/*/*` — mobile/admin_app/lib/features/network_map/network_map_screen.dart
- `/api/genieacs/devices/*/*` — mobile/admin_app/lib/features/resources/genieacs_resources.dart
- `/api/genieacs/*` — mobile/admin_app/lib/features/resources/genieacs_resources.dart
- `/api/genieacs/*/*` — mobile/admin_app/lib/features/resources/genieacs_resources.dart
- `/api/backup/delete` — mobile/admin_app/lib/features/resources/settings_resources.dart
- `/api/admin/topup-requests/*/${approve ` — mobile/admin_app/lib/features/topup_requests/topup_request_list_screen.dart

## Detail per endpoint

### addon-types

#### `GET /api/addon-types`
- Sumber: [route.ts](../../backend/src/app/api/addon-types/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200/500 · key addons, error
- Tabel (model Prisma): addonType
- Konsumen: web app/admin/pppoe/addons/page.tsx, components/UserDetailModal.tsx · Flutter admin, collector

#### `POST /api/addon-types`
- Sumber: [route.ts](../../backend/src/app/api/addon-types/route.ts#L32) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body name, description, price, isRecurring
- Response: status 200/201/400/500 · key error, addon
- Tabel (model Prisma): addonType
- Side effect: addonType.create
- Konsumen: web app/admin/pppoe/addons/page.tsx, components/UserDetailModal.tsx · Flutter admin, collector

#### `DELETE /api/addon-types/[id]`
- Sumber: [route.ts](../../backend/src/app/api/addon-types/%5Bid%5D/route.ts#L59) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.delete
- Request: path [id]
- Response: status 200/404/500 · key error, success, message
- Tabel (model Prisma): addonType, customerAddon
- Side effect: addonType.update, addonType.delete
- Konsumen: web app/admin/pppoe/addons/page.tsx · Flutter —

#### `PUT /api/addon-types/[id]`
- Sumber: [route.ts](../../backend/src/app/api/addon-types/%5Bid%5D/route.ts#L12) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: path [id] · body name, description, price, isRecurring, isActive
- Response: status 200/404/500 · key error, addon
- Tabel (model Prisma): addonType
- Side effect: addonType.update
- Konsumen: web app/admin/pppoe/addons/page.tsx · Flutter —

### admin/activity-logs

#### `GET /api/admin/activity-logs`
- Sumber: [route.ts](../../backend/src/app/api/admin/activity-logs/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: users.view
- Request: query module, limit, offset, search
- Response: status 200/500 · key success, activities, createdAt, error
- Tabel (model Prisma): activityLog
- Konsumen: web app/admin/logs/activity/page.tsx, lib/api/network.ts · Flutter admin

### admin/agent-deposits

#### `GET /api/admin/agent-deposits`
- Sumber: [route.ts](../../backend/src/app/api/admin/agent-deposits/route.ts#L13) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.approve
- Request: query status
- Response: status 200/500 · key success, deposits, error
- Tabel (model Prisma): agentDeposit
- Konsumen: web app/admin/hotspot/agent/deposits/page.tsx · Flutter admin

#### `PATCH /api/admin/agent-deposits`
- Sumber: [route.ts](../../backend/src/app/api/admin/agent-deposits/route.ts#L58) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.approve
- Request: body depositId, action
- Response: status 200/400/404/409/500 · key error, success, message, agent, balance, deposit, status
- Tabel (model Prisma): agentDeposit, agent, transactionCategory, transaction
- Side effect: agentDeposit.updateMany, agent.update, transactionCategory.create, transaction.create
- Service: server/services/agent-notification.service.ts, server/services/notifications/admin-notification.service.ts
- Konsumen: web app/admin/hotspot/agent/deposits/page.tsx · Flutter admin

### admin/apk

#### `GET /api/admin/apk/file`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/file/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: query role
- Response: status 200/400/403/404 · key error
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/admin/download-apk/page.tsx, app/admin/payment-gateway/page.tsx · Flutter admin

#### `GET /api/admin/apk/release`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/release/route.ts#L22) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.edit
- Response: status 200/403 · key success, releases, error
- Service: server/services/apk-release.service.ts
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

#### `POST /api/admin/apk/release`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/release/route.ts#L29) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/400/403/413 · key success, error, admin, release
- Service: server/services/apk-release.service.ts
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

#### `GET /api/admin/apk/source`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/source/route.ts#L21) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.edit
- Response: status 200/403 · key success, source, error
- Service: server/services/apk-release.service.ts
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

#### `PUT /api/admin/apk/source`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/source/route.ts#L27) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body source
- Response: status 200/400/403 · key success, error, source
- Service: server/services/apk-release.service.ts
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

#### `GET /api/admin/apk/status`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/status/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: query role
- Response: status 200/400/403 · key error, status, apkAvailable
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/admin/download-apk/page.tsx, app/admin/payment-gateway/page.tsx · Flutter admin

#### `GET /api/admin/apk/trigger`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/trigger/route.ts#L871) · Risk **HIGH** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200 · key ready, java, androidSdk, defaultUrl
- Tabel (model Prisma): company
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/download-apk/page.tsx, app/admin/payment-gateway/page.tsx · Flutter admin

#### `POST /api/admin/apk/trigger`
- Sumber: [route.ts](../../backend/src/app/api/admin/apk/trigger/route.ts#L909) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: query role, url
- Response: status 200/400/500/503 · key error, status, message, startedAt
- Tabel (model Prisma): company
- Side effect: — · Integrasi: PaymentGateway, Shell
- Konsumen: web app/admin/download-apk/page.tsx, app/admin/payment-gateway/page.tsx · Flutter admin

### admin/attendance

#### `GET /api/admin/attendance`
- Sumber: [route.ts](../../backend/src/app/api/admin/attendance/route.ts#L15) · Risk **LOW** · Phase 3
- Auth: permission · Permission: attendance.view
- Response: status 200/400/500 · key error, attendance, workDate, employeeName, employeeType, employeeFacePhoto
- Tabel (model Prisma): employee, technician, adminUser, attendance, shiftRoster
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/absensi/page.tsx · Flutter —

#### `POST /api/admin/attendance`
- Sumber: [route.ts](../../backend/src/app/api/admin/attendance/route.ts#L97) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: body workDate, status, note, employeeId
- Response: status 200/400/404/409/500 · key error, success, id
- Tabel (model Prisma): employee, shiftRoster, attendance
- Side effect: attendance.create
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/absensi/page.tsx · Flutter —

#### `PATCH /api/admin/attendance/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/attendance/%5Bid%5D/route.ts#L14) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: path [id] · body note, status
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): attendance
- Side effect: attendance.update
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/absensi/page.tsx · Flutter —

#### `GET /api/admin/attendance/report`
- Sumber: [route.ts](../../backend/src/app/api/admin/attendance/report/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission · Permission: attendance.view
- Response: status 200/400/500 · key error, month
- Tabel (model Prisma): employee, technician, adminUser, attendance, shiftRoster
- Service: server/services/kepegawaian.service.ts, server/services/payroll.service.ts
- Konsumen: web app/admin/kepegawaian/laporan/page.tsx · Flutter —

### admin/auth

#### `POST /api/admin/auth/logout-log`
- Sumber: [route.ts](../../backend/src/app/api/admin/auth/logout-log/route.ts#L15) · Risk **MEDIUM** · Phase 8
- Auth: tidak terdeteksi
- Request: body userId, username, userRole
- Response: status 200/400/429/500 · key success, error
- Service: server/services/activity-log.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/admin/auth/pre-login`
- Sumber: [route.ts](../../backend/src/app/api/admin/auth/pre-login/route.ts#L12) · Risk **MEDIUM** · Phase 8
- Auth: tidak terdeteksi
- Request: body username, password
- Response: status 200/400/401/429/500 · key success, error, requires2FA, token
- Tabel (model Prisma): adminUser, adminTwoFactorPending
- Side effect: adminTwoFactorPending.create
- Konsumen: web app/admin/login/page.tsx · Flutter admin

#### `POST /api/admin/auth/verify`
- Sumber: [route.ts](../../backend/src/app/api/admin/auth/verify/route.ts#L25) · Risk **MEDIUM** · Phase 8
- Auth: tidak terdeteksi
- Request: body username, password
- Response: status 200/400/401/403/429/500 · key success, error, requires2FA, id, username, email, name, role
- Tabel (model Prisma): adminUser
- Side effect: adminUser.update
- Service: server/services/activity-log.service.ts
- Konsumen: web server/auth/config.ts · Flutter —

#### `POST /api/admin/auth/verify-2fa`
- Sumber: [route.ts](../../backend/src/app/api/admin/auth/verify-2fa/route.ts#L27) · Risk **MEDIUM** · Phase 8
- Auth: tidak terdeteksi
- Request: body tfaToken, tfaCode
- Response: status 200/400/401/429/500 · key success, error, id, username, email, name, role
- Tabel (model Prisma): adminTwoFactorPending, adminUser
- Side effect: adminTwoFactorPending.delete, adminUser.update
- Service: server/services/activity-log.service.ts
- Konsumen: web server/auth/config.ts · Flutter —

### admin/cash-advances

#### `GET /api/admin/cash-advances`
- Sumber: [route.ts](../../backend/src/app/api/admin/cash-advances/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: payroll.view
- Request: query status
- Response: status 200/500 · key advances, error
- Tabel (model Prisma): cashAdvance
- Konsumen: web app/admin/kepegawaian/kasbon/page.tsx · Flutter —

#### `POST /api/admin/cash-advances`
- Sumber: [route.ts](../../backend/src/app/api/admin/cash-advances/route.ts#L26) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: body employeeId, amount, installments, reason
- Response: status 200/400/500 · key error, success, id
- Service: server/services/kepegawaian.service.ts, server/services/cash-advance.service.ts
- Konsumen: web app/admin/kepegawaian/kasbon/page.tsx · Flutter —

#### `POST /api/admin/cash-advances/[id]/cancel`
- Sumber: [route.ts](../../backend/src/app/api/admin/cash-advances/%5Bid%5D/cancel/route.ts#L7) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: path [id]
- Response: status 200/409/500 · key error, success
- Tabel (model Prisma): cashAdvance
- Side effect: cashAdvance.updateMany
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/kasbon/page.tsx · Flutter —

#### `POST /api/admin/cash-advances/[id]/decide`
- Sumber: [route.ts](../../backend/src/app/api/admin/cash-advances/%5Bid%5D/decide/route.ts#L7) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.approve
- Request: path [id] · body decision, note
- Response: status 200/400/409/500 · key error, success
- Tabel (model Prisma): cashAdvance
- Side effect: cashAdvance.updateMany
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/kasbon/page.tsx · Flutter —

#### `POST /api/admin/cash-advances/[id]/disburse`
- Sumber: [route.ts](../../backend/src/app/api/admin/cash-advances/%5Bid%5D/disburse/route.ts#L7) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.approve
- Request: path [id]
- Response: status 200/409/500 · key error, success
- Tabel (model Prisma): cashAdvance
- Side effect: cashAdvance.updateMany
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/kasbon/page.tsx · Flutter —

#### `POST /api/admin/cash-advances/[id]/repay`
- Sumber: [route.ts](../../backend/src/app/api/admin/cash-advances/%5Bid%5D/repay/route.ts#L8) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: path [id] · body amount, note
- Response: status 200/400/409/500 · key error, success
- Tabel (model Prisma): cashAdvance, cashAdvanceRepayment
- Side effect: cashAdvance.updateMany, cashAdvanceRepayment.create
- Service: server/services/kepegawaian.service.ts, server/services/payroll.service.ts
- Konsumen: web app/admin/kepegawaian/kasbon/page.tsx · Flutter —

### admin/cloudflare-tunnel

#### `GET /api/admin/cloudflare-tunnel`
- Sumber: [route.ts](../../backend/src/app/api/admin/cloudflare-tunnel/route.ts#L15) · Risk **HIGH** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key error
- Tabel (model Prisma): company
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/settings/cloudflare-tunnel/page.tsx · Flutter admin

#### `POST /api/admin/cloudflare-tunnel`
- Sumber: [route.ts](../../backend/src/app/api/admin/cloudflare-tunnel/route.ts#L123) · Risk **HIGH** · Phase 6 · Temuan R-08
- Auth: permission · Permission: settings.edit
- Request: body action, tunnelDomain, tunnelToken, localPort, port
- Response: status 200/400/404/500 · key error, success, baseUrl, message, version, detail
- Tabel (model Prisma): company
- Side effect: company.update · Integrasi: Shell
- Konsumen: web app/admin/settings/cloudflare-tunnel/page.tsx · Flutter admin

### admin/download-apk

#### `GET /api/admin/download-apk`
- Sumber: [route.ts](../../backend/src/app/api/admin/download-apk/route.ts#L591) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: query role
- Response: status 200/400/403 · key error, customer
- Tabel (model Prisma): company
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

### admin/employees

#### `GET /api/admin/employees`
- Sumber: [route.ts](../../backend/src/app/api/admin/employees/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: permission · Permission: attendance.view
- Response: status 200/500 · key employees, candidates, name, phone, username, error
- Tabel (model Prisma): employee, technician, adminUser
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/karyawan/page.tsx, app/admin/kepegawaian/kasbon/page.tsx (+2) · Flutter —

#### `POST /api/admin/employees`
- Sumber: [route.ts](../../backend/src/app/api/admin/employees/route.ts#L109) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: body technicianId, adminUserId, employeeType, joinDate, supervisorId, defaultShiftId, employeeCode, position
- Response: status 200/400/404/409/500 · key error, success, id
- Tabel (model Prisma): technician, adminUser, employee, workShift
- Side effect: employee.create
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/karyawan/page.tsx, app/admin/kepegawaian/kasbon/page.tsx (+2) · Flutter —

#### `PATCH /api/admin/employees/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/employees/%5Bid%5D/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: path [id] · body employeeType, employeeCode, position, notes, joinDate, supervisorId, defaultShiftId, trackingEnabled, isActive
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): employee, workShift
- Side effect: employee.update
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/karyawan/page.tsx · Flutter —

#### `DELETE /api/admin/employees/[id]/face`
- Sumber: [route.ts](../../backend/src/app/api/admin/employees/%5Bid%5D/face/route.ts#L7) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: path [id]
- Response: status 200/404/409/500 · key error, success
- Tabel (model Prisma): employee
- Side effect: employee.update
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/karyawan/page.tsx · Flutter —

### admin/evoucher

#### `GET /api/admin/evoucher/orders`
- Sumber: [route.ts](../../backend/src/app/api/admin/evoucher/orders/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.view
- Response: status 200/500 · key success, orders, error
- Tabel (model Prisma): voucherOrder
- Konsumen: web app/admin/hotspot/evoucher/page.tsx · Flutter admin

#### `POST /api/admin/evoucher/orders/[id]/cancel`
- Sumber: [route.ts](../../backend/src/app/api/admin/evoucher/orders/%5Bid%5D/cancel/route.ts#L5) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.approve
- Request: path [id]
- Response: status 200/400/404/500 · key success, error, message
- Tabel (model Prisma): voucherOrder
- Side effect: voucherOrder.update
- Konsumen: web app/admin/hotspot/evoucher/page.tsx · Flutter admin

#### `POST /api/admin/evoucher/orders/[id]/resend`
- Sumber: [route.ts](../../backend/src/app/api/admin/evoucher/orders/%5Bid%5D/resend/route.ts#L6) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: invoices.approve
- Request: path [id]
- Response: status 200/400/404/500/502 · key success, error, message, result
- Tabel (model Prisma): voucherOrder
- Side effect: — · Integrasi: WhatsApp
- Service: server/services/notifications/voucher-order-notify.service.ts
- Konsumen: web app/admin/hotspot/evoucher/page.tsx · Flutter admin

#### `POST /api/admin/evoucher/orders/bulk-delete`
- Sumber: [route.ts](../../backend/src/app/api/admin/evoucher/orders/bulk-delete/route.ts#L6) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.delete
- Request: body orderIds
- Response: status 200/400/500 · key success, error, deleted
- Tabel (model Prisma): hotspotVoucher, voucherOrder
- Side effect: hotspotVoucher.deleteMany, voucherOrder.deleteMany
- Service: server/services/activity-log.service.ts
- Konsumen: web app/admin/hotspot/evoucher/page.tsx · Flutter admin

### admin/external-tasks

#### `GET /api/admin/external-tasks/failed`
- Sumber: [route.ts](../../backend/src/app/api/admin/external-tasks/failed/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: dashboard.view
- Request: query limit
- Response: status 200/500 · key success, data, error
- Service: server/services/external-task.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/admin/external-tasks/retry`
- Sumber: [route.ts](../../backend/src/app/api/admin/external-tasks/retry/route.ts#L15) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: network.edit
- Request: body data, error
- Response: status 200/500 · key success, message, error
- Service: server/services/external-task.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/admin/external-tasks/stats`
- Sumber: [route.ts](../../backend/src/app/api/admin/external-tasks/stats/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: dashboard.view
- Response: status 200/500 · key success, data, error
- Service: server/services/external-task.service.ts
- Konsumen: web — · Flutter —

### admin/invoices

#### `GET /api/admin/invoices/import`
- Sumber: [route.ts](../../backend/src/app/api/admin/invoices/import/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.view
- Response: status 200
- Konsumen: web app/admin/invoices/import/page.tsx · Flutter admin

#### `POST /api/admin/invoices/import`
- Sumber: [route.ts](../../backend/src/app/api/admin/invoices/import/route.ts#L31) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.edit
- Request: body file (form)
- Response: status 200/400/500 · key error, success, total, imported, failed, results
- Tabel (model Prisma): company, pppoeUser, invoice
- Side effect: invoice.create
- Service: server/services/billing/invoice.service.ts
- Konsumen: web app/admin/invoices/import/page.tsx · Flutter admin

### admin/ippool

#### `DELETE /api/admin/ippool`
- Sumber: [route.ts](../../backend/src/app/api/admin/ippool/route.ts#L71) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: query poolName
- Response: status 200/400/500 · key success, error, data, deleted
- Tabel (model Prisma): radippool, radgroupreply
- Side effect: radippool.deleteMany, radgroupreply.deleteMany · Integrasi: FreeRADIUS
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web app/admin/ippool/page.tsx, app/admin/pppoe/profiles/page.tsx · Flutter admin, collector

#### `GET /api/admin/ippool`
- Sumber: [route.ts](../../backend/src/app/api/admin/ippool/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view, customers.view
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): — · raw SQL
- Konsumen: web app/admin/ippool/page.tsx, app/admin/pppoe/profiles/page.tsx · Flutter admin, collector

#### `POST /api/admin/ippool`
- Sumber: [route.ts](../../backend/src/app/api/admin/ippool/route.ts#L40) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body pool_name, network, start, end
- Response: status 200/400/500 · key success, error, data, total_ips, start_ip, end_ip
- Tabel (model Prisma): radippool
- Side effect: radippool.createMany · Integrasi: FreeRADIUS
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web app/admin/ippool/page.tsx, app/admin/pppoe/profiles/page.tsx · Flutter admin, collector

#### `DELETE /api/admin/ippool/[...path]`
- Sumber: [route.ts](../../backend/src/app/api/admin/ippool/%5B...path%5D/route.ts#L166) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [...path]
- Response: status 200/400/404/500 · key success, error, data, deleted
- Tabel (model Prisma): radgroupreply
- Side effect: radgroupreply.delete · Integrasi: FreeRADIUS
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web — · Flutter admin

#### `GET /api/admin/ippool/[...path]`
- Sumber: [route.ts](../../backend/src/app/api/admin/ippool/%5B...path%5D/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: path [...path]
- Response: status 200/400/404/500 · key success, data, groupname, pool_name, error, total_ips, allocated, recent_allocations
- Tabel (model Prisma): radippool, radgroupreply
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web — · Flutter admin

#### `POST /api/admin/ippool/[...path]`
- Sumber: [route.ts](../../backend/src/app/api/admin/ippool/%5B...path%5D/route.ts#L86) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [...path] · body groupname, pool_name
- Response: status 200/400/404/500 · key success, error, data, pool_name
- Tabel (model Prisma): radippool, radgroupreply
- Side effect: radgroupreply.update, radgroupreply.create · Integrasi: FreeRADIUS
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web — · Flutter admin

#### `PUT /api/admin/ippool/[...path]`
- Sumber: [route.ts](../../backend/src/app/api/admin/ippool/%5B...path%5D/route.ts#L125) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [...path] · body pool_name, network, start, end
- Response: status 200/400/500 · key success, error, data, added, total_ips
- Tabel (model Prisma): radippool
- Side effect: radippool.createMany · Integrasi: FreeRADIUS
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web — · Flutter admin

### admin/isolate-user

#### `POST /api/admin/isolate-user`
- Sumber: [route.ts](../../backend/src/app/api/admin/isolate-user/route.ts#L20) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: customers.isolate
- Request: body data, error
- Response: status 200/404/500 · key success, error, message
- Tabel (model Prisma): pppoeUser, radcheck · raw SQL
- Side effect: pppoeUser.update, radcheck.deleteMany · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/ppp-secret.service.ts, server/services/radius/coa-handler.service.ts, server/services/notifications/isolation-notice.service.ts
- Konsumen: web — · Flutter —

### admin/isolated-users

#### `GET /api/admin/isolated-users`
- Sumber: [route.ts](../../backend/src/app/api/admin/isolated-users/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200/500 · key success, data, stats, error
- Tabel (model Prisma): pppoeUser, radacct
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/isolated-users/page.tsx, app/admin/ont-removal-tasks/page.tsx · Flutter admin

### admin/laporan

#### `GET /api/admin/laporan`
- Sumber: [route.ts](../../backend/src/app/api/admin/laporan/route.ts#L57) · Risk **LOW** · Phase 3
- Auth: permission · Permission: reports.view
- Request: query type, dateFrom, dateTo, status, installerId
- Response: status 200/400/500 · key success, rows, type, error
- Tabel (model Prisma): invoice, payment, pppoeUser, installer
- Side effect: — · Integrasi: PaymentGateway
- Service: server/services/installer.service.ts
- Konsumen: web app/admin/laporan/page.tsx · Flutter admin

### admin/olt

#### `GET /api/admin/olt/model-profiles`
- Sumber: [route.ts](../../backend/src/app/api/admin/olt/model-profiles/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/429 · key success, error, profiles
- Konsumen: web app/admin/network/olts/page.tsx · Flutter —

#### `POST /api/admin/olt/test-connection`
- Sumber: [route.ts](../../backend/src/app/api/admin/olt/test-connection/route.ts#L9) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body ipAddress, vendor, username, password, sshEnabled, telnetEnabled
- Response: status 200/400/500 · key success, error, results, vendor, details
- Konsumen: web — · Flutter —

### admin/ont-removal-tasks

#### `GET /api/admin/ont-removal-tasks`
- Sumber: [route.ts](../../backend/src/app/api/admin/ont-removal-tasks/route.ts#L21) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query status
- Response: status 200/500 · key tasks, error
- Tabel (model Prisma): ontRemovalTask, pppoeUser, pppoeArea, technician, adminUser
- Service: server/services/ont-removal-task.service.ts
- Konsumen: web app/admin/ont-removal-tasks/page.tsx · Flutter admin

#### `POST /api/admin/ont-removal-tasks`
- Sumber: [route.ts](../../backend/src/app/api/admin/ont-removal-tasks/route.ts#L79) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body username, assignedTechnicianId, assignedCollectorId, reason
- Response: status 200/400/404/409/500 · key error, success, task
- Tabel (model Prisma): pppoeUser, technician, adminUser, ontRemovalTask
- Side effect: ontRemovalTask.create
- Service: server/services/activity-log.service.ts, server/services/ont-removal-task.service.ts
- Konsumen: web app/admin/ont-removal-tasks/page.tsx · Flutter admin

#### `PATCH /api/admin/ont-removal-tasks/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/ont-removal-tasks/%5Bid%5D/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: path [id] · body cancelReason
- Response: status 200/400/404/500 · key error, success, task
- Tabel (model Prisma): ontRemovalTask
- Side effect: ontRemovalTask.update
- Service: server/services/activity-log.service.ts, server/services/ont-removal-task.service.ts
- Konsumen: web app/admin/ont-removal-tasks/page.tsx · Flutter admin

#### `GET /api/admin/ont-removal-tasks/assignees`
- Sumber: [route.ts](../../backend/src/app/api/admin/ont-removal-tasks/assignees/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200/500 · key technicians, name, phone, error
- Tabel (model Prisma): adminUser, technician
- Konsumen: web app/admin/ont-removal-tasks/page.tsx · Flutter admin

### admin/payment-proofs

#### `GET /api/admin/payment-proofs`
- Sumber: [route.ts](../../backend/src/app/api/admin/payment-proofs/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: nextauth
- Request: query filter
- Response: status 200/403/500 · key error
- Tabel (model Prisma): paymentProof, invoice, pppoeUser, adminUser
- Konsumen: web app/admin/payment-proofs/page.tsx · Flutter admin

#### `PUT /api/admin/payment-proofs/[id]/verify`
- Sumber: [route.ts](../../backend/src/app/api/admin/payment-proofs/%5Bid%5D/verify/route.ts#L18) · Risk **HIGH** · Phase 7
- Auth: nextauth
- Request: path [id] · body action, rejectReason
- Response: status 200/400/403/404/500 · key error, success, message
- Tabel (model Prisma): paymentProof, invoice, payment
- Side effect: paymentProof.update, invoice.update, payment.deleteMany
- Service: server/services/collector-notification.service.ts, server/services/billing/invoice-income.service.ts
- Konsumen: web app/admin/payment-proofs/page.tsx · Flutter admin

### admin/payroll

#### `DELETE /api/admin/payroll/payslips/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/payslips/%5Bid%5D/route.ts#L43) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: path [id] · query lineId
- Response: status 200/400/404/409/500 · key error, success
- Tabel (model Prisma): payslipLine, payslip
- Side effect: payslipLine.deleteMany, payslip.update
- Service: server/services/kepegawaian.service.ts, server/services/payroll.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `POST /api/admin/payroll/payslips/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/payslips/%5Bid%5D/route.ts#L20) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: path [id] · body kind, label, amount
- Response: status 200/400/404/409/500 · key error, keterangan, success
- Tabel (model Prisma): payslipLine, payslip
- Side effect: payslipLine.create, payslip.update
- Service: server/services/kepegawaian.service.ts, server/services/payroll.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `GET /api/admin/payroll/periods`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/periods/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: payroll.view
- Response: status 200/500 · key periods, month, status, note, approvedBy, approvedAt, paidAt, payslipCount, totalNet, error
- Tabel (model Prisma): payrollPeriod, payslip
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `POST /api/admin/payroll/periods`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/periods/route.ts#L29) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: body month
- Response: status 200/400/409/500 · key error, success, id
- Tabel (model Prisma): payrollPeriod
- Side effect: payrollPeriod.create
- Service: server/services/kepegawaian.service.ts, server/services/payroll.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `DELETE /api/admin/payroll/periods/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/periods/%5Bid%5D/route.ts#L24) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: path [id]
- Response: status 200/404/409/500 · key error, success
- Tabel (model Prisma): payrollPeriod
- Side effect: payrollPeriod.delete
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `GET /api/admin/payroll/periods/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/periods/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: payroll.view
- Request: path [id]
- Response: status 200/404/500 · key error, period
- Tabel (model Prisma): payrollPeriod
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `POST /api/admin/payroll/periods/[id]/approve`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/periods/%5Bid%5D/approve/route.ts#L13) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.approve
- Request: path [id]
- Response: status 200/404/409/500 · key error, success
- Tabel (model Prisma): payrollPeriod, cashAdvance, cashAdvanceRepayment
- Side effect: payrollPeriod.updateMany, cashAdvance.updateMany, cashAdvanceRepayment.create
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `POST /api/admin/payroll/periods/[id]/generate`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/periods/%5Bid%5D/generate/route.ts#L11) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: path [id]
- Response: status 200/404/409/500 · key error, success, payslips
- Tabel (model Prisma): payrollPeriod, salaryProfile, employee, technician, adminUser, attendance, shiftRoster, payslip, payslipLine, cashAdvance
- Side effect: payslip.upsert, payslipLine.deleteMany, payslipLine.createMany, payslip.update
- Service: server/services/kepegawaian.service.ts, server/services/payroll.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `POST /api/admin/payroll/periods/[id]/pay`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/periods/%5Bid%5D/pay/route.ts#L7) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: payroll.approve
- Request: path [id]
- Response: status 200/404/409/500 · key error, success
- Tabel (model Prisma): payrollPeriod
- Side effect: payrollPeriod.updateMany
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `GET /api/admin/payroll/profiles`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/profiles/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: payroll.view
- Response: status 200/500 · key profiles, error
- Tabel (model Prisma): employee, technician, adminUser, salaryProfile
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

#### `PUT /api/admin/payroll/profiles/[employeeId]`
- Sumber: [route.ts](../../backend/src/app/api/admin/payroll/profiles/%5BemployeeId%5D/route.ts#L10) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: payroll.manage
- Request: path [employeeId] · body note
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): employee, salaryProfile
- Side effect: salaryProfile.upsert
- Service: server/services/kepegawaian.service.ts, server/services/payroll.service.ts
- Konsumen: web app/admin/kepegawaian/gaji/page.tsx · Flutter —

### admin/permissions

#### `POST /api/admin/permissions/sync`
- Sumber: [route.ts](../../backend/src/app/api/admin/permissions/sync/route.ts#L9) · Risk **MEDIUM** · Phase 6
- Auth: nextauth
- Response: status 200/403/500 · key success, error
- Service: server/services/permission-sync.service.ts
- Konsumen: web app/admin/management/page.tsx · Flutter —

### admin/pppoe

#### `GET /api/admin/pppoe/radius-sync`
- Sumber: [route.ts](../../backend/src/app/api/admin/pppoe/radius-sync/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query action
- Response: status 200
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/radius/radius-sync-queue.service.ts, server/services/radius/radius-reconciliation.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/admin/pppoe/radius-sync`
- Sumber: [route.ts](../../backend/src/app/api/admin/pppoe/radius-sync/route.ts#L37) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body queueId
- Response: status 200
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/radius/radius-sync-queue.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/admin/pppoe/repair-auto-stop`
- Sumber: [route.ts](../../backend/src/app/api/admin/pppoe/repair-auto-stop/route.ts#L103) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.edit
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): pppoeUser, activityLog
- Konsumen: web app/admin/pppoe/stopped/page.tsx · Flutter —

#### `POST /api/admin/pppoe/repair-auto-stop`
- Sumber: [route.ts](../../backend/src/app/api/admin/pppoe/repair-auto-stop/route.ts#L116) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body userIds
- Response: status 200/400/500 · key success, error, restored, results
- Tabel (model Prisma): pppoeUser, activityLog
- Side effect: — · Integrasi: MikroTik
- Service: server/services/activity-log.service.ts, server/services/pppoe-restore.service.ts
- Konsumen: web app/admin/pppoe/stopped/page.tsx · Flutter —

#### `POST /api/admin/pppoe/sync-all-radius`
- Sumber: [route.ts](../../backend/src/app/api/admin/pppoe/sync-all-radius/route.ts#L13) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Response: status 200
- Tabel (model Prisma): pppoeUser
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/radius/radius-sync-queue.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/admin/pppoe/users/[id]/deposit`
- Sumber: [route.ts](../../backend/src/app/api/admin/pppoe/users/%5Bid%5D/deposit/route.ts#L111) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: path [id]
- Response: status 200/500 · key user, error
- Tabel (model Prisma): transaction, pppoeUser
- Konsumen: web app/admin/pppoe/users/[id]/balance/page.tsx · Flutter admin

#### `POST /api/admin/pppoe/users/[id]/deposit`
- Sumber: [route.ts](../../backend/src/app/api/admin/pppoe/users/%5Bid%5D/deposit/route.ts#L17) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: customers.edit
- Request: path [id] · body data, error
- Response: status 200/404/500 · key error, message, data, previousBalance, amount, newBalance
- Tabel (model Prisma): pppoeUser, transactionCategory, transaction
- Side effect: transactionCategory.create, pppoeUser.update, transaction.create
- Konsumen: web app/admin/pppoe/users/[id]/balance/page.tsx · Flutter admin

### admin/profile

#### `DELETE /api/admin/profile/2fa`
- Sumber: [route.ts](../../backend/src/app/api/admin/profile/2fa/route.ts#L74) · Risk **MEDIUM** · Phase 6
- Auth: nextauth
- Request: body password, code
- Response: status 200/400/404 · key error, success, message
- Tabel (model Prisma): adminUser
- Side effect: adminUser.update
- Konsumen: web app/admin/settings/security/page.tsx · Flutter admin

#### `GET /api/admin/profile/2fa`
- Sumber: [route.ts](../../backend/src/app/api/admin/profile/2fa/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: nextauth
- Request: query action
- Response: status 200/404 · key error, enabled, secret, otpauthUrl
- Tabel (model Prisma): adminUser
- Konsumen: web app/admin/settings/security/page.tsx · Flutter admin

#### `POST /api/admin/profile/2fa`
- Sumber: [route.ts](../../backend/src/app/api/admin/profile/2fa/route.ts#L45) · Risk **MEDIUM** · Phase 6
- Auth: nextauth
- Request: body secret, code
- Response: status 200/400 · key error, success, message
- Tabel (model Prisma): adminUser
- Side effect: adminUser.update
- Konsumen: web app/admin/settings/security/page.tsx · Flutter admin

### admin/push-config

#### `DELETE /api/admin/push-config`
- Sumber: [route.ts](../../backend/src/app/api/admin/push-config/route.ts#L70) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: query kind
- Response: status 200/400/403 · key success, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/firebase-config.service.ts
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

#### `GET /api/admin/push-config`
- Sumber: [route.ts](../../backend/src/app/api/admin/push-config/route.ts#L31) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.edit
- Response: status 200/403 · key success, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/firebase-config.service.ts
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

#### `POST /api/admin/push-config`
- Sumber: [route.ts](../../backend/src/app/api/admin/push-config/route.ts#L37) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/400/403/413 · key success, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/firebase-config.service.ts
- Konsumen: web app/admin/download-apk/page.tsx · Flutter —

### admin/push-notifications

#### `GET /api/admin/push-notifications`
- Sumber: [route.ts](../../backend/src/app/api/admin/push-notifications/route.ts#L1) · Risk **LOW** · Phase 3
- Auth: permission · Permission: notifications.manage
- Request: query action, page, limit
- Response: status 200/500 · key success, stats, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/admin/push-notifications`
- Sumber: [route.ts](../../backend/src/app/api/admin/push-notifications/route.ts#L1) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: notifications.manage
- Request: body title, message, type, recipientRole, targetType, targetIds, data
- Response: status 200/400/500 · key success, error, message, broadcast, stats, sent, failed
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web — · Flutter admin

### admin/push-token

#### `DELETE /api/admin/push-token`
- Sumber: [route.ts](../../backend/src/app/api/admin/push-token/route.ts#L26) · Risk **MEDIUM** · Phase 6
- Auth: nextauth
- Request: query token
- Response: status 200/500 · key success, removed, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/admin/push-token`
- Sumber: [route.ts](../../backend/src/app/api/admin/push-token/route.ts#L9) · Risk **MEDIUM** · Phase 6
- Auth: nextauth
- Response: status 200/400/500 · key success, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter admin

### admin/referrals

#### `GET /api/admin/referrals`
- Sumber: [route.ts](../../backend/src/app/api/admin/referrals/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query page, limit, search, status
- Response: status 200/500 · key success, rewards, limit, totalPages, error
- Tabel (model Prisma): referralReward, pppoeUser
- Konsumen: web app/admin/referrals/page.tsx · Flutter admin

#### `POST /api/admin/referrals/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/referrals/%5Bid%5D/route.ts#L7) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: customers.edit
- Request: path [id] · body action
- Response: status 200/400/404/409/500 · key success, error, message
- Tabel (model Prisma): referralReward, pppoeUser, transactionCategory, transaction
- Side effect: referralReward.updateMany, pppoeUser.update, transactionCategory.create, transaction.create
- Konsumen: web app/admin/referrals/page.tsx · Flutter admin

#### `GET /api/admin/referrals/config`
- Sumber: [route.ts](../../backend/src/app/api/admin/referrals/config/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/404/500 · key success, error
- Tabel (model Prisma): company
- Konsumen: web app/admin/settings/referral/page.tsx · Flutter admin

#### `PUT /api/admin/referrals/config`
- Sumber: [route.ts](../../backend/src/app/api/admin/referrals/config/route.ts#L43) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: settings.edit
- Request: body enabled, rewardAmount, rewardType, rewardBoth, referredAmount
- Response: status 200/400/404/500 · key success, error, config, rewardAmount, rewardType, rewardBoth, referredAmount
- Tabel (model Prisma): company
- Side effect: company.update
- Konsumen: web app/admin/settings/referral/page.tsx · Flutter admin

### admin/registrations

#### `GET /api/admin/registrations`
- Sumber: [route.ts](../../backend/src/app/api/admin/registrations/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: registrations.view
- Request: query status, search
- Response: status 200/500 · key registrations, error
- Tabel (model Prisma): registrationRequest
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/pppoe/registrations/page.tsx · Flutter admin

#### `DELETE /api/admin/registrations/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/registrations/%5Bid%5D/route.ts#L5) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: registrations.reject
- Request: path [id]
- Response: status 200/404/500 · key error, success, message
- Tabel (model Prisma): registrationRequest, invoice, radcheck, radusergroup, radreply, pppoeUser
- Side effect: invoice.delete, radcheck.deleteMany, radusergroup.deleteMany, radreply.deleteMany, pppoeUser.delete, registrationRequest.delete · Integrasi: FreeRADIUS
- Konsumen: web app/admin/pppoe/registrations/page.tsx · Flutter admin

#### `POST /api/admin/registrations/[id]/approve`
- Sumber: [route.ts](../../backend/src/app/api/admin/registrations/%5Bid%5D/approve/route.ts#L21) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: registrations.approve
- Request: path [id] · body installationFee, subscriptionType, billingDay, areaId, routerId, connectionType, ipAddress, macAddress, username, password, prorate
- Response: status 200/400/404/500 · key error, success, message, pppoeUser, username, password, status, subscriptionType
- Tabel (model Prisma): registrationRequest, pppoeUser, company, referralReward, radcheck, radusergroup, invoice
- Side effect: pppoeUser.create, referralReward.create, radcheck.update, radcheck.create, radusergroup.update, radusergroup.create, pppoeUser.update, invoice.create, registrationRequest.update · Integrasi: FreeRADIUS, WhatsApp
- Service: server/services/referral.service.ts, server/services/billing/postpaid-isolir.service.ts, server/services/billing/invoice.service.ts, server/services/billing/first-period-quote.ts, server/services/notifications/first-activation.service.ts
- Konsumen: web app/admin/pppoe/registrations/page.tsx · Flutter admin

#### `POST /api/admin/registrations/[id]/mark-installed`
- Sumber: [route.ts](../../backend/src/app/api/admin/registrations/%5Bid%5D/mark-installed/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: registrations.approve
- Request: path [id]
- Response: status 200/400/404/500 · key error
- Tabel (model Prisma): registrationRequest
- Side effect: registrationRequest.update
- Konsumen: web app/admin/pppoe/registrations/page.tsx · Flutter admin

#### `POST /api/admin/registrations/[id]/reject`
- Sumber: [route.ts](../../backend/src/app/api/admin/registrations/%5Bid%5D/reject/route.ts#L6) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: registrations.reject
- Request: path [id] · body reason
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): registrationRequest
- Side effect: registrationRequest.update · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp-templates.service.ts
- Konsumen: web app/admin/pppoe/registrations/page.tsx · Flutter admin

### admin/search

#### `GET /api/admin/search`
- Sumber: [route.ts](../../backend/src/app/api/admin/search/route.ts#L18) · Risk **LOW** · Phase 3
- Auth: permission, nextauth
- Request: query q
- Response: status 200/500 · key success, query, customers, invoices, tickets, error
- Tabel (model Prisma): pppoeUser, invoice, ticket
- Konsumen: web components/ao/GlobalSearch.tsx · Flutter —

### admin/settings

#### `GET /api/admin/settings/isolation`
- Sumber: [route.ts](../../backend/src/app/api/admin/settings/isolation/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/404/500 · key success, error, settings
- Tabel (model Prisma): company
- Side effect: — · Integrasi: WhatsApp
- Service: server/services/isolation.service.ts
- Konsumen: web — · Flutter —

#### `PUT /api/admin/settings/isolation`
- Sumber: [route.ts](../../backend/src/app/api/admin/settings/isolation/route.ts#L65) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body isolationEnabled, isolationIpPool, isolationServerIp, isolationRateLimit, isolationRedirectUrl, isolationAllowDns, isolationAllowPayment, isolationNotifyWhatsapp, isolationNotifyEmail, isolationWhatsappTemplateId, isolationEmailTemplateId, isolationHtmlTemplateId
- Response: status 200/400/500 · key success, error, message, ipRangeInfo
- Tabel (model Prisma): company · raw SQL
- Side effect: company.updateMany · Integrasi: MikroTik, WhatsApp
- Service: server/services/isolation.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/admin/settings/isolation/mikrotik-script`
- Sumber: [route.ts](../../backend/src/app/api/admin/settings/isolation/mikrotik-script/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: query billingIp, isolationIp
- Response: status 200/400/500 · key success, error
- Side effect: — · Integrasi: MikroTik
- Service: server/services/isolation.service.ts
- Konsumen: web — · Flutter admin

### admin/shift-roster

#### `GET /api/admin/shift-roster`
- Sumber: [route.ts](../../backend/src/app/api/admin/shift-roster/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission · Permission: attendance.view
- Response: status 200/400/500 · key error, roster, employeeId, shiftId, workDate
- Tabel (model Prisma): shiftRoster
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/shift/RosterTab.tsx · Flutter —

#### `POST /api/admin/shift-roster`
- Sumber: [route.ts](../../backend/src/app/api/admin/shift-roster/route.ts#L42) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: body from, to, employeeIds, weekdays, shiftId
- Response: status 200/400/500 · key error, success, cleared, set
- Tabel (model Prisma): employee, shiftRoster, workShift
- Side effect: shiftRoster.deleteMany, shiftRoster.upsert
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/shift/RosterTab.tsx · Flutter —

### admin/shifts

#### `GET /api/admin/shifts`
- Sumber: [route.ts](../../backend/src/app/api/admin/shifts/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: attendance.view
- Response: status 200/500 · key error
- Tabel (model Prisma): workShift
- Konsumen: web app/admin/kepegawaian/karyawan/page.tsx, app/admin/kepegawaian/shift/RosterTab.tsx (+1) · Flutter —

#### `POST /api/admin/shifts`
- Sumber: [route.ts](../../backend/src/app/api/admin/shifts/route.ts#L45) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Response: status 200/400/500 · key error, success, id
- Tabel (model Prisma): workLocation, workShift
- Side effect: workShift.create
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/karyawan/page.tsx, app/admin/kepegawaian/shift/RosterTab.tsx (+1) · Flutter —

#### `DELETE /api/admin/shifts/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/shifts/%5Bid%5D/route.ts#L71) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: path [id]
- Response: status 200/404/409/500 · key error, success
- Tabel (model Prisma): workShift
- Side effect: workShift.delete
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/shift/ShiftTab.tsx · Flutter —

#### `PATCH /api/admin/shifts/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/shifts/%5Bid%5D/route.ts#L6) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: path [id] · body isActive
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): workShift, workLocation
- Side effect: workShift.update
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/shift/ShiftTab.tsx · Flutter —

### admin/suspend-requests

#### `GET /api/admin/suspend-requests`
- Sumber: [route.ts](../../backend/src/app/api/admin/suspend-requests/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query status, limit
- Response: status 200 · key rows
- Tabel (model Prisma): suspendRequest
- Konsumen: web app/admin/suspend-requests/page.tsx · Flutter admin

#### `PUT /api/admin/suspend-requests/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/suspend-requests/%5Bid%5D/route.ts#L11) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: customers.isolate
- Request: path [id] · body action, adminNotes
- Response: status 200/400/404/409 · key error, success, data
- Tabel (model Prisma): suspendRequest
- Side effect: suspendRequest.update · Integrasi: MikroTik
- Service: server/services/notifications/event-notices.service.ts
- Konsumen: web app/admin/suspend-requests/page.tsx · Flutter admin

### admin/system

#### `GET /api/admin/system/changelog`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/changelog/route.ts#L101) · Risk **HIGH** · Phase 3
- Auth: permission · Permission: settings.view
- Request: query action
- Response: status 200/500 · key success, status, hasUpdate, remoteCommit, commits, error, detail
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/system/page.tsx, components/admin/UpdateAvailableDialog.tsx · Flutter admin

#### `POST /api/admin/system/changelog`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/changelog/route.ts#L174) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body action
- Response: status 200/400/409/500 · key error, success, status, message, step, detail
- Side effect: — · Integrasi: FreeRADIUS, WhatsApp, Shell
- Konsumen: web app/admin/system/page.tsx, components/admin/UpdateAvailableDialog.tsx · Flutter admin

#### `GET /api/admin/system/freeradius-backup`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/freeradius-backup/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200 · key log, backups
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/freeradius-backup.service.ts
- Konsumen: web app/admin/freeradius/backup/page.tsx · Flutter admin

#### `POST /api/admin/system/freeradius-backup`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/freeradius-backup/route.ts#L18) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/403 · key error, started, success, file, log
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/freeradius-backup.service.ts
- Konsumen: web app/admin/freeradius/backup/page.tsx · Flutter admin

#### `GET /api/admin/system/freeradius-backup/download`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/freeradius-backup/download/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: query file
- Response: status 200/400/403/404 · key error
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/freeradius-backup.service.ts
- Konsumen: web app/admin/freeradius/backup/page.tsx · Flutter admin

#### `POST /api/admin/system/freeradius-backup/restore`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/freeradius-backup/restore/route.ts#L13) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body file, keepLocal
- Response: status 200/400/403 · key success, error
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/freeradius-backup.service.ts
- Konsumen: web app/admin/freeradius/backup/page.tsx · Flutter admin

#### `POST /api/admin/system/freeradius-backup/upload`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/freeradius-backup/upload/route.ts#L10) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/400/403 · key error, success, savedAs
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/freeradius-backup.service.ts
- Konsumen: web app/admin/freeradius/backup/page.tsx · Flutter admin

#### `GET /api/admin/system/info`
- Sumber: [route.ts](../../backend/src/app/api/admin/system/info/route.ts#L17) · Risk **HIGH** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/403 · key error
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/system/page.tsx (+1) · Flutter admin

### admin/technicians

#### `GET /api/admin/technicians`
- Sumber: [route.ts](../../backend/src/app/api/admin/technicians/route.ts#L18) · Risk **LOW** · Phase 3
- Auth: permission · Permission: users.view
- Response: status 200/500 · key technicians, error
- Tabel (model Prisma): technician
- Service: server/services/technician-area.service.ts, server/services/technician-account.service.ts
- Konsumen: web app/admin/technicians/page.tsx · Flutter admin, collector

#### `POST /api/admin/technicians`
- Sumber: [route.ts](../../backend/src/app/api/admin/technicians/route.ts#L38) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.create
- Request: body name, phoneNumber, email, username, password
- Response: status 200/400/409/500 · key error, success, technician
- Tabel (model Prisma): technician
- Side effect: technician.create
- Service: server/services/activity-log.service.ts, server/services/technician-account.service.ts
- Konsumen: web app/admin/technicians/page.tsx · Flutter admin, collector

#### `DELETE /api/admin/technicians/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/technicians/%5Bid%5D/route.ts#L75) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.delete
- Request: path [id]
- Response: status 200/404/500 · key error, success
- Tabel (model Prisma): technician
- Side effect: technician.delete
- Service: server/services/activity-log.service.ts
- Konsumen: web app/admin/technicians/page.tsx · Flutter admin

#### `PATCH /api/admin/technicians/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/technicians/%5Bid%5D/route.ts#L11) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.edit
- Request: path [id] · body name, email, isActive, username, password
- Response: status 200/400/404/409/500 · key error, success, technician
- Tabel (model Prisma): technician
- Side effect: technician.update
- Service: server/services/activity-log.service.ts, server/services/technician-account.service.ts
- Konsumen: web app/admin/technicians/page.tsx · Flutter admin

#### `GET /api/admin/technicians/[id]/areas`
- Sumber: [route.ts](../../backend/src/app/api/admin/technicians/%5Bid%5D/areas/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: users.view
- Request: path [id]
- Response: status 200 · key areas
- Service: server/services/technician-area.service.ts
- Konsumen: web app/admin/technicians/page.tsx · Flutter —

#### `PUT /api/admin/technicians/[id]/areas`
- Sumber: [route.ts](../../backend/src/app/api/admin/technicians/%5Bid%5D/areas/route.ts#L17) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.edit
- Request: path [id] · body areaIds
- Response: status 200/400/404/500 · key error, success, areas
- Tabel (model Prisma): technician
- Service: server/services/activity-log.service.ts, server/services/technician-area.service.ts
- Konsumen: web app/admin/technicians/page.tsx · Flutter —

### admin/topup-requests

#### `GET /api/admin/topup-requests`
- Sumber: [route.ts](../../backend/src/app/api/admin/topup-requests/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.approve
- Response: status 200/403/500 · key error, success, requests
- Tabel (model Prisma): transactionCategory, transaction
- Konsumen: web app/admin/topup-requests/page.tsx · Flutter admin

#### `POST /api/admin/topup-requests/[id]/approve`
- Sumber: [route.ts](../../backend/src/app/api/admin/topup-requests/%5Bid%5D/approve/route.ts#L6) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.approve
- Request: path [id]
- Response: status 200/400/404/409/500 · key error, success, message, transaction, amount, status
- Tabel (model Prisma): transaction, pppoeUser · raw SQL
- Side effect: pppoeUser.update, transaction.create
- Service: server/services/notifications/event-notices.service.ts
- Konsumen: web app/admin/topup-requests/page.tsx · Flutter —

#### `POST /api/admin/topup-requests/[id]/reject`
- Sumber: [route.ts](../../backend/src/app/api/admin/topup-requests/%5Bid%5D/reject/route.ts#L6) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: invoices.approve
- Request: path [id]
- Response: status 200/404/409/500 · key error, success, message, transaction, amount, status
- Tabel (model Prisma): transaction · raw SQL
- Service: server/services/notifications/event-notices.service.ts
- Konsumen: web app/admin/topup-requests/page.tsx · Flutter —

### admin/tracking

#### `GET /api/admin/tracking/live`
- Sumber: [route.ts](../../backend/src/app/api/admin/tracking/live/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: tracking.view
- Response: status 200/500 · key people, error
- Tabel (model Prisma): attendance, employee, technician, adminUser, attendanceBreak, locationPing
- Service: server/services/tracking.service.ts
- Konsumen: web app/admin/kepegawaian/pelacakan/page.tsx · Flutter —

#### `GET /api/admin/tracking/trail`
- Sumber: [route.ts](../../backend/src/app/api/admin/tracking/trail/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: tracking.view
- Response: status 200/400/500 · key error, points, breaks, lng, accuracy, battery, flag, recordedAt
- Tabel (model Prisma): attendance, locationPing, attendanceBreak
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/pelacakan/page.tsx · Flutter —

### admin/users

#### `GET /api/admin/users`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission · Permission: users.view
- Response: status 200/500 · key success, users, error
- Tabel (model Prisma): adminUser
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+1) · Flutter admin

#### `POST /api/admin/users`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/route.ts#L66) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.create
- Request: body username, email, password, name, role, phone, isActive, permissions, areaId, collectorRouterIds
- Response: status 200/400/403/500 · key success, error, user, permissions
- Tabel (model Prisma): adminUser, permission, userPermission
- Side effect: adminUser.create, userPermission.createMany
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+1) · Flutter admin

#### `DELETE /api/admin/users/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/%5Bid%5D/route.ts#L165) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.delete
- Request: path [id]
- Response: status 200/403/404/409/500 · key success, error, message
- Tabel (model Prisma): adminUser, invoice
- Side effect: adminUser.delete
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+1) · Flutter admin

#### `PUT /api/admin/users/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/%5Bid%5D/route.ts#L12) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.edit
- Request: path [id] · body email, password, name, role, phone, isActive, permissions, areaId, collectorRouterIds
- Response: status 200/400/403/404/500 · key success, error, user, permissions
- Tabel (model Prisma): adminUser, userPermission, permission
- Side effect: adminUser.update, userPermission.deleteMany, userPermission.createMany
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+1) · Flutter admin

#### `DELETE /api/admin/users/[id]/permissions`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/%5Bid%5D/permissions/route.ts#L91) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.edit
- Request: path [id]
- Response: status 200/500 · key success, message, error
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/management/page.tsx (+2) · Flutter admin

#### `GET /api/admin/users/[id]/permissions`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/%5Bid%5D/permissions/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission, nextauth · Permission: users.view
- Request: path [id]
- Response: status 200/400 · key success, error, permissions, warning
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/management/page.tsx (+2) · Flutter admin

#### `PUT /api/admin/users/[id]/permissions`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/%5Bid%5D/permissions/route.ts#L54) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: users.edit
- Request: path [id] · body permissions
- Response: status 200/400/500 · key success, error, message
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/management/page.tsx (+2) · Flutter admin

#### `POST /api/admin/users/[id]/renewal`
- Sumber: [route.ts](../../backend/src/app/api/admin/users/%5Bid%5D/renewal/route.ts#L26) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: customers.edit
- Request: path [id]
- Response: status 200/400/404/500 · key success, error, details, stack
- Tabel (model Prisma): pppoeUser, company, invoice, whatsapp_templates, emailTemplate
- Side effect: invoice.create · Integrasi: WhatsApp, Email
- Service: server/services/billing/invoice.service.ts, server/services/notifications/push-templates.service.ts, server/services/notifications/whatsapp.service.ts, server/services/notifications/email.service.ts
- Konsumen: web lib/api/settings.ts · Flutter —

### admin/work-locations

#### `GET /api/admin/work-locations`
- Sumber: [route.ts](../../backend/src/app/api/admin/work-locations/route.ts#L15) · Risk **LOW** · Phase 3
- Auth: permission · Permission: attendance.view
- Response: status 200/500 · key locations, name, latitude, longitude, radiusMeters, isActive, shiftCount, error
- Tabel (model Prisma): workLocation
- Konsumen: web app/admin/kepegawaian/shift/LocationTab.tsx, app/admin/kepegawaian/shift/ShiftTab.tsx · Flutter —

#### `POST /api/admin/work-locations`
- Sumber: [route.ts](../../backend/src/app/api/admin/work-locations/route.ts#L41) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: body name, latitude, longitude, radiusMeters
- Response: status 200/400/500 · key error, success, id
- Tabel (model Prisma): workLocation
- Side effect: workLocation.create
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/shift/LocationTab.tsx, app/admin/kepegawaian/shift/ShiftTab.tsx · Flutter —

#### `DELETE /api/admin/work-locations/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/work-locations/%5Bid%5D/route.ts#L55) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: path [id]
- Response: status 200/404/409/500 · key error, success
- Tabel (model Prisma): workLocation
- Side effect: workLocation.delete
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/shift/LocationTab.tsx · Flutter —

#### `PATCH /api/admin/work-locations/[id]`
- Sumber: [route.ts](../../backend/src/app/api/admin/work-locations/%5Bid%5D/route.ts#L6) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: attendance.manage
- Request: path [id] · body name, latitude, longitude, radiusMeters, isActive
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): workLocation
- Side effect: workLocation.update
- Service: server/services/kepegawaian.service.ts
- Konsumen: web app/admin/kepegawaian/shift/LocationTab.tsx · Flutter —

### agent

#### `GET /api/agent/dashboard`
- Sumber: [route.ts](../../backend/src/app/api/agent/dashboard/route.ts#L10) · Risk **HIGH** · Phase 7
- Auth: agent-jwt
- Request: query page, limit, status, search, profileId
- Response: status 200/404/500 · key error, agent, name, phone, email, balance, minBalance, lastLogin, voucherStock
- Tabel (model Prisma): agent, hotspotVoucher, hotspotProfile, agentDeposit, paymentGateway
- Side effect: agent.update · Integrasi: PaymentGateway
- Service: server/services/payment/qris-own.service.ts
- Konsumen: web app/agen/AgentLayoutClient.tsx, app/agen/dashboard/page.tsx (+2) · Flutter agent

#### `GET /api/agent/deposit/check`
- Sumber: [route.ts](../../backend/src/app/api/agent/deposit/check/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: agent-jwt
- Request: query token, orderId
- Response: status 200/400/403/404/500 · key error, success, deposit, amount, status, paidAt, agentName, newBalance
- Tabel (model Prisma): agentDeposit
- Konsumen: web app/payment/success/page.tsx · Flutter —

#### `POST /api/agent/deposit/create`
- Sumber: [route.ts](../../backend/src/app/api/agent/deposit/create/route.ts#L13) · Risk **HIGH** · Phase 7
- Auth: agent-jwt
- Response: status 200/400/403/404/500 · key error, success, deposit, token, amount, paymentUrl, expiredAt
- Tabel (model Prisma): agent, paymentGateway, agentDeposit, company
- Side effect: agentDeposit.create, agentDeposit.update · Integrasi: PaymentGateway
- Service: server/services/payment/midtrans.service.ts, server/services/payment/qris-own.service.ts, server/services/payment/xendit.service.ts, server/services/payment/duitku.service.ts, server/services/payment/tripay.service.ts
- Konsumen: web app/agen/dashboard/page.tsx · Flutter agent

#### `POST /api/agent/deposit/manual-request`
- Sumber: [route.ts](../../backend/src/app/api/agent/deposit/manual-request/route.ts#L12) · Risk **HIGH** · Phase 7
- Auth: agent-jwt
- Request: body amount, note, targetBankName, targetBankAccountNumber, targetBankAccountName, senderAccountName, senderAccountNumber, receiptImage
- Response: status 200/400/403/404/500 · key error, success, message, deposit
- Tabel (model Prisma): agent, agentDeposit
- Side effect: agentDeposit.create
- Service: server/services/agent-notification.service.ts, server/services/notifications/admin-notification.service.ts
- Konsumen: web app/agen/dashboard/page.tsx · Flutter agent

#### `GET /api/agent/deposit/payment-methods`
- Sumber: [route.ts](../../backend/src/app/api/agent/deposit/payment-methods/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query gateway, amount
- Response: status 200/400/429/500 · key success, error, methods
- Tabel (model Prisma): paymentGateway, company
- Side effect: — · Integrasi: PaymentGateway
- Service: server/services/payment/duitku.service.ts, server/services/payment/tripay.service.ts
- Konsumen: web app/agen/dashboard/page.tsx · Flutter agent

#### `POST /api/agent/deposit/webhook`
- Sumber: [route.ts](../../backend/src/app/api/agent/deposit/webhook/route.ts#L1) · Risk **CRITICAL** · Phase 7 · Temuan R-02
- Auth: webhook-signature
- Request: body event, data, paid_at
- Response: status 200/400/401/500 · key error, success, gateway, orderId, details
- Tabel (model Prisma): paymentGateway, webhookLog
- Side effect: webhookLog.update, webhookLog.create · Integrasi: PaymentGateway
- Service: server/services/payment/order-settlement.service.ts, server/services/monitoring.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/agent/generate-voucher`
- Sumber: [route.ts](../../backend/src/app/api/agent/generate-voucher/route.ts#L25) · Risk **HIGH** · Phase 7
- Auth: agent-jwt
- Response: status 200/400/403/404/500 · key error, required, current, deficit
- Tabel (model Prisma): agent, hotspotProfile, hotspotVoucher, agentSale
- Side effect: agent.updateMany, hotspotVoucher.create, agentSale.create · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts, server/services/mikrotik/hotspot-voucher.service.ts, server/services/activity-log.service.ts, server/services/agent-notification.service.ts, server/services/notifications/admin-notification.service.ts
- Konsumen: web app/agen/dashboard/page.tsx · Flutter agent

#### `POST /api/agent/login`
- Sumber: [route.ts](../../backend/src/app/api/agent/login/route.ts#L14) · Risk **HIGH** · Phase 8 · Temuan R-06
- Auth: tidak terdeteksi
- Request: body data, error
- Response: status 200/403/404/429/500 · key error, success, token, agent, name, phone, email, requireOTP, expiresIn
- Tabel (model Prisma): agent, whatsapp_reminder_settings, customerSession
- Side effect: agent.update, customerSession.create, customerSession.deleteMany · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp-templates.service.ts
- Konsumen: web app/agen/page.tsx · Flutter agent

#### `POST /api/agent/logout`
- Sumber: [route.ts](../../backend/src/app/api/agent/logout/route.ts#L7) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Response: status 200/401/500 · key error, success, message
- Konsumen: web — · Flutter agent

#### `DELETE /api/agent/notifications`
- Sumber: [route.ts](../../backend/src/app/api/agent/notifications/route.ts#L99) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: query id
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): agentNotification
- Side effect: agentNotification.delete
- Konsumen: web components/agent/NotificationDropdown.tsx, lib/api/agent.ts · Flutter agent

#### `GET /api/agent/notifications`
- Sumber: [route.ts](../../backend/src/app/api/agent/notifications/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: agent-jwt
- Request: query limit
- Response: status 200/500 · key success, notifications, error
- Tabel (model Prisma): agentNotification
- Konsumen: web components/agent/NotificationDropdown.tsx, lib/api/agent.ts · Flutter agent

#### `PUT /api/agent/notifications`
- Sumber: [route.ts](../../backend/src/app/api/agent/notifications/route.ts#L53) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: body notificationIds, markAll
- Response: status 200/500 · key success, error
- Tabel (model Prisma): agentNotification
- Side effect: agentNotification.updateMany
- Konsumen: web components/agent/NotificationDropdown.tsx, lib/api/agent.ts · Flutter agent

#### `DELETE /api/agent/push-token`
- Sumber: [route.ts](../../backend/src/app/api/agent/push-token/route.ts#L28) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: query token
- Response: status 200/500 · key success, removed, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter agent

#### `POST /api/agent/push-token`
- Sumber: [route.ts](../../backend/src/app/api/agent/push-token/route.ts#L11) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Response: status 200/400/500 · key success, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter agent

#### `POST /api/agent/record-sales`
- Sumber: [route.ts](../../backend/src/app/api/agent/record-sales/route.ts#L10) · Risk **HIGH** · Phase 7
- Auth: cron-secret
- Response: status 200/401/500 · key error, success, recorded, errors, message
- Tabel (model Prisma): hotspotVoucher, agentSale, agent
- Side effect: agentSale.create
- Konsumen: web — · Flutter —

#### `GET /api/agent/sessions`
- Sumber: [route.ts](../../backend/src/app/api/agent/sessions/route.ts#L51) · Risk **LOW** · Phase 3
- Auth: agent-jwt
- Response: status 200/500 · key sessions, error
- Tabel (model Prisma): hotspotVoucher, radacct
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/live-hotspot-traffic.ts
- Konsumen: web app/agen/sessions/page.tsx · Flutter agent

#### `GET /api/agent/tickets`
- Sumber: [route.ts](../../backend/src/app/api/agent/tickets/route.ts#L15) · Risk **LOW** · Phase 3
- Auth: agent-jwt
- Request: query status
- Response: status 200/404/500 · key error, success, tickets
- Tabel (model Prisma): agent, ticket
- Konsumen: web app/agen/tickets/page.tsx · Flutter agent

#### `POST /api/agent/tickets`
- Sumber: [route.ts](../../backend/src/app/api/agent/tickets/route.ts#L54) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: body subject, description, categoryId, priority, latitude, longitude, locationTag, attachments
- Response: status 200/400/404/500 · key error, success, ticket
- Tabel (model Prisma): agent, ticket
- Side effect: ticket.create · Integrasi: FCM/WebPush
- Service: server/services/notifications/admin-notification.service.ts, server/services/push-notification.service.ts
- Konsumen: web app/agen/tickets/page.tsx · Flutter agent

#### `GET /api/agent/tickets/[id]`
- Sumber: [route.ts](../../backend/src/app/api/agent/tickets/%5Bid%5D/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: agent-jwt
- Request: path [id]
- Response: status 200/404/500 · key error, success, ticket
- Tabel (model Prisma): ticket
- Konsumen: web app/agen/tickets/page.tsx · Flutter agent

#### `POST /api/agent/tickets/[id]`
- Sumber: [route.ts](../../backend/src/app/api/agent/tickets/%5Bid%5D/route.ts#L35) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: path [id] · body message, attachments
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): ticket, agent, ticketMessage
- Side effect: ticketMessage.create, ticket.update · Integrasi: FCM/WebPush
- Service: server/services/notifications/admin-notification.service.ts, server/services/push-notification.service.ts
- Konsumen: web app/agen/tickets/page.tsx · Flutter agent

#### `POST /api/agent/tickets/upload`
- Sumber: [route.ts](../../backend/src/app/api/agent/tickets/upload/route.ts#L33) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: body file (form)
- Response: status 200/400/429/500 · key success, error, PNG, url, filename
- Konsumen: web — · Flutter agent

#### `POST /api/agent/verify-otp`
- Sumber: [route.ts](../../backend/src/app/api/agent/verify-otp/route.ts#L13) · Risk **HIGH** · Phase 8
- Auth: customer-session
- Request: body data, error
- Response: status 200/400/403/429/500 · key error, success, token, agent, name, phone, email
- Tabel (model Prisma): customerSession, agent
- Side effect: customerSession.update, agent.update
- Konsumen: web app/agen/page.tsx · Flutter agent

#### `GET /api/agent/voucher-templates`
- Sumber: [route.ts](../../backend/src/app/api/agent/voucher-templates/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: agent-jwt
- Response: status 200/500 · key success, templates, error
- Tabel (model Prisma): voucherTemplate
- Konsumen: web — · Flutter agent

#### `POST /api/agent/vouchers/print-html`
- Sumber: [route.ts](../../backend/src/app/api/agent/vouchers/print-html/route.ts#L14) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: body codes, paper, templateId
- Response: status 200/400/404/500 · key error, success, html, name
- Tabel (model Prisma): voucherTemplate, hotspotVoucher, company
- Konsumen: web — · Flutter agent

### attendance

#### `GET /api/attendance/me`
- Sumber: [route.ts](../../backend/src/app/api/attendance/me/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: technician-jwt, collector-jwt, employee-jwt
- Response: status 200/500 · key success, employee, type, trackingEnabled, error
- Tabel (model Prisma): attendance, workShift, attendanceBreak
- Service: server/services/attendance.service.ts, server/services/kepegawaian.service.ts
- Konsumen: web components/attendance/AttendancePanel.tsx · Flutter collector, technician

#### `POST /api/attendance/me/check-in`
- Sumber: [route.ts](../../backend/src/app/api/attendance/me/check-in/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt, collector-jwt, employee-jwt
- Response: status 200/500 · key success, attendance, workDate, error
- Service: server/services/attendance.service.ts, server/services/kepegawaian.service.ts
- Konsumen: web components/attendance/AttendancePanel.tsx · Flutter collector, technician

#### `POST /api/attendance/me/check-out`
- Sumber: [route.ts](../../backend/src/app/api/attendance/me/check-out/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt, collector-jwt, employee-jwt
- Response: status 200/500 · key success, attendance, workDate, error
- Service: server/services/attendance.service.ts, server/services/kepegawaian.service.ts
- Konsumen: web components/attendance/AttendancePanel.tsx · Flutter collector, technician

#### `POST /api/attendance/me/face`
- Sumber: [route.ts](../../backend/src/app/api/attendance/me/face/route.ts#L7) · Risk **MEDIUM** · Phase 6
- Auth: employee-jwt
- Response: status 200/500 · key success, face, error
- Service: server/services/attendance.service.ts
- Konsumen: web components/attendance/AttendancePanel.tsx · Flutter collector, technician

### backup

#### `GET /api/backup`
- Sumber: [route.ts](../../backend/src/app/api/backup/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, backups, error
- Service: server/services/backup.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/backup`
- Sumber: [route.ts](../../backend/src/app/api/backup/route.ts#L39) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key success, backup, filesize, error
- Service: server/services/backup.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/backup/create`
- Sumber: [route.ts](../../backend/src/app/api/backup/create/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key success, error
- Service: server/services/backup.service.ts
- Konsumen: web app/admin/settings/database/page.tsx · Flutter admin

#### `DELETE /api/backup/delete/[id]`
- Sumber: [route.ts](../../backend/src/app/api/backup/delete/%5Bid%5D/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [id]
- Response: status 200/500 · key success, message, error
- Service: server/services/backup.service.ts
- Konsumen: web app/admin/settings/database/page.tsx · Flutter —

#### `GET /api/backup/download/[id]`
- Sumber: [route.ts](../../backend/src/app/api/backup/download/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: path [id]
- Response: status 200/404/500 · key error, success
- Tabel (model Prisma): backupHistory
- Konsumen: web app/admin/settings/database/page.tsx · Flutter admin

#### `GET /api/backup/health`
- Sumber: [route.ts](../../backend/src/app/api/backup/health/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/403/500 · key error, success
- Service: server/services/backup.service.ts
- Konsumen: web app/admin/settings/database/page.tsx · Flutter admin

#### `GET /api/backup/history`
- Sumber: [route.ts](../../backend/src/app/api/backup/history/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/403/500 · key error, success, history
- Service: server/services/backup.service.ts
- Konsumen: web app/admin/settings/database/page.tsx · Flutter —

#### `POST /api/backup/restore`
- Sumber: [route.ts](../../backend/src/app/api/backup/restore/route.ts#L14) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body file (form)
- Response: status 200/400/500 · key error, success, message
- Service: server/services/backup.service.ts
- Konsumen: web app/admin/settings/database/page.tsx · Flutter admin

#### `GET /api/backup/telegram/settings`
- Sumber: [route.ts](../../backend/src/app/api/backup/telegram/settings/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, settings, botToken, chatId, backupTopicId, healthTopicId, schedule, scheduleTime, keepLastN, error
- Tabel (model Prisma): telegramBackupSettings
- Side effect: — · Integrasi: Telegram
- Konsumen: web — · Flutter admin

#### `PUT /api/backup/telegram/settings`
- Sumber: [route.ts](../../backend/src/app/api/backup/telegram/settings/route.ts#L40) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body enabled, botToken, chatId, backupTopicId, healthTopicId, schedule, scheduleTime, keepLastN
- Response: status 200/400/500 · key error, success, settings
- Tabel (model Prisma): telegramBackupSettings
- Side effect: telegramBackupSettings.deleteMany, telegramBackupSettings.create · Integrasi: Telegram
- Konsumen: web — · Flutter admin

#### `POST /api/backup/telegram/test`
- Sumber: [route.ts](../../backend/src/app/api/backup/telegram/test/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key success, error
- Side effect: — · Integrasi: Telegram
- Konsumen: web — · Flutter admin

### billing

#### `POST /api/billing/first-invoice-preview`
- Sumber: [route.ts](../../backend/src/app/api/billing/first-invoice-preview/route.ts#L11) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: customers.create, registrations.approve
- Request: body subscriptionType, profileId, activationDate, prorate, billingDay, discount, installationFee
- Response: status 200/404/500 · key error
- Tabel (model Prisma): pppoeProfile
- Service: server/services/billing/first-period-quote.ts
- Konsumen: web components/billing/FirstInvoicePanel.tsx · Flutter —

### cash-advance

#### `GET /api/cash-advance/me`
- Sumber: [route.ts](../../backend/src/app/api/cash-advance/me/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: employee-jwt
- Response: status 200/500 · key success, advances, error
- Tabel (model Prisma): cashAdvance
- Service: server/services/attendance.service.ts
- Konsumen: web — · Flutter technician

#### `POST /api/cash-advance/me`
- Sumber: [route.ts](../../backend/src/app/api/cash-advance/me/route.ts#L27) · Risk **MEDIUM** · Phase 7
- Auth: employee-jwt
- Request: body amount, installments, reason
- Response: status 200/500 · key success, id, error
- Service: server/services/attendance.service.ts, server/services/cash-advance.service.ts
- Konsumen: web — · Flutter technician

### collector

#### `POST /api/collector/auth/login`
- Sumber: [route.ts](../../backend/src/app/api/collector/auth/login/route.ts#L9) · Risk **MEDIUM** · Phase 8
- Auth: collector-jwt
- Request: body username, password
- Response: status 200/400/401/403/429/500 · key error, success, message, user, username, name, phone, email
- Tabel (model Prisma): adminUser
- Side effect: adminUser.update
- Konsumen: web app/kolektor/login/page.tsx · Flutter collector

#### `POST /api/collector/auth/logout`
- Sumber: [route.ts](../../backend/src/app/api/collector/auth/logout/route.ts#L3) · Risk **MEDIUM** · Phase 8
- Auth: collector-jwt
- Response: status 200 · key success, message
- Konsumen: web app/kolektor/CollectorPortalLayout.tsx · Flutter collector

#### `GET /api/collector/auth/session`
- Sumber: [route.ts](../../backend/src/app/api/collector/auth/session/route.ts#L7) · Risk **LOW** · Phase 8
- Auth: collector-jwt
- Response: status 200/401/404 · key error
- Tabel (model Prisma): adminUser, pppoeArea
- Konsumen: web app/kolektor/(portal)/customers/page.tsx, app/kolektor/CollectorPortalLayout.tsx (+1) · Flutter collector

#### `DELETE /api/collector/confirm-settlement`
- Sumber: [route.ts](../../backend/src/app/api/collector/confirm-settlement/route.ts#L44) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: query collectorId, date
- Response: status 200/400/500 · key error, success
- Tabel (model Prisma): collectorSettlementConfirmation
- Side effect: collectorSettlementConfirmation.deleteMany
- Service: server/services/settlement.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/collector/confirm-settlement`
- Sumber: [route.ts](../../backend/src/app/api/collector/confirm-settlement/route.ts#L7) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: body collectorId, date
- Response: status 200/400/500 · key error, success, id
- Tabel (model Prisma): collectorSettlementConfirmation
- Side effect: collectorSettlementConfirmation.upsert
- Service: server/services/settlement.service.ts
- Konsumen: web — · Flutter admin

#### `GET /api/collector/dashboard`
- Sumber: [route.ts](../../backend/src/app/api/collector/dashboard/route.ts#L16) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Request: query period, areaId, routerId
- Response: status 200/401/500 · key error
- Tabel (model Prisma): invoice, pppoeUser
- Konsumen: web app/kolektor/(portal)/dashboard/page.tsx · Flutter collector

#### `GET /api/collector/history`
- Sumber: [route.ts](../../backend/src/app/api/collector/history/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: nextauth, collector-jwt
- Request: query months
- Response: status 200/403/500 · key error
- Tabel (model Prisma): invoice, adminUser
- Konsumen: web — · Flutter collector

#### `GET /api/collector/isolir`
- Sumber: [route.ts](../../backend/src/app/api/collector/isolir/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Request: query areaId, routerId
- Response: status 200/401/500 · key error, users
- Tabel (model Prisma): pppoeUser, invoice
- Konsumen: web app/kolektor/(portal)/isolir/page.tsx · Flutter collector

#### `GET /api/collector/list`
- Sumber: [route.ts](../../backend/src/app/api/collector/list/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: users.view
- Response: status 200/500 · key collectors, error
- Tabel (model Prisma): adminUser, pppoeArea, router
- Konsumen: web app/admin/collectors/page.tsx · Flutter —

#### `POST /api/collector/mark-paid`
- Sumber: [route.ts](../../backend/src/app/api/collector/mark-paid/route.ts#L16) · Risk **HIGH** · Phase 7
- Auth: collector-jwt
- Request: body invoiceId, paymentMethod, collectorProof
- Response: status 200/400/401/403/404/500 · key error, success, message
- Tabel (model Prisma): invoice, paymentProof, payment, pppoeUser, emailSettings, emailTemplate, company, radcheck, radreply · raw SQL
- Side effect: invoice.updateMany, paymentProof.create, payment.create, pppoeUser.update, radcheck.deleteMany, radreply.deleteMany · Integrasi: MikroTik, FreeRADIUS, WhatsApp, Email
- Service: server/services/ont-removal-task.service.ts, server/services/radius/coa-handler.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/billing/invoice-income.service.ts, server/services/billing/first-period.ts, server/services/notifications/dispatcher.service.ts, server/services/notifications/whatsapp-templates.service.ts, server/services/notifications/push-templates.service.ts, server/services/mikrotik/arp-hotspot.service.ts
- Konsumen: web app/kolektor/(portal)/billing/page.tsx, app/kolektor/(portal)/isolir/page.tsx · Flutter collector

#### `GET /api/collector/my-collections`
- Sumber: [route.ts](../../backend/src/app/api/collector/my-collections/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Request: query months
- Response: status 200/401/500 · key error
- Tabel (model Prisma): invoice, pppoeUser
- Konsumen: web app/kolektor/(portal)/my-collections/page.tsx · Flutter collector

#### `GET /api/collector/my-settlements`
- Sumber: [route.ts](../../backend/src/app/api/collector/my-settlements/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Request: query date
- Response: status 200/401/500 · key error, date, total_amount, cash_amount, transfer_amount, discount_amount
- Tabel (model Prisma): invoice, collectorSettlementConfirmation, adminUser, paymentProof, pppoeUser
- Konsumen: web app/kolektor/(portal)/settlements/page.tsx · Flutter collector

#### `GET /api/collector/my-settlements/range`
- Sumber: [route.ts](../../backend/src/app/api/collector/my-settlements/range/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Request: query date_from, date_to
- Response: status 200/400/401/500 · key error, rows
- Tabel (model Prisma): invoice, collectorSettlementConfirmation, adminUser
- Konsumen: web app/kolektor/(portal)/settlements/page.tsx · Flutter collector

#### `GET /api/collector/notifications`
- Sumber: [route.ts](../../backend/src/app/api/collector/notifications/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Response: status 200/401 · key error, success, unread, type, title, message, link, timestamp, read
- Tabel (model Prisma): collectorNotification
- Konsumen: web components/collector/CollectorNotificationBell.tsx · Flutter collector

#### `POST /api/collector/notifications`
- Sumber: [route.ts](../../backend/src/app/api/collector/notifications/route.ts#L48) · Risk **MEDIUM** · Phase 6
- Auth: collector-jwt
- Request: body ids, all
- Response: status 200/400/401 · key error, success, updated
- Tabel (model Prisma): collectorNotification
- Side effect: collectorNotification.updateMany
- Konsumen: web components/collector/CollectorNotificationBell.tsx · Flutter collector

#### `GET /api/collector/ont-removals`
- Sumber: [route.ts](../../backend/src/app/api/collector/ont-removals/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Response: status 200/401/500 · key error, tasks, pending, thisMonth, lastMonth
- Tabel (model Prisma): ontRemovalTask, pppoeUser, pppoeArea
- Service: server/services/ont-removal-task.service.ts
- Konsumen: web app/kolektor/(portal)/ont/page.tsx · Flutter collector

#### `POST /api/collector/ont-removals`
- Sumber: [route.ts](../../backend/src/app/api/collector/ont-removals/route.ts#L100) · Risk **MEDIUM** · Phase 6
- Auth: collector-jwt
- Response: status 200/401/403 · key error
- Konsumen: web app/kolektor/(portal)/ont/page.tsx · Flutter collector

#### `PATCH /api/collector/ont-removals/[id]`
- Sumber: [route.ts](../../backend/src/app/api/collector/ont-removals/%5Bid%5D/route.ts#L13) · Risk **MEDIUM** · Phase 6
- Auth: collector-jwt
- Request: path [id]
- Response: status 200/400/401/403/404/409/500 · key error, success, task
- Tabel (model Prisma): ontRemovalTask
- Side effect: ontRemovalTask.updateMany
- Service: server/services/ont-removal-task.service.ts, server/services/notifications/event-notices.service.ts
- Konsumen: web app/kolektor/(portal)/ont/page.tsx · Flutter collector

#### `POST /api/collector/promise`
- Sumber: [route.ts](../../backend/src/app/api/collector/promise/route.ts#L18) · Risk **HIGH** · Phase 6
- Auth: collector-jwt
- Request: body userId, promiseDate, notes, invoiceId, latitude, longitude
- Response: status 200/201/400/401/403/404/409/500 · key error, success, message, promise
- Tabel (model Prisma): pppoeUser, paymentPromise, invoice, radcheck, radreply · raw SQL
- Side effect: paymentPromise.create, pppoeUser.update, radcheck.deleteMany, radreply.deleteMany · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/ppp-secret.service.ts, server/services/radius/coa-handler.service.ts, server/services/notifications/event-notices.service.ts
- Konsumen: web app/kolektor/(portal)/billing/page.tsx · Flutter collector

#### `GET /api/collector/proofs`
- Sumber: [route.ts](../../backend/src/app/api/collector/proofs/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Request: query filter
- Response: status 200/401/500 · key error, proofs
- Tabel (model Prisma): pppoeUser, paymentProof, invoice
- Konsumen: web app/kolektor/(portal)/proofs/page.tsx · Flutter collector

#### `DELETE /api/collector/push-token`
- Sumber: [route.ts](../../backend/src/app/api/collector/push-token/route.ts#L28) · Risk **MEDIUM** · Phase 6
- Auth: collector-jwt
- Request: query token
- Response: status 200/401/500 · key success, error, removed
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter collector

#### `POST /api/collector/push-token`
- Sumber: [route.ts](../../backend/src/app/api/collector/push-token/route.ts#L11) · Risk **MEDIUM** · Phase 6
- Auth: collector-jwt
- Response: status 200/400/401/500 · key success, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter collector

#### `POST /api/collector/send-invoice`
- Sumber: [route.ts](../../backend/src/app/api/collector/send-invoice/route.ts#L14) · Risk **MEDIUM** · Phase 7
- Auth: collector-jwt
- Request: body invoiceId
- Response: status 200/400/401/403/404/500 · key error, success, message
- Tabel (model Prisma): invoice, company, whatsapp_providers
- Side effect: — · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp.service.ts
- Konsumen: web app/kolektor/(portal)/billing/page.tsx · Flutter collector

#### `GET /api/collector/setoran`
- Sumber: [route.ts](../../backend/src/app/api/collector/setoran/route.ts#L21) · Risk **LOW** · Phase 3
- Auth: permission · Permission: keuangan.view
- Request: query from, to, date
- Response: status 200/400/500 · key error
- Tabel (model Prisma): invoice, adminUser, collectorSettlementConfirmation
- Konsumen: web app/admin/collector-settlements/page.tsx · Flutter admin

#### `GET /api/collector/setoran/collectors`
- Sumber: [route.ts](../../backend/src/app/api/collector/setoran/collectors/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.edit, keuangan.edit
- Response: status 200 · key collectors
- Tabel (model Prisma): adminUser
- Konsumen: web app/admin/invoices/page.tsx · Flutter —

#### `POST /api/collector/setoran/confirm`
- Sumber: [route.ts](../../backend/src/app/api/collector/setoran/confirm/route.ts#L8) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: body invoiceIds, confirm
- Response: status 200/400/500 · key error, success, updated
- Service: server/services/settlement.service.ts
- Konsumen: web app/admin/collector-settlements/page.tsx · Flutter —

#### `GET /api/collector/setoran/unassigned`
- Sumber: [route.ts](../../backend/src/app/api/collector/setoran/unassigned/route.ts#L15) · Risk **LOW** · Phase 3
- Auth: permission · Permission: keuangan.view
- Request: query date, from, to
- Response: status 200/400/500 · key error, count, total_amount, invoices
- Tabel (model Prisma): invoice
- Konsumen: web app/admin/collector-settlements/page.tsx · Flutter —

#### `POST /api/collector/setoran/unassigned`
- Sumber: [route.ts](../../backend/src/app/api/collector/setoran/unassigned/route.ts#L61) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: body invoiceId, collectorId
- Response: status 200/400/409/500 · key error, success
- Tabel (model Prisma): adminUser, invoice
- Side effect: invoice.updateMany
- Service: server/services/collector-notification.service.ts
- Konsumen: web app/admin/collector-settlements/page.tsx · Flutter —

#### `GET /api/collector/users`
- Sumber: [route.ts](../../backend/src/app/api/collector/users/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: collector-jwt
- Request: query filter, areaId, routerId
- Response: status 200/401/500 · key error, users
- Tabel (model Prisma): pppoeUser, invoice, company
- Side effect: — · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp-templates.service.ts
- Konsumen: web app/kolektor/(portal)/billing/page.tsx, app/kolektor/(portal)/customers/page.tsx · Flutter collector

### company

#### `GET /api/company`
- Sumber: [route.ts](../../backend/src/app/api/company/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key qrisDeviceKeySet, error
- Tabel (model Prisma): company
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/admin/download-apk/page.tsx, app/admin/payment/bank-accounts/page.tsx (+3) · Flutter admin

#### `POST /api/company`
- Sumber: [route.ts](../../backend/src/app/api/company/route.ts#L51) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key error
- Tabel (model Prisma): company
- Side effect: company.update, company.create · Integrasi: PaymentGateway
- Konsumen: web app/admin/download-apk/page.tsx, app/admin/payment/bank-accounts/page.tsx (+3) · Flutter admin

#### `GET /api/company/info`
- Sumber: [route.ts](../../backend/src/app/api/company/info/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/404/429/500 · key success, error, data
- Tabel (model Prisma): company
- Konsumen: web app/admin/AdminClientLayout.tsx, app/agen/dashboard/page.tsx (+9) · Flutter agent

### cron

#### `GET /api/cron`
- Sumber: [route.ts](../../backend/src/app/api/cron/route.ts#L50) · Risk **LOW** · Phase 5
- Auth: nextauth
- Response: status 200 · key success, history
- Tabel (model Prisma): cronHistory
- Konsumen: web app/admin/settings/cron/page.tsx, app/docs/isolation/page.tsx · Flutter admin

#### `POST /api/cron`
- Sumber: [route.ts](../../backend/src/app/api/cron/route.ts#L66) · Risk **HIGH** · Phase 5
- Auth: nextauth, cron-secret, webhook-signature
- Request: body type
- Response: status 200/400/409/500 · key success, error, message, result
- Tabel (model Prisma): cronHistory, activityLog, collectorNotification, customerAppNotice, webhookLog · raw SQL
- Side effect: cronHistory.updateMany, cronHistory.create, cronHistory.update, activityLog.deleteMany, collectorNotification.deleteMany, customerAppNotice.deleteMany, webhookLog.deleteMany · Integrasi: MikroTik, FreeRADIUS, OLT, GenieACS, Telegram, FCM/WebPush, Shell
- Service: server/cron/jobs.ts, server/services/cron-lock.service.ts, server/cron/auto-isolir.ts, server/cron/invoice-jobs.ts, server/cron/additional-jobs.ts, server/services/mikrotik/hotspot-voucher.service.ts, server/services/radius/hotspot-sync.service.ts, lib/olt/poller.ts, lib/genieacs/acs-alert.ts, server/cron/telegram-backup.ts, server/services/tracking.service.ts, server/services/notifications/dispatcher.service.ts, server/services/radius/radius-sync-queue.service.ts, server/services/external-task-processor.service.ts, server/cron/financial-reconciliation.ts, server/services/radius/radius-reconciliation.service.ts, server/services/radius/profile-sync-repair.service.ts
- Konsumen: web app/admin/settings/cron/page.tsx, app/docs/isolation/page.tsx · Flutter admin

#### `POST /api/cron/acs-alert`
- Sumber: [route.ts](../../backend/src/app/api/cron/acs-alert/route.ts#L5) · Risk **HIGH** · Phase 5
- Auth: cron-secret
- Response: status 200/401/500 · key error, details
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/acs-alert.ts
- Konsumen: web — · Flutter —

#### `POST /api/cron/olt-poll`
- Sumber: [route.ts](../../backend/src/app/api/cron/olt-poll/route.ts#L5) · Risk **HIGH** · Phase 5
- Auth: cron-secret
- Response: status 200/401/500 · key error, success, message, details
- Side effect: — · Integrasi: OLT
- Service: lib/olt/poller.ts
- Konsumen: web — · Flutter —

#### `DELETE /api/cron/schedules`
- Sumber: [route.ts](../../backend/src/app/api/cron/schedules/route.ts#L66) · Risk **MEDIUM** · Phase 5
- Auth: permission · Permission: settings.cron
- Request: query jobType
- Response: status 200/400 · key error, success, message
- Tabel (model Prisma): cronScheduleConfig
- Side effect: cronScheduleConfig.delete
- Konsumen: web app/admin/settings/cron/page.tsx · Flutter admin

#### `GET /api/cron/schedules`
- Sumber: [route.ts](../../backend/src/app/api/cron/schedules/route.ts#L7) · Risk **LOW** · Phase 5
- Auth: permission · Permission: settings.cron
- Response: status 200 · key success, schedules
- Service: server/cron/jobs.ts
- Konsumen: web app/admin/settings/cron/page.tsx · Flutter admin

#### `PUT /api/cron/schedules`
- Sumber: [route.ts](../../backend/src/app/api/cron/schedules/route.ts#L19) · Risk **MEDIUM** · Phase 5
- Auth: permission · Permission: settings.cron
- Request: body jobType, schedule, enabled
- Response: status 200/400 · key error, success, message
- Tabel (model Prisma): cronScheduleConfig
- Side effect: cronScheduleConfig.upsert
- Service: server/cron/jobs.ts
- Konsumen: web app/admin/settings/cron/page.tsx · Flutter admin

#### `GET /api/cron/status`
- Sumber: [route.ts](../../backend/src/app/api/cron/status/route.ts#L5) · Risk **LOW** · Phase 5
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, jobs, error
- Service: server/cron/jobs.ts
- Konsumen: web app/admin/settings/cron/page.tsx, lib/api/settings.ts · Flutter —

#### `GET /api/cron/telegram`
- Sumber: [route.ts](../../backend/src/app/api/cron/telegram/route.ts#L13) · Risk **LOW** · Phase 5
- Auth: permission · Permission: settings.cron
- Response: status 200
- Tabel (model Prisma): telegramBackupSettings
- Side effect: — · Integrasi: Telegram
- Konsumen: web app/admin/settings/telegram/page.tsx · Flutter —

#### `POST /api/cron/telegram`
- Sumber: [route.ts](../../backend/src/app/api/cron/telegram/route.ts#L34) · Risk **MEDIUM** · Phase 5
- Auth: permission · Permission: settings.cron
- Request: body action
- Response: status 200 · key success, message
- Tabel (model Prisma): telegramBackupSettings
- Side effect: telegramBackupSettings.updateMany · Integrasi: Telegram
- Service: server/services/notifications/telegram.service.ts
- Konsumen: web app/admin/settings/telegram/page.tsx · Flutter —

### customer

#### `GET /api/customer/app-notices`
- Sumber: [route.ts](../../backend/src/app/api/customer/app-notices/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401 · key success, error, notices
- Tabel (model Prisma): customerSession, customerAppNotice
- Konsumen: web — · Flutter customer

#### `POST /api/customer/auth/bypass-login`
- Sumber: [route.ts](../../backend/src/app/api/customer/auth/bypass-login/route.ts#L11) · Risk **HIGH** · Phase 8 · Temuan R-06
- Auth: tidak terdeteksi
- Request: body phone
- Response: status 200/400/403/404/429/500 · key success, error, token
- Tabel (model Prisma): whatsapp_reminder_settings, pppoeUser, customerSession, activityLog
- Side effect: customerSession.create, activityLog.create · Integrasi: WhatsApp
- Konsumen: web app/pelanggan/login/page.tsx · Flutter —

#### `POST /api/customer/auth/login`
- Sumber: [route.ts](../../backend/src/app/api/customer/auth/login/route.ts#L15) · Risk **HIGH** · Phase 8 · Temuan R-06
- Auth: tidak terdeteksi
- Request: body data, error
- Response: status 200/404/429/500 · key success, message, error, otpEnabled, requireOTP, user
- Tabel (model Prisma): whatsapp_reminder_settings, pppoeUser, customerSession
- Side effect: customerSession.create · Integrasi: WhatsApp
- Konsumen: web app/pelanggan/login/page.tsx · Flutter customer

#### `POST /api/customer/auth/logout`
- Sumber: [route.ts](../../backend/src/app/api/customer/auth/logout/route.ts#L10) · Risk **MEDIUM** · Phase 8
- Auth: tidak terdeteksi
- Response: status 200/429 · key success, error, message
- Tabel (model Prisma): customerSession
- Side effect: customerSession.deleteMany
- Konsumen: web app/pelanggan/CustomerClientLayout.tsx · Flutter —

#### `POST /api/customer/auth/send-otp`
- Sumber: [route.ts](../../backend/src/app/api/customer/auth/send-otp/route.ts#L14) · Risk **MEDIUM** · Phase 8
- Auth: tidak terdeteksi
- Request: body data, error
- Response: status 200/403/404/429/500 · key success, error, message, expiresIn
- Tabel (model Prisma): whatsapp_reminder_settings, pppoeUser, customerSession
- Side effect: customerSession.create, customerSession.deleteMany · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp-templates.service.ts
- Konsumen: web app/pelanggan/login/page.tsx · Flutter customer

#### `POST /api/customer/auth/verify-otp`
- Sumber: [route.ts](../../backend/src/app/api/customer/auth/verify-otp/route.ts#L12) · Risk **MEDIUM** · Phase 8
- Auth: customer-session
- Request: body data, error
- Response: status 200/400/429/500 · key success, error, message, token, user
- Tabel (model Prisma): customerSession, pppoeUser
- Side effect: customerSession.update
- Konsumen: web app/pelanggan/login/page.tsx · Flutter customer

#### `POST /api/customer/auto-renewal`
- Sumber: [route.ts](../../backend/src/app/api/customer/auto-renewal/route.ts#L4) · Risk **MEDIUM** · Phase 7
- Auth: customer-session
- Request: body enabled
- Response: status 200/400/401/500 · key success, error, message, autoRenewal
- Tabel (model Prisma): customerSession, pppoeUser
- Side effect: pppoeUser.update
- Konsumen: web — · Flutter customer

#### `GET /api/customer/dashboard`
- Sumber: [route.ts](../../backend/src/app/api/customer/dashboard/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/404/500 · key success, message, data, error
- Tabel (model Prisma): customerSession, pppoeUser, radacct, invoice
- Side effect: — · Integrasi: MikroTik, FreeRADIUS, Redis
- Service: server/services/mikrotik/active-sessions.service.ts
- Konsumen: web — · Flutter customer

#### `POST /api/customer/invoice/regenerate-payment`
- Sumber: [route.ts](../../backend/src/app/api/customer/invoice/regenerate-payment/route.ts#L40) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: body invoiceId, gateway
- Response: status 200/400/401/404/500 · key error, success, paymentUrl, message
- Tabel (model Prisma): invoice, paymentGateway, company, customerSession, pppoeUser
- Side effect: invoice.update · Integrasi: PaymentGateway
- Service: server/services/payment/midtrans.service.ts, server/services/payment/xendit.service.ts, server/services/payment/duitku.service.ts, server/services/payment/tripay.service.ts
- Konsumen: web app/pelanggan/history/page.tsx, app/pelanggan/invoices/page.tsx (+2) · Flutter —

#### `GET /api/customer/invoices`
- Sumber: [route.ts](../../backend/src/app/api/customer/invoices/route.ts#L4) · Risk **LOW** · Phase 3
- Auth: customer-session
- Request: query page, limit, status
- Response: status 200/401/500 · key success, error
- Tabel (model Prisma): customerSession, invoice
- Konsumen: web app/pelanggan/invoices/page.tsx, app/pelanggan/page.tsx (+1) · Flutter customer

#### `POST /api/customer/invoices/[id]/manual-payment`
- Sumber: [route.ts](../../backend/src/app/api/customer/invoices/%5Bid%5D/manual-payment/route.ts#L27) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: path [id] · body bankName (form), accountName (form), notes (form), file (form)
- Response: status 200/400/401/404/409/500 · key success, error, PNG, message, data, status
- Tabel (model Prisma): invoice, manualPayment, customerSession, pppoeUser
- Side effect: manualPayment.create
- Konsumen: web app/pelanggan/invoices/page.tsx, app/pelanggan/page.tsx (+1) · Flutter customer

#### `GET /api/customer/invoices/payment`
- Sumber: [route.ts](../../backend/src/app/api/customer/invoices/payment/route.ts#L43) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: query invoiceId
- Response: status 200/400/401/404/500 · key success, error, paymentToken, invoice, invoiceNumber, amount, dueDate
- Tabel (model Prisma): invoice, company, customerSession, pppoeUser
- Side effect: invoice.update · Integrasi: PaymentGateway
- Konsumen: web — · Flutter customer

#### `POST /api/customer/login`
- Sumber: [route.ts](../../backend/src/app/api/customer/login/route.ts#L11) · Risk **CRITICAL** · Phase 8 · Temuan R-01
- Auth: tidak terdeteksi
- Request: body identifier
- Response: status 200/400/403/404/429/500 · key success, message
- Tabel (model Prisma): pppoeUser, customerSession
- Side effect: customerSession.deleteMany, customerSession.create
- Konsumen: web — · Flutter —

#### `GET /api/customer/me`
- Sumber: [route.ts](../../backend/src/app/api/customer/me/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/404/500 · key success, error, user
- Tabel (model Prisma): customerSession, pppoeUser
- Konsumen: web app/pelanggan/page.tsx, app/pelanggan/profile/page.tsx (+5) · Flutter customer

#### `GET /api/customer/notifications`
- Sumber: [route.ts](../../backend/src/app/api/customer/notifications/route.ts#L62) · Risk **LOW** · Phase 3
- Auth: customer-session
- Request: query since
- Response: status 200/401 · key success, error, events, unreadCount
- Tabel (model Prisma): invoice, manualPayment, ticketMessage, ticket, customerAppNotice, customerNotificationRead, customerSession, pppoeUser
- Konsumen: web app/pelanggan/CustomerClientLayout.tsx, lib/api/customer.ts · Flutter customer

#### `PATCH /api/customer/notifications`
- Sumber: [route.ts](../../backend/src/app/api/customer/notifications/route.ts#L29) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: body eventKeys
- Response: status 200/400/401/500 · key success, error, marked
- Tabel (model Prisma): customerNotificationRead, customerSession, pppoeUser
- Side effect: customerNotificationRead.upsert
- Konsumen: web app/pelanggan/CustomerClientLayout.tsx, lib/api/customer.ts · Flutter customer

#### `POST /api/customer/notifications/[id]/read`
- Sumber: [route.ts](../../backend/src/app/api/customer/notifications/%5Bid%5D/read/route.ts#L24) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: path [id]
- Response: status 200/401 · key success, error
- Tabel (model Prisma): customerSession, pppoeUser
- Konsumen: web — · Flutter —

#### `GET /api/customer/ont`
- Sumber: [route.ts](../../backend/src/app/api/customer/ont/route.ts#L212) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/404 · key success, error, device, message, timeout
- Tabel (model Prisma): customerSession, pppoeUser
- Side effect: — · Integrasi: GenieACS
- Konsumen: web — · Flutter —

#### `POST /api/customer/ont/reboot`
- Sumber: [route.ts](../../backend/src/app/api/customer/ont/reboot/route.ts#L30) · Risk **HIGH** · Phase 6
- Auth: customer-session
- Response: status 200/401/404/500/502/503 · key success, error, message
- Tabel (model Prisma): customerSession, pppoeUser
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/pelanggan/wifi/page.tsx · Flutter customer

#### `GET /api/customer/packages`
- Sumber: [route.ts](../../backend/src/app/api/customer/packages/route.ts#L38) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/500 · key success, error, packages
- Tabel (model Prisma): customerSession, pppoeUser
- Konsumen: web app/pelanggan/renewal/page.tsx · Flutter —

#### `GET /api/customer/payment-history`
- Sumber: [route.ts](../../backend/src/app/api/customer/payment-history/route.ts#L31) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/500 · key success, error
- Tabel (model Prisma): invoice, customerSession, pppoeUser
- Konsumen: web app/pelanggan/history/page.tsx · Flutter —

#### `GET /api/customer/payment-methods`
- Sumber: [route.ts](../../backend/src/app/api/customer/payment-methods/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query gateway, amount
- Response: status 200/400/500 · key error, success, methods
- Tabel (model Prisma): paymentGateway, company
- Side effect: — · Integrasi: PaymentGateway
- Service: server/services/payment/duitku.service.ts, server/services/payment/tripay.service.ts
- Konsumen: web app/pelanggan/topup-direct/page.tsx · Flutter customer

#### `GET /api/customer/payments`
- Sumber: [route.ts](../../backend/src/app/api/customer/payments/route.ts#L36) · Risk **LOW** · Phase 3
- Auth: customer-session
- Request: query page, limit
- Response: status 200/401/500 · key success, message, data, pagination, limit, totalPages, error
- Tabel (model Prisma): invoice, customerSession, pppoeUser
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/pelanggan/history/page.tsx · Flutter —

#### `POST /api/customer/payments`
- Sumber: [route.ts](../../backend/src/app/api/customer/payments/route.ts#L215) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: body invoiceId, amount, method, accountNumber, accountName, notes
- Response: status 200/400/401/404/500 · key success, message, amount, error
- Tabel (model Prisma): invoice, manualPayment, customerSession, pppoeUser
- Side effect: manualPayment.create
- Konsumen: web app/pelanggan/history/page.tsx · Flutter —

#### `POST /api/customer/payments/[id]/proof`
- Sumber: [route.ts](../../backend/src/app/api/customer/payments/%5Bid%5D/proof/route.ts#L36) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: path [id] · body file (form)
- Response: status 200/400/401/404/500 · key success, message, PNG, data, proofUrl, status, error
- Tabel (model Prisma): manualPayment, customerSession, pppoeUser
- Side effect: manualPayment.update
- Konsumen: web app/pelanggan/history/page.tsx · Flutter —

#### `GET /api/customer/profile`
- Sumber: [route.ts](../../backend/src/app/api/customer/profile/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/404/500 · key success, message, error
- Tabel (model Prisma): customerSession, pppoeUser
- Konsumen: web — · Flutter —

#### `PATCH /api/customer/profile`
- Sumber: [route.ts](../../backend/src/app/api/customer/profile/route.ts#L100) · Risk **MEDIUM** · Phase 6
- Auth: tidak terdeteksi
- Response: status 200/403 · key success, message
- Konsumen: web — · Flutter —

#### `DELETE /api/customer/push-token`
- Sumber: [route.ts](../../backend/src/app/api/customer/push-token/route.ts#L47) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: query token
- Response: status 200/401/500 · key success, error, removed
- Tabel (model Prisma): customerSession
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter customer

#### `POST /api/customer/push-token`
- Sumber: [route.ts](../../backend/src/app/api/customer/push-token/route.ts#L22) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: body token, platform
- Response: status 200/400/401/500 · key success, error
- Tabel (model Prisma): customerSession
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter customer

#### `GET /api/customer/referral`
- Sumber: [route.ts](../../backend/src/app/api/customer/referral/route.ts#L15) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/404/500 · key success, error
- Tabel (model Prisma): customerSession, pppoeUser, company, referralReward
- Konsumen: web app/pelanggan/referral/page.tsx · Flutter customer

#### `POST /api/customer/referral`
- Sumber: [route.ts](../../backend/src/app/api/customer/referral/route.ts#L116) · Risk **MEDIUM** · Phase 7
- Auth: customer-session
- Response: status 200/400/401/404/500 · key success, error, referralCode, shareUrl
- Tabel (model Prisma): customerSession, company, pppoeUser
- Side effect: pppoeUser.update
- Konsumen: web app/pelanggan/referral/page.tsx · Flutter customer

#### `GET /api/customer/referral/rewards`
- Sumber: [route.ts](../../backend/src/app/api/customer/referral/rewards/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: customer-session
- Request: query page, limit
- Response: status 200/401/500 · key success, error, rewards, limit, totalPages
- Tabel (model Prisma): customerSession, referralReward
- Konsumen: web app/pelanggan/referral/page.tsx · Flutter —

#### `GET /api/customer/renewal`
- Sumber: [route.ts](../../backend/src/app/api/customer/renewal/route.ts#L361) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/404/500 · key success, error, canRenew, reason
- Tabel (model Prisma): customerSession, pppoeUser, invoice
- Konsumen: web app/pelanggan/renewal/page.tsx, lib/api/customer.ts · Flutter customer

#### `POST /api/customer/renewal`
- Sumber: [route.ts](../../backend/src/app/api/customer/renewal/route.ts#L24) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: body newProfileId
- Response: status 200/400/401/404/500 · key success, error
- Tabel (model Prisma): customerSession, pppoeUser, company, invoice, pppoeProfile, whatsapp_templates, emailTemplate
- Side effect: invoice.create · Integrasi: WhatsApp, Email
- Service: server/services/billing/invoice.service.ts, server/services/notifications/whatsapp.service.ts, server/services/notifications/email.service.ts
- Konsumen: web app/pelanggan/renewal/page.tsx, lib/api/customer.ts · Flutter customer

#### `DELETE /api/customer/suspend-request`
- Sumber: [route.ts](../../backend/src/app/api/customer/suspend-request/route.ts#L135) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: query id
- Response: status 200/400/401/404 · key success, message
- Tabel (model Prisma): suspendRequest, customerSession
- Side effect: suspendRequest.update
- Konsumen: web app/pelanggan/suspend/page.tsx · Flutter customer

#### `GET /api/customer/suspend-request`
- Sumber: [route.ts](../../backend/src/app/api/customer/suspend-request/route.ts#L20) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401 · key success, message, data
- Tabel (model Prisma): suspendRequest, customerSession
- Konsumen: web app/pelanggan/suspend/page.tsx · Flutter customer

#### `POST /api/customer/suspend-request`
- Sumber: [route.ts](../../backend/src/app/api/customer/suspend-request/route.ts#L38) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: body reason, startDate, endDate
- Response: status 200/201/400/401/409/500 · key success, message, data
- Tabel (model Prisma): suspendRequest, pppoeUser, customerSession
- Side effect: suspendRequest.create
- Service: server/services/notifications/event-notices.service.ts
- Konsumen: web app/pelanggan/suspend/page.tsx · Flutter customer

#### `GET /api/customer/tickets`
- Sumber: [route.ts](../../backend/src/app/api/customer/tickets/route.ts#L25) · Risk **LOW** · Phase 3
- Auth: customer-session
- Response: status 200/401/404/500 · key success, message, error
- Tabel (model Prisma): pppoeUser, ticket, customerSession
- Konsumen: web — · Flutter customer

#### `POST /api/customer/tickets`
- Sumber: [route.ts](../../backend/src/app/api/customer/tickets/route.ts#L92) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: body subject, description, categoryId, priority, latitude, longitude, locationTag, attachments
- Response: status 200/201/400/401/404/500 · key success, message, error
- Tabel (model Prisma): pppoeUser, ticket, customerSession
- Side effect: ticket.create · Integrasi: FCM/WebPush
- Service: server/services/notifications/admin-notification.service.ts, server/services/push-notification.service.ts
- Konsumen: web — · Flutter customer

#### `POST /api/customer/tickets/upload`
- Sumber: [route.ts](../../backend/src/app/api/customer/tickets/upload/route.ts#L46) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: body file (form)
- Response: status 200/400/401/429/500 · key success, error, PNG, url, filename
- Tabel (model Prisma): customerSession
- Konsumen: web app/pelanggan/tickets/[id]/page.tsx, app/pelanggan/tickets/create/page.tsx · Flutter customer

#### `POST /api/customer/topup-direct`
- Sumber: [route.ts](../../backend/src/app/api/customer/topup-direct/route.ts#L51) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: body data, error
- Response: status 200/400/401/500 · key error, success, details, gateway
- Tabel (model Prisma): paymentGateway, invoice, company, customerSession, pppoeUser
- Side effect: invoice.create, invoice.delete, invoice.update · Integrasi: PaymentGateway
- Service: server/services/payment/midtrans.service.ts, server/services/payment/xendit.service.ts, server/services/payment/duitku.service.ts, server/services/payment/tripay.service.ts, server/services/payment/qris-own.service.ts
- Konsumen: web app/pelanggan/topup-direct/page.tsx, lib/api/customer.ts · Flutter customer

#### `POST /api/customer/topup-request`
- Sumber: [route.ts](../../backend/src/app/api/customer/topup-request/route.ts#L9) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: body amount (form), paymentMethod (form), note (form), proof (form)
- Response: status 200/400/401/404/429/500 · key error, success, message, transaction, amount, reference, status
- Tabel (model Prisma): customerSession, pppoeUser, transactionCategory, transaction
- Side effect: transactionCategory.create, transaction.create
- Service: server/services/notifications/event-notices.service.ts
- Konsumen: web app/pelanggan/topup-request/page.tsx, lib/api/customer.ts · Flutter customer

#### `POST /api/customer/upgrade`
- Sumber: [route.ts](../../backend/src/app/api/customer/upgrade/route.ts#L40) · Risk **HIGH** · Phase 7
- Auth: customer-session
- Request: body newProfileId, gateway
- Response: status 200/400/401/404/500 · key error, success, message, invoice, invoiceNumber, amount, paymentToken
- Tabel (model Prisma): pppoeProfile, paymentGateway, invoice, company, customerSession, pppoeUser
- Side effect: invoice.create, invoice.update · Integrasi: PaymentGateway
- Service: server/services/payment/midtrans.service.ts, server/services/payment/xendit.service.ts, server/services/payment/duitku.service.ts, server/services/payment/tripay.service.ts, server/services/billing/invoice.service.ts, server/services/payment/qris-own.service.ts
- Konsumen: web app/pelanggan/upgrade/page.tsx, lib/api/customer.ts · Flutter customer

#### `POST /api/customer/upgrade-package`
- Sumber: [route.ts](../../backend/src/app/api/customer/upgrade-package/route.ts#L45) · Risk **HIGH** · Phase 7
- Auth: customer-session, webhook-signature
- Request: body packageId
- Response: status 200/400/401/404/429/500 · key error, success, invoice, invoiceNumber, amount, dueDate, paymentLink
- Tabel (model Prisma): pppoeProfile, company, invoice, activityLog, customerSession, pppoeUser
- Side effect: invoice.create, invoice.update, activityLog.create · Integrasi: PaymentGateway
- Service: server/services/notifications/push-templates.service.ts, server/services/billing/invoice.service.ts, server/services/notifications/admin-notification.service.ts
- Konsumen: web app/pelanggan/upgrade/page.tsx · Flutter customer

#### `GET /api/customer/usage`
- Sumber: [route.ts](../../backend/src/app/api/customer/usage/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: customer-session
- Request: query history
- Response: status 200/401/404/500 · key success, message, data, download, total, period, end, error
- Tabel (model Prisma): customerSession, pppoeUser, radacct
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web — · Flutter customer

#### `GET /api/customer/wifi`
- Sumber: [route.ts](../../backend/src/app/api/customer/wifi/route.ts#L68) · Risk **LOW** · Phase 3
- Auth: customer-session
- Request: query debug
- Response: status 200/401/500 · key success, error, reason, device
- Tabel (model Prisma): customerSession, pppoeUser
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/wlan-band.ts
- Konsumen: web app/pelanggan/page.tsx, app/pelanggan/wifi/page.tsx (+1) · Flutter customer

#### `POST /api/customer/wifi`
- Sumber: [route.ts](../../backend/src/app/api/customer/wifi/route.ts#L523) · Risk **HIGH** · Phase 6
- Auth: customer-session
- Request: body deviceId, wlanIndex, ssid, password, securityMode, enabled
- Response: status 200/400/401/404/429/500/503 · key success, error, reason, message
- Tabel (model Prisma): activityLog, customerSession, pppoeUser
- Side effect: activityLog.create · Integrasi: GenieACS
- Service: lib/genieacs/wlan-band.ts
- Konsumen: web app/pelanggan/page.tsx, app/pelanggan/wifi/page.tsx (+1) · Flutter customer

### customer-addons

#### `DELETE /api/customer-addons/[id]`
- Sumber: [route.ts](../../backend/src/app/api/customer-addons/%5Bid%5D/route.ts#L14) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: customers.edit
- Request: path [id]
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): customerAddon, invoice, invoiceAddon
- Side effect: customerAddon.update, invoiceAddon.deleteMany, invoice.update
- Konsumen: web components/UserDetailModal.tsx · Flutter admin

### customers

#### `GET /api/customers/with-location`
- Sumber: [route.ts](../../backend/src/app/api/customers/with-location/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query status, limit
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): pppoeUser
- Konsumen: web app/admin/network/unified-map/page.tsx, components/network/UnifiedNetworkMap.tsx · Flutter admin

### dashboard

#### `GET /api/dashboard/analytics`
- Sumber: [route.ts](../../backend/src/app/api/dashboard/analytics/route.ts#L13) · Risk **LOW** · Phase 3
- Auth: permission · Permission: dashboard.view
- Request: query type
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): transaction, transactionCategory, pppoeUser, hotspotVoucher, hotspotProfile, radacct
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/page.tsx, lib/api/network.ts · Flutter admin

#### `GET /api/dashboard/new-customers`
- Sumber: [route.ts](../../backend/src/app/api/dashboard/new-customers/route.ts#L16) · Risk **LOW** · Phase 3
- Auth: permission · Permission: dashboard.view
- Request: query month
- Response: status 200/500 · key success, month, count, customers, error
- Tabel (model Prisma): pppoeUser
- Konsumen: web app/admin/page.tsx · Flutter admin

#### `GET /api/dashboard/payment-activity`
- Sumber: [route.ts](../../backend/src/app/api/dashboard/payment-activity/route.ts#L13) · Risk **LOW** · Phase 3
- Auth: permission · Permission: dashboard.view
- Request: query limit
- Response: status 200/500 · key success, activities, error
- Tabel (model Prisma): invoice, adminUser
- Konsumen: web app/admin/page.tsx · Flutter admin

#### `GET /api/dashboard/revenue-trend`
- Sumber: [route.ts](../../backend/src/app/api/dashboard/revenue-trend/route.ts#L21) · Risk **LOW** · Phase 3
- Auth: permission · Permission: dashboard.view
- Request: query days
- Response: status 200/500 · key success, days, totals, expense, previousIncome, error
- Tabel (model Prisma): transaction
- Konsumen: web app/admin/page.tsx · Flutter —

#### `GET /api/dashboard/stats`
- Sumber: [route.ts](../../backend/src/app/api/dashboard/stats/route.ts#L19) · Risk **HIGH** · Phase 3
- Auth: permission · Permission: dashboard.view
- Request: query month
- Response: status 200/500 · key success, error
- Tabel (model Prisma): pppoeUser, radacct, hotspotVoucher, router, registrationRequest, invoice, radpostauth
- Side effect: — · Integrasi: MikroTik, FreeRADIUS, Shell
- Service: server/services/activity-log.service.ts, server/services/mikrotik/active-sessions.service.ts
- Konsumen: web app/admin/page.tsx, lib/api/network.ts · Flutter admin

#### `GET /api/dashboard/traffic`
- Sumber: [route.ts](../../backend/src/app/api/dashboard/traffic/route.ts#L9) · Risk **LOW** · Phase 2
- Auth: permission · Permission: dashboard.view
- Response: status 200/500 · key success, routers, message, timestamp, error, details
- Tabel (model Prisma): router, radacct
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Konsumen: web — · Flutter —

### email

#### `GET /api/email/history`
- Sumber: [route.ts](../../backend/src/app/api/email/history/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: notifications.view
- Request: query page, limit, status
- Response: status 200/500 · key success, history, limit, totalPages, error
- Tabel (model Prisma): emailHistory
- Konsumen: web app/admin/settings/email/page.tsx · Flutter admin

### evoucher

#### `GET /api/evoucher/order/[token]`
- Sumber: [route.ts](../../backend/src/app/api/evoucher/order/%5Btoken%5D/route.ts#L7) · Risk **HIGH** · Phase 7
- Auth: tidak terdeteksi
- Request: path [token]
- Response: status 200/400/404/500 · key error, order, company
- Tabel (model Prisma): voucherOrder, paymentGateway, company
- Side effect: voucherOrder.updateMany · Integrasi: PaymentGateway
- Service: server/services/payment/qris-own.service.ts, server/services/notifications/voucher-order-notify.service.ts
- Konsumen: web app/evoucher/pay/[token]/page.tsx · Flutter —

#### `GET /api/evoucher/profiles`
- Sumber: [route.ts](../../backend/src/app/api/evoucher/profiles/route.ts#L4) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/500 · key profiles, error
- Tabel (model Prisma): hotspotProfile
- Konsumen: web app/evoucher/page.tsx · Flutter —

#### `POST /api/evoucher/purchase`
- Sumber: [route.ts](../../backend/src/app/api/evoucher/purchase/route.ts#L12) · Risk **HIGH** · Phase 7
- Auth: tidak terdeteksi
- Request: body profileId, notificationMethod, customerName, quantity, customerPhone, customerEmail
- Response: status 200/201/400/403/404/500 · key error, success, order, orderNumber, paymentToken, paymentLink, totalAmount, profile, details
- Tabel (model Prisma): hotspotProfile, voucherOrder, company
- Side effect: voucherOrder.create · Integrasi: WhatsApp
- Service: server/services/notifications/voucher-order-notify.service.ts
- Konsumen: web app/evoucher/page.tsx · Flutter —

### freeradius

#### `GET /api/freeradius/auth-log`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/auth-log/route.ts#L16) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.view
- Request: query limit, offset, search, reply
- Response: status 200/500 · key success, entries, authdate, error
- Tabel (model Prisma): radpostauth
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/freeradius/auth-log/page.tsx · Flutter admin

#### `POST /api/freeradius/cleanup-stale`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/cleanup-stale/route.ts#L11) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key success, message, cleanedStale, cleanedOld, total, error
- Tabel (model Prisma): — · raw SQL
- Konsumen: web app/admin/freeradius/status/page.tsx · Flutter admin

#### `GET /api/freeradius/config/list`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/config/list/route.ts#L31) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, groups, error
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/freeradius/config/page.tsx · Flutter admin

#### `POST /api/freeradius/config/read`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/config/read/route.ts#L20) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: settings.view
- Request: body filename
- Response: status 200/400/403/404/500 · key success, error, content
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/freeradius/config/page.tsx · Flutter admin

#### `POST /api/freeradius/config/save`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/config/save/route.ts#L24) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Request: body filename, content
- Response: status 200/400/403/500 · key success, error, message
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web app/admin/freeradius/config/page.tsx · Flutter admin

#### `GET /api/freeradius/logs`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/logs/route.ts#L9) · Risk **HIGH** · Phase 2
- Auth: permission · Permission: settings.view
- Request: query lines
- Response: status 200/403/404/500 · key error, success, logs
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web app/admin/freeradius/logs/page.tsx · Flutter admin

#### `DELETE /api/freeradius/radcheck`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/radcheck/route.ts#L115) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Request: query id
- Response: status 200/500 · key success, message, error
- Tabel (model Prisma): radcheck
- Side effect: radcheck.delete
- Konsumen: web app/admin/freeradius/radcheck/page.tsx · Flutter admin

#### `GET /api/freeradius/radcheck`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/radcheck/route.ts#L5) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.view
- Request: query search, page, limit
- Response: status 200/500 · key success, data, username, attribute, op, value, page, error
- Tabel (model Prisma): radcheck
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/freeradius/radcheck/page.tsx · Flutter admin

#### `POST /api/freeradius/radcheck`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/radcheck/route.ts#L92) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Request: body username, attribute, op, value
- Response: status 200/500 · key success, message, data, error
- Tabel (model Prisma): radcheck
- Side effect: radcheck.create
- Konsumen: web app/admin/freeradius/radcheck/page.tsx · Flutter admin

#### `POST /api/freeradius/radtest`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/radtest/route.ts#L16) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Request: body username, password, nasIP, nasPort, secret
- Response: status 200/400/500 · key success, error, result, responseCode, duration
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/freeradius/radtest/page.tsx · Flutter admin

#### `POST /api/freeradius/restart`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/restart/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key success, message, error
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web app/admin/freeradius/config/page.tsx · Flutter admin

#### `POST /api/freeradius/start`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/start/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key success, message, error
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web — · Flutter admin

#### `GET /api/freeradius/status`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/status/route.ts#L9) · Risk **HIGH** · Phase 2
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, error
- Tabel (model Prisma): — · raw SQL
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web app/admin/freeradius/status/page.tsx, app/admin/page.tsx · Flutter admin

#### `POST /api/freeradius/stop`
- Sumber: [route.ts](../../backend/src/app/api/freeradius/stop/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Response: status 200/500 · key success, message, error
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web — · Flutter admin

### genieacs

#### `DELETE /api/genieacs/auto-provision`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/auto-provision/route.ts#L109) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/auto-provision/page.tsx · Flutter admin

#### `GET /api/genieacs/auto-provision`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/auto-provision/route.ts#L59) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/auto-provision/page.tsx · Flutter admin

#### `POST /api/genieacs/auto-provision`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/auto-provision/route.ts#L78) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts, lib/genieacs/types.ts
- Konsumen: web app/admin/genieacs/auto-provision/page.tsx · Flutter admin

#### `GET /api/genieacs/backup`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/backup/route.ts#L10) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: query type
- Response: status 200/500 · key success, error
- Tabel (model Prisma): genieacsVpScript, genieacsProvision, genieacsPreset
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/presets/page.tsx, app/admin/genieacs/provisions/page.tsx (+1) · Flutter admin

#### `POST /api/genieacs/backup`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/backup/route.ts#L64) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body vpScripts, provisions, presets
- Response: status 200/500 · key success, results, error
- Tabel (model Prisma): genieacsVpScript, genieacsProvision, genieacsPreset
- Side effect: genieacsVpScript.upsert, genieacsVpScript.update, genieacsProvision.upsert, genieacsProvision.update, genieacsPreset.upsert, genieacsPreset.update · Integrasi: GenieACS
- Service: lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/presets/page.tsx, app/admin/genieacs/provisions/page.tsx (+1) · Flutter admin

#### `DELETE /api/genieacs/config`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/config/route.ts#L32) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body id
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/config/page.tsx · Flutter admin

#### `GET /api/genieacs/config`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/config/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/config/page.tsx · Flutter admin

#### `PUT /api/genieacs/config`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/config/route.ts#L17) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body id, value
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/config/page.tsx · Flutter admin

#### `GET /api/genieacs/device-by-username`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/device-by-username/route.ts#L31) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: query username
- Response: status 200 · key success, device
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts, lib/genieacs/types.ts, lib/genieacs/param-paths.ts
- Konsumen: web components/network/UnifiedNetworkMap.tsx · Flutter admin

#### `GET /api/genieacs/devices`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/route.ts#L15) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: query query, projection, limit, skip
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web — · Flutter —

#### `DELETE /api/genieacs/devices/[deviceId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/route.ts#L28) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId]
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts, server/services/activity-log.service.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/page.tsx · Flutter —

#### `GET /api/genieacs/devices/[deviceId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/route.ts#L11) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [deviceId]
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/page.tsx · Flutter —

#### `GET /api/genieacs/devices/[deviceId]/all-parameters`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/all-parameters/route.ts#L69) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId] · query search, writable, objects
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/parameters/page.tsx · Flutter —

#### `POST /api/genieacs/devices/[deviceId]/connection-request`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/connection-request/route.ts#L27) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [deviceId]
- Response: status 200/404/500 · key success, error, message, method, status, taskId
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter —

#### `POST /api/genieacs/devices/[deviceId]/download`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/download/route.ts#L16) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId] · body fileType, fileName, targetFileName
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web — · Flutter admin

#### `POST /api/genieacs/devices/[deviceId]/factory-reset`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/factory-reset/route.ts#L12) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId]
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts, server/services/activity-log.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/genieacs/devices/[deviceId]/parameters`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/parameters/route.ts#L16) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId] · query paths
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web — · Flutter admin

#### `POST /api/genieacs/devices/[deviceId]/parameters`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/parameters/route.ts#L39) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId] · body updates
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts, lib/genieacs/types.ts
- Konsumen: web — · Flutter admin

#### `POST /api/genieacs/devices/[deviceId]/reboot`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/reboot/route.ts#L10) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId]
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web — · Flutter —

#### `POST /api/genieacs/devices/[deviceId]/refresh`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/refresh/route.ts#L24) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId] · body objectName
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web — · Flutter —

#### `GET /api/genieacs/devices/[deviceId]/tasks`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/tasks/route.ts#L15) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId]
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/page.tsx · Flutter admin

#### `POST /api/genieacs/devices/[deviceId]/tasks`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/tasks/route.ts#L31) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId] · body name
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts, lib/genieacs/types.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/page.tsx · Flutter admin

#### `GET /api/genieacs/devices/[deviceId]/traffic`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/traffic/route.ts#L20) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [deviceId] · query refresh
- Response: status 200/500 · key success, error
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/acs-traffic.ts
- Konsumen: web — · Flutter admin

#### `DELETE /api/genieacs/devices/[deviceId]/wan`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/wan/route.ts#L274) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [deviceId] · body connectionPath
- Response: status 200/400/500 · key success, error, message, executed
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter admin

#### `POST /api/genieacs/devices/[deviceId]/wan`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/wan/route.ts#L57) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [deviceId] · body connectionPath, connectionType, username, password, enable, vlanId, vlanPriority, serviceList, natEnabled
- Response: status 200/400/500 · key success, error, message, executed
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter admin

#### `PUT /api/genieacs/devices/[deviceId]/wan`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/wan/route.ts#L157) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [deviceId] · body wanDeviceIndex, wanConnectionDeviceIndex, connectionType, //, password, vlanId, vlanPriority, serviceList, enable, natEnabled, name
- Response: status 200/400/500 · key success, error, message, executed
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter admin

#### `GET /api/genieacs/devices/[deviceId]/wifi`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/wifi/route.ts#L185) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [deviceId] · query wlanIndex
- Response: status 200/400/404/500 · key success, error
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter admin

#### `POST /api/genieacs/devices/[deviceId]/wifi`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/wifi/route.ts#L55) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [deviceId] · body wlanIndex, ssid, password, enabled, securityMode
- Response: status 200/400/500 · key success, error, message, executed
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter admin

#### `PUT /api/genieacs/devices/[deviceId]/wifi`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/devices/%5BdeviceId%5D/wifi/route.ts#L281) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [deviceId] · body ssid, password, enabled, securityMode, band, //
- Response: status 200/400/500 · key success, error, message
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter admin

#### `DELETE /api/genieacs/faults`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/faults/route.ts#L20) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body id
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/faults/page.tsx · Flutter admin

#### `GET /api/genieacs/faults`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/faults/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: query device
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/faults/page.tsx · Flutter admin

#### `POST /api/genieacs/faults/bulk-delete`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/faults/bulk-delete/route.ts#L14) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body ids
- Response: status 200
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/faults/page.tsx · Flutter admin

#### `GET /api/genieacs/presets`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/presets/route.ts#L7) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Response: status 200
- Tabel (model Prisma): genieacsPreset
- Side effect: genieacsPreset.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/presets/page.tsx · Flutter admin

#### `POST /api/genieacs/presets`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/presets/route.ts#L49) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body _id, weight, channel, schedule, events, precondition, provisions, description, syncedAt, syncError, ...nbiData
- Response: status 200
- Tabel (model Prisma): genieacsPreset
- Side effect: genieacsPreset.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/presets/page.tsx · Flutter admin

#### `DELETE /api/genieacs/presets/[presetId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/presets/%5BpresetId%5D/route.ts#L61) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [presetId]
- Response: status 200
- Tabel (model Prisma): genieacsPreset
- Side effect: genieacsPreset.deleteMany · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/presets/page.tsx · Flutter admin

#### `GET /api/genieacs/presets/[presetId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/presets/%5BpresetId%5D/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: path [presetId]
- Response: status 200
- Tabel (model Prisma): genieacsPreset
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/presets/page.tsx · Flutter admin

#### `PUT /api/genieacs/presets/[presetId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/presets/%5BpresetId%5D/route.ts#L27) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [presetId] · body weight, channel, schedule, events, precondition, provisions, description, _id, syncedAt, syncError, ...nbiData
- Response: status 200
- Tabel (model Prisma): genieacsPreset
- Side effect: genieacsPreset.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/presets/page.tsx · Flutter admin

#### `GET /api/genieacs/provisions`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/provisions/route.ts#L9) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Response: status 200
- Tabel (model Prisma): genieacsProvision
- Side effect: genieacsProvision.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/parameters/page.tsx, app/admin/genieacs/devices/page.tsx (+1) · Flutter —

#### `POST /api/genieacs/provisions`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/provisions/route.ts#L39) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body _id, script, description
- Response: status 200
- Tabel (model Prisma): genieacsProvision
- Side effect: genieacsProvision.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts, server/services/activity-log.service.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/parameters/page.tsx, app/admin/genieacs/devices/page.tsx (+1) · Flutter —

#### `DELETE /api/genieacs/provisions/[provisionId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/provisions/%5BprovisionId%5D/route.ts#L57) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [provisionId]
- Response: status 200
- Tabel (model Prisma): genieacsProvision
- Side effect: genieacsProvision.deleteMany · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/provisions/page.tsx · Flutter —

#### `GET /api/genieacs/provisions/[provisionId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/provisions/%5BprovisionId%5D/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: path [provisionId]
- Response: status 200
- Tabel (model Prisma): genieacsProvision
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/provisions/page.tsx · Flutter —

#### `PUT /api/genieacs/provisions/[provisionId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/provisions/%5BprovisionId%5D/route.ts#L28) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [provisionId] · body script, description
- Response: status 200
- Tabel (model Prisma): genieacsProvision
- Side effect: genieacsProvision.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/provisions/page.tsx · Flutter —

#### `POST /api/genieacs/sync`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/sync/route.ts#L16) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body types
- Response: status 200
- Tabel (model Prisma): genieacsProvision, genieacsPreset, genieacsVpScript
- Side effect: genieacsProvision.update, genieacsPreset.update, genieacsVpScript.update · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/vp-scripts/page.tsx · Flutter admin

#### `GET /api/genieacs/tasks`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/tasks/route.ts#L5) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Response: status 200/500 · key tasks, error, success
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/tasks/page.tsx · Flutter admin

#### `DELETE /api/genieacs/tasks/[taskId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/tasks/%5BtaskId%5D/route.ts#L10) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [taskId]
- Response: status 200/400/500 · key success, error, message
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/tasks/page.tsx · Flutter admin

#### `POST /api/genieacs/tasks/[taskId]/retry`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/tasks/%5BtaskId%5D/retry/route.ts#L10) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [taskId]
- Response: status 200/400/500 · key success, error, message
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/tasks/page.tsx · Flutter admin

#### `GET /api/genieacs/virtual-parameters`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/virtual-parameters/route.ts#L16) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Response: status 200
- Tabel (model Prisma): genieacsVpScript
- Side effect: genieacsVpScript.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/parameters/page.tsx, app/admin/genieacs/devices/page.tsx (+1) · Flutter —

#### `POST /api/genieacs/virtual-parameters`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/virtual-parameters/route.ts#L45) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: body _id, script, description
- Response: status 200
- Tabel (model Prisma): genieacsVpScript
- Side effect: genieacsVpScript.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/devices/[deviceId]/parameters/page.tsx, app/admin/genieacs/devices/page.tsx (+1) · Flutter —

#### `DELETE /api/genieacs/virtual-parameters/[vpId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/virtual-parameters/%5BvpId%5D/route.ts#L64) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [vpId]
- Response: status 200
- Tabel (model Prisma): genieacsVpScript
- Side effect: genieacsVpScript.deleteMany · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/vp-scripts/page.tsx · Flutter —

#### `GET /api/genieacs/virtual-parameters/[vpId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/virtual-parameters/%5BvpId%5D/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: settings.genieacs
- Request: path [vpId]
- Response: status 200
- Tabel (model Prisma): genieacsVpScript
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/vp-scripts/page.tsx · Flutter —

#### `PUT /api/genieacs/virtual-parameters/[vpId]`
- Sumber: [route.ts](../../backend/src/app/api/genieacs/virtual-parameters/%5BvpId%5D/route.ts#L31) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.genieacs
- Request: path [vpId] · body script, description
- Response: status 200
- Tabel (model Prisma): genieacsVpScript
- Side effect: genieacsVpScript.upsert · Integrasi: GenieACS
- Service: lib/genieacs/helpers.ts, lib/genieacs/api-client.ts
- Konsumen: web app/admin/genieacs/vp-scripts/page.tsx · Flutter —

### health

#### `GET /api/health`
- Sumber: [route.ts](../../backend/src/app/api/health/route.ts#L4) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200 · key name, version, status, timestamp
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/settings/cloudflare-tunnel/page.tsx (+1) · Flutter —

#### `GET /api/health/health`
- Sumber: [route.ts](../../backend/src/app/api/health/health/route.ts#L17) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/503
- Tabel (model Prisma): — · raw SQL
- Konsumen: web — · Flutter —

### hotspot

#### `GET /api/hotspot/agent-report`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/agent-report/route.ts#L23) · Risk **LOW** · Phase 3
- Auth: permission · Permission: reports.view
- Request: query type, date, month, agentId
- Response: status 200/500 · key type, dateStart, dateEnd, report, summary, error
- Tabel (model Prisma): agent, hotspotVoucher, agentSale
- Konsumen: web app/admin/hotspot/agent-report/page.tsx · Flutter admin

#### `DELETE /api/hotspot/agents`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/agents/route.ts#L252) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: hotspot.manage
- Request: query id
- Response: status 200/400/500 · key error, success
- Tabel (model Prisma): agent
- Side effect: agent.delete
- Konsumen: web app/admin/hotspot/agent/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `GET /api/hotspot/agents`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/agents/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: hotspot.view
- Response: status 200/500 · key agents, error
- Tabel (model Prisma): agent
- Konsumen: web app/admin/hotspot/agent/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `POST /api/hotspot/agents`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/agents/route.ts#L114) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: hotspot.manage
- Request: body name, phone, email, address, routerId
- Response: status 200/201/400/500 · key error, agent
- Tabel (model Prisma): agent, company
- Side effect: agent.create · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp.service.ts
- Konsumen: web app/admin/hotspot/agent/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `PUT /api/hotspot/agents`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/agents/route.ts#L198) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: hotspot.manage
- Request: body id, name, phone, email, address, isActive, routerId
- Response: status 200/400/404/500 · key error, agent
- Tabel (model Prisma): agent
- Side effect: agent.update
- Konsumen: web app/admin/hotspot/agent/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `GET /api/hotspot/agents/[id]/history`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/agents/%5Bid%5D/history/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: hotspot.view
- Request: path [id] · query year, month
- Response: status 200/500 · key month, year, total, sales, history, error
- Tabel (model Prisma): hotspotVoucher
- Konsumen: web app/admin/hotspot/agent/page.tsx · Flutter admin

#### `POST /api/hotspot/agents/balance`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/agents/balance/route.ts#L12) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: hotspot.manage
- Request: body agentId, amount, type, note
- Response: status 200/400/404/500 · key error, amount
- Tabel (model Prisma): agent, agentDeposit
- Side effect: agent.updateMany, agent.update, agentDeposit.create
- Service: server/services/agent-notification.service.ts, server/services/notifications/admin-notification.service.ts
- Konsumen: web app/admin/hotspot/agent/page.tsx · Flutter admin

#### `DELETE /api/hotspot/profiles`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/profiles/route.ts#L198) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: hotspot.manage
- Request: query id
- Response: status 200/400/404/500 · key error, message
- Tabel (model Prisma): hotspotVoucher, hotspotProfile
- Side effect: hotspotProfile.delete · Integrasi: MikroTik
- Service: server/services/mikrotik/hotspot-profile.service.ts
- Konsumen: web app/admin/hotspot/profile/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `GET /api/hotspot/profiles`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/profiles/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: hotspot.view
- Response: status 200/500 · key profiles, error
- Tabel (model Prisma): hotspotProfile
- Konsumen: web app/admin/hotspot/profile/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `POST /api/hotspot/profiles`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/profiles/route.ts#L31) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: hotspot.manage
- Request: body name, costPrice, resellerFee, speed, groupProfile, sharedUsers, validityValue, validityUnit, usageQuota, usageDuration, usageDurationUnit, agentAccess, eVoucherAccess
- Response: status 200/201/400/500 · key error, profile
- Tabel (model Prisma): hotspotProfile
- Side effect: hotspotProfile.create · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts, server/services/mikrotik/hotspot-profile.service.ts
- Konsumen: web app/admin/hotspot/profile/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `PUT /api/hotspot/profiles`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/profiles/route.ts#L114) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: hotspot.manage
- Request: body id, name, costPrice, resellerFee, speed, groupProfile, sharedUsers, validityValue, validityUnit, usageQuota, usageDuration, usageDurationUnit, agentAccess, eVoucherAccess, isActive
- Response: status 200/400/404/500 · key error, profile
- Tabel (model Prisma): hotspotProfile
- Side effect: hotspotProfile.update · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts, server/services/mikrotik/hotspot-profile.service.ts
- Konsumen: web app/admin/hotspot/profile/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin, collector

#### `POST /api/hotspot/profiles/sync`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/profiles/sync/route.ts#L10) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: hotspot.manage
- Request: body profileId
- Response: status 200/500 · key success, message, total, successCount, failedCount, results, totalProfiles, totalRouters, error
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/hotspot-profile.service.ts
- Konsumen: web app/admin/hotspot/profile/page.tsx · Flutter admin

#### `GET /api/hotspot/rekap-voucher`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/rekap-voucher/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: reports.view
- Request: query agentId, profileId, month, date, week
- Response: status 200/500 · key rekap, dailyBreakdown, totalSold, totalRevenue, agents, mode, error
- Tabel (model Prisma): hotspotVoucher, agent, hotspotProfile
- Konsumen: web app/admin/hotspot/rekap-voucher/page.tsx · Flutter admin

#### `GET /api/hotspot/rekap-voucher/export`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/rekap-voucher/export/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission · Permission: reports.export
- Request: query agentId, profileId, month, date, week
- Response: status 200/500 · key error
- Tabel (model Prisma): hotspotVoucher
- Konsumen: web app/admin/hotspot/rekap-voucher/page.tsx · Flutter admin

#### `DELETE /api/hotspot/voucher`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/route.ts#L69) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vouchers.delete
- Request: query id, batchCode
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/hotspot.service.ts
- Konsumen: web app/admin/hotspot/rekap-voucher/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `GET /api/hotspot/voucher`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/route.ts#L15) · Risk **LOW** · Phase 3
- Auth: permission · Permission: vouchers.view
- Request: query profileId, batchCode, status, routerId, agentId, search, page, limit
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/hotspot.service.ts
- Konsumen: web app/admin/hotspot/rekap-voucher/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `PATCH /api/hotspot/voucher`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/route.ts#L91) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: hotspot.manage
- Request: body ids, profileId, routerId, agentId, clearAgent, clearRouter
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/hotspot.service.ts
- Konsumen: web app/admin/hotspot/rekap-voucher/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `POST /api/hotspot/voucher`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/route.ts#L39) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vouchers.generate
- Request: body quantity, profileId
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/hotspot.service.ts
- Konsumen: web app/admin/hotspot/rekap-voucher/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `DELETE /api/hotspot/voucher/[id]`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/%5Bid%5D/route.ts#L9) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vouchers.delete
- Request: path [id]
- Response: status 200/404/500 · key error, message
- Tabel (model Prisma): hotspotVoucher
- Side effect: hotspotVoucher.delete · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts, server/services/mikrotik/hotspot-voucher.service.ts, server/services/agent-notification.service.ts
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter —

#### `POST /api/hotspot/voucher/[id]`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/%5Bid%5D/route.ts#L62) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: whatsapp.send
- Request: path [id] · body phone, vouchers
- Response: status 200/400/500 · key error, success, message
- Tabel (model Prisma): company
- Side effect: — · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp.service.ts
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter —

#### `GET /api/hotspot/voucher/bulk`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/bulk/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: vouchers.view
- Request: query type
- Response: status 200/400/500 · key error
- Tabel (model Prisma): hotspotVoucher
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `POST /api/hotspot/voucher/bulk`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/bulk/route.ts#L72) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vouchers.generate
- Request: body file (form), profileId (form), batchCode (form)
- Response: status 200/400/404/500 · key error, success, batchCode, results
- Tabel (model Prisma): hotspotProfile, hotspotVoucher
- Side effect: hotspotVoucher.create · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts, server/services/mikrotik/hotspot-voucher.service.ts
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `POST /api/hotspot/voucher/bulk-delete`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/bulk-delete/route.ts#L7) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: vouchers.delete
- Request: body ids
- Response: status 200/400/500 · key error, success, count
- Tabel (model Prisma): hotspotVoucher
- Side effect: hotspotVoucher.deleteMany · Integrasi: FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts, server/services/agent-notification.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/hotspot/voucher/cleanup-mikrotik`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/cleanup-mikrotik/route.ts#L16) · Risk **HIGH** · Phase 4 · Temuan R-09
- Auth: nextauth
- Request: body profileName, dryRun
- Response: status 200/401/500 · key error
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/hotspot-voucher.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/hotspot/voucher/delete-expired`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/delete-expired/route.ts#L6) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: vouchers.delete
- Response: status 200/500 · key success, count, error
- Tabel (model Prisma): hotspotVoucher
- Side effect: hotspotVoucher.deleteMany · Integrasi: FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `POST /api/hotspot/voucher/delete-multiple`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/delete-multiple/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vouchers.delete
- Request: body voucherIds
- Response: status 200/400/500 · key error, success, deleted, message
- Tabel (model Prisma): hotspotVoucher · raw SQL
- Side effect: hotspotVoucher.deleteMany · Integrasi: MikroTik
- Service: server/services/mikrotik/hotspot-voucher.service.ts, server/services/agent-notification.service.ts
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `GET /api/hotspot/voucher/export`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/export/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: vouchers.view
- Request: query format, profileId, routerId, agentId, batchCode, status, ids
- Response: status 200/400/500 · key pdfData, headers, summary, error
- Tabel (model Prisma): hotspotVoucher, company
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `POST /api/hotspot/voucher/print-html`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/print-html/route.ts#L14) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: vouchers.view
- Request: body codes, paper, templateId
- Response: status 200/400/404/500 · key error, success, html, name
- Tabel (model Prisma): voucherTemplate, hotspotVoucher, company
- Konsumen: web — · Flutter admin

#### `POST /api/hotspot/voucher/resync`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/resync/route.ts#L11) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: hotspot.manage
- Response: status 200/500 · key success, total, synced, failed, errors, error
- Tabel (model Prisma): hotspotVoucher
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/hotspot-sync.service.ts, server/services/mikrotik/hotspot-voucher.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/hotspot/voucher/send-whatsapp`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/send-whatsapp/route.ts#L6) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: whatsapp.send
- Request: body phone, vouchers
- Response: status 200/400/500 · key error, success, message
- Tabel (model Prisma): company
- Side effect: — · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp.service.ts
- Konsumen: web app/admin/hotspot/voucher/page.tsx, app/agen/dashboard/page.tsx · Flutter admin

#### `POST /api/hotspot/voucher/sync-status`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/voucher/sync-status/route.ts#L13) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vouchers.generate, hotspot.manage
- Response: status 200/500 · key error
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/hotspot-voucher.service.ts, server/services/radius/hotspot-sync.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/hotspot/vouchers/validate`
- Sumber: [route.ts](../../backend/src/app/api/hotspot/vouchers/validate/route.ts#L12) · Risk **HIGH** · Phase 4 · Temuan R-19
- Auth: tidak terdeteksi
- Request: body code, validateAll
- Response: status 200/400/404/500 · key success, expired_count, error, is_valid, voucher
- Tabel (model Prisma): hotspotVoucher
- Side effect: hotspotVoucher.updateMany, hotspotVoucher.update
- Konsumen: web — · Flutter —

### invoices

#### `DELETE /api/invoices`
- Sumber: [route.ts](../../backend/src/app/api/invoices/route.ts#L24) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.delete
- Request: query id, ids
- Response: status 200
- Tabel (model Prisma): invoice, payment, manualPayment, paymentProof, invoiceAddon, paymentAttempt, registrationRequest, qrisPending, transaction
- Side effect: payment.deleteMany, manualPayment.deleteMany, paymentProof.deleteMany, invoiceAddon.deleteMany, paymentAttempt.deleteMany, registrationRequest.updateMany, qrisPending.updateMany, transaction.deleteMany, invoice.deleteMany, invoice.delete · Integrasi: PaymentGateway
- Konsumen: web app/admin/invoices/page.tsx, app/admin/pppoe/users/[id]/page.tsx (+1) · Flutter admin

#### `GET /api/invoices`
- Sumber: [route.ts](../../backend/src/app/api/invoices/route.ts#L89) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.view
- Request: query page, limit, groupBy, installerId
- Response: status 200
- Tabel (model Prisma): invoice
- Service: server/services/installer.service.ts, server/services/billing/invoice-filter.service.ts
- Konsumen: web app/admin/invoices/page.tsx, app/admin/pppoe/users/[id]/page.tsx (+1) · Flutter admin

#### `POST /api/invoices`
- Sumber: [route.ts](../../backend/src/app/api/invoices/route.ts#L179) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.create
- Request: body userId, amount, dueDate, notes
- Response: status 200
- Tabel (model Prisma): pppoeUser, company, invoice
- Side effect: invoice.create
- Service: server/services/notifications/push-templates.service.ts, server/services/billing/invoice.service.ts
- Konsumen: web app/admin/invoices/page.tsx, app/admin/pppoe/users/[id]/page.tsx (+1) · Flutter admin

#### `PUT /api/invoices`
- Sumber: [route.ts](../../backend/src/app/api/invoices/route.ts#L256) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.edit
- Request: body id, status, paidAt, collectorId, paymentMethod
- Response: status 200
- Tabel (model Prisma): adminUser, invoice, pppoeProfile, pppoeUser, manualPayment, transactionCategory, transaction, company, radcheck, radreply, registrationRequest · raw SQL
- Side effect: invoice.updateMany, invoice.update, pppoeUser.update, manualPayment.updateMany, radcheck.deleteMany, radreply.deleteMany, registrationRequest.update · Integrasi: MikroTik, FreeRADIUS, WhatsApp, Email
- Service: server/services/radius/coa-handler.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/notifications/whatsapp-templates.service.ts, server/services/notifications/push-templates.service.ts, server/services/notifications/email.service.ts, server/services/collector-notification.service.ts, server/services/billing/first-period.ts, server/services/mikrotik/arp-hotspot.service.ts
- Konsumen: web app/admin/invoices/page.tsx, app/admin/pppoe/users/[id]/page.tsx (+1) · Flutter admin

#### `GET /api/invoices/[id]/pdf`
- Sumber: [route.ts](../../backend/src/app/api/invoices/%5Bid%5D/pdf/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission, collector-jwt, customer-session · Permission: invoices.view
- Request: path [id]
- Response: status 200/401/403/404/500 · key success, error, data
- Tabel (model Prisma): customerSession, invoice, company
- Konsumen: web app/admin/pppoe/users/page.tsx, app/kolektor/(portal)/billing/page.tsx (+3) · Flutter customer

#### `GET /api/invoices/by-token/[token]`
- Sumber: [route.ts](../../backend/src/app/api/invoices/by-token/%5Btoken%5D/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: path [token]
- Response: status 200/400/404/500 · key error, invoice, customerPhone
- Tabel (model Prisma): invoice, paymentGateway, company
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/pay/[token]/page.tsx · Flutter —

#### `GET /api/invoices/check`
- Sumber: [route.ts](../../backend/src/app/api/invoices/check/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query token
- Response: status 200/400/404/500 · key error, invoice
- Tabel (model Prisma): invoice
- Konsumen: web app/payment/failed/page.tsx, app/payment/pending/page.tsx (+1) · Flutter —

#### `GET /api/invoices/counts`
- Sumber: [route.ts](../../backend/src/app/api/invoices/counts/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.view
- Request: query userIds
- Response: status 200/400/500 · key error, success, counts
- Tabel (model Prisma): invoice
- Konsumen: web app/admin/invoices/page.tsx, app/admin/pppoe/users/page.tsx · Flutter —

#### `GET /api/invoices/export`
- Sumber: [route.ts](../../backend/src/app/api/invoices/export/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.view
- Request: query format, ids, groupBy
- Response: status 200/404/500 · key pdfData, headers, summary, error
- Tabel (model Prisma): invoice, company
- Service: server/services/billing/invoice-filter.service.ts, server/services/installer.service.ts
- Konsumen: web app/admin/invoices/page.tsx · Flutter admin

#### `POST /api/invoices/generate`
- Sumber: [route.ts](../../backend/src/app/api/invoices/generate/route.ts#L34) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.create
- Request: body targetMonth, scope, userId, skipExisting, sendWa
- Response: status 200/500 · key success, generated, skipped, errors, message, notDue, error
- Tabel (model Prisma): pppoeUser, company, invoice
- Side effect: invoice.create · Integrasi: WhatsApp
- Service: server/services/billing/invoice.service.ts, server/services/notifications/push-templates.service.ts, server/services/billing/invoice-schedule.ts, server/services/notifications/whatsapp-templates.service.ts
- Konsumen: web app/admin/invoices/page.tsx, lib/api/billing.ts · Flutter admin

#### `POST /api/invoices/send-reminder`
- Sumber: [route.ts](../../backend/src/app/api/invoices/send-reminder/route.ts#L15) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.edit
- Request: body invoiceId, channel
- Response: status 200/400/404/500 · key success, error, message, results
- Tabel (model Prisma): invoice, company, whatsapp_providers
- Side effect: invoice.update · Integrasi: WhatsApp, Email
- Service: server/services/notifications/whatsapp-templates.service.ts, server/services/notifications/email.service.ts
- Konsumen: web app/admin/invoices/page.tsx, lib/api/billing.ts · Flutter admin

#### `POST /api/invoices/send-reminders-bulk`
- Sumber: [route.ts](../../backend/src/app/api/invoices/send-reminders-bulk/route.ts#L14) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.edit
- Request: body daysBefore
- Response: status 200/400/500 · key success, error, sent, total, errors
- Tabel (model Prisma): invoice, whatsapp_providers, company
- Side effect: invoice.update · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp-templates.service.ts
- Konsumen: web — · Flutter —

### keuangan

#### `DELETE /api/keuangan/categories`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/categories/route.ts#L138) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.delete
- Request: query id
- Response: status 200/400/500 · key success, error, message
- Tabel (model Prisma): transaction, transactionCategory
- Side effect: transactionCategory.delete
- Konsumen: web app/admin/keuangan/page.tsx · Flutter admin, collector

#### `GET /api/keuangan/categories`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/categories/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: keuangan.view
- Request: query type
- Response: status 200/500 · key success, categories, error
- Tabel (model Prisma): transactionCategory
- Konsumen: web app/admin/keuangan/page.tsx · Flutter admin, collector

#### `POST /api/keuangan/categories`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/categories/route.ts#L50) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.create
- Request: body name, type, description
- Response: status 200/400/500 · key success, error, message, category
- Tabel (model Prisma): transactionCategory
- Side effect: transactionCategory.create
- Konsumen: web app/admin/keuangan/page.tsx · Flutter admin, collector

#### `PUT /api/keuangan/categories`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/categories/route.ts#L99) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: body id, name, type, description, isActive
- Response: status 200/400/500 · key success, error, message, category
- Tabel (model Prisma): transactionCategory
- Side effect: transactionCategory.update
- Konsumen: web app/admin/keuangan/page.tsx · Flutter admin, collector

#### `GET /api/keuangan/expenses`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/expenses/route.ts#L40) · Risk **LOW** · Phase 3
- Auth: permission · Permission: keuangan.view
- Request: query month
- Response: status 200/500 · key success, month, totalIncome, totalExpensePrev, byCategory, error
- Tabel (model Prisma): transactionCategory, transaction
- Konsumen: web app/admin/keuangan/pengeluaran/page.tsx · Flutter admin

#### `POST /api/keuangan/expenses`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/expenses/route.ts#L112) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.categories
- Response: status 200/500 · key success, created, error
- Tabel (model Prisma): transactionCategory
- Side effect: transactionCategory.create
- Konsumen: web app/admin/keuangan/pengeluaran/page.tsx · Flutter admin

#### `GET /api/keuangan/export`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/export/route.ts#L17) · Risk **LOW** · Phase 3
- Auth: permission · Permission: reports.export
- Request: query format, startDate, endDate, groupBy
- Response: status 200/500 · key error, transactions, pdfData, headers, summary
- Tabel (model Prisma): transaction
- Service: server/services/billing/transaction-filter.service.ts, server/services/billing/transaction-customer.service.ts, server/services/installer.service.ts
- Konsumen: web app/admin/keuangan/page.tsx · Flutter admin

#### `GET /api/keuangan/kewajiban`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/kewajiban/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: keuangan.view
- Request: query year
- Response: status 200/500 · key success, error
- Service: server/services/billing/regulatory-report.service.ts
- Konsumen: web app/admin/keuangan/kewajiban/page.tsx · Flutter —

#### `DELETE /api/keuangan/kewajiban/adjustments`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/kewajiban/adjustments/route.ts#L60) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: query id
- Response: status 200 · key success, error
- Tabel (model Prisma): regulatoryAdjustment
- Side effect: regulatoryAdjustment.deleteMany
- Konsumen: web — · Flutter —

#### `POST /api/keuangan/kewajiban/adjustments`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/kewajiban/adjustments/route.ts#L12) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: body year, month, type, description, amount, invoiceNumber
- Response: status 200 · key success, error
- Tabel (model Prisma): invoice, regulatoryAdjustment
- Side effect: regulatoryAdjustment.create
- Konsumen: web — · Flutter —

#### `PUT /api/keuangan/kewajiban/settings`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/kewajiban/settings/route.ts#L9) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: body bhpRate, usoRate, pphFinalRate, revenueBasis, ledgerCategoryIds, npwp, licenseNumber
- Response: status 200/400/500 · key success, error
- Tabel (model Prisma): regulatorySetting
- Side effect: regulatorySetting.upsert
- Konsumen: web — · Flutter —

#### `DELETE /api/keuangan/transactions`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/transactions/route.ts#L281) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: keuangan.delete
- Request: query id, ids, filterDelete
- Response: status 200/400/404/500 · key success, error, message, count
- Tabel (model Prisma): transaction
- Side effect: transaction.deleteMany, transaction.delete
- Service: server/services/activity-log.service.ts, server/services/billing/transaction-filter.service.ts, server/services/billing/transaction-customer.service.ts
- Konsumen: web app/admin/keuangan/page.tsx, app/admin/keuangan/pengeluaran/page.tsx (+1) · Flutter admin

#### `GET /api/keuangan/transactions`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/transactions/route.ts#L24) · Risk **LOW** · Phase 3
- Auth: permission · Permission: keuangan.view
- Request: query page, limit, groupBy
- Response: status 200/500 · key success, transactions, pagination, page, totalPages, error
- Tabel (model Prisma): transaction, transactionCategory
- Service: server/services/billing/transaction-filter.service.ts, server/services/billing/transaction-customer.service.ts, server/services/installer.service.ts
- Konsumen: web app/admin/keuangan/page.tsx, app/admin/keuangan/pengeluaran/page.tsx (+1) · Flutter admin

#### `POST /api/keuangan/transactions`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/transactions/route.ts#L125) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: keuangan.create
- Request: body data, error
- Response: status 200/400/404/500 · key success, error, message, transaction
- Tabel (model Prisma): transactionCategory, transaction
- Side effect: transaction.create
- Service: server/services/activity-log.service.ts
- Konsumen: web app/admin/keuangan/page.tsx, app/admin/keuangan/pengeluaran/page.tsx (+1) · Flutter admin

#### `PUT /api/keuangan/transactions`
- Sumber: [route.ts](../../backend/src/app/api/keuangan/transactions/route.ts#L208) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: keuangan.edit
- Request: body id, categoryId, type, amount, description, date, reference, notes
- Response: status 200/400/404/500 · key success, error, message, transaction
- Tabel (model Prisma): transaction, transactionCategory
- Side effect: transaction.update
- Konsumen: web app/admin/keuangan/page.tsx, app/admin/keuangan/pengeluaran/page.tsx (+1) · Flutter admin

### manual-payments

#### `GET /api/manual-payments`
- Sumber: [route.ts](../../backend/src/app/api/manual-payments/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.view
- Request: query userId, status, month
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): manualPayment
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/manual-payments/page.tsx (+3) · Flutter admin

#### `POST /api/manual-payments`
- Sumber: [route.ts](../../backend/src/app/api/manual-payments/route.ts#L78) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.create
- Request: body invoiceId, userId, amount, bankName, accountNumber, accountName, paymentDate, receiptImage, notes
- Response: status 200/400/404/500 · key success, error, message, data
- Tabel (model Prisma): invoice, manualPayment, company
- Side effect: manualPayment.create · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp-templates.service.ts, server/services/notifications/admin-notification.service.ts
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/manual-payments/page.tsx (+3) · Flutter admin

#### `DELETE /api/manual-payments/[id]`
- Sumber: [route.ts](../../backend/src/app/api/manual-payments/%5Bid%5D/route.ts#L591) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.edit
- Request: path [id]
- Response: status 200/500 · key success, message, error
- Tabel (model Prisma): manualPayment
- Side effect: manualPayment.delete
- Konsumen: web app/admin/manual-payments/page.tsx, lib/api/billing.ts · Flutter admin

#### `GET /api/manual-payments/[id]`
- Sumber: [route.ts](../../backend/src/app/api/manual-payments/%5Bid%5D/route.ts#L42) · Risk **LOW** · Phase 3
- Auth: permission · Permission: invoices.view
- Request: path [id]
- Response: status 200/404/500 · key success, error, data
- Tabel (model Prisma): manualPayment
- Konsumen: web app/admin/manual-payments/page.tsx, lib/api/billing.ts · Flutter admin

#### `PATCH /api/manual-payments/[id]`
- Sumber: [route.ts](../../backend/src/app/api/manual-payments/%5Bid%5D/route.ts#L85) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.edit
- Request: path [id] · body action, rejectionReason
- Response: status 200/400/404/409/500 · key success, error, message, packageChanged, newProfileId
- Tabel (model Prisma): manualPayment, company, pppoeProfile, invoice, pppoeUser, payment, radcheck, radreply, whatsapp_templates, emailTemplate · raw SQL
- Side effect: manualPayment.updateMany, invoice.updateMany, pppoeUser.update, payment.create, radcheck.deleteMany, radreply.deleteMany, manualPayment.update · Integrasi: MikroTik, FreeRADIUS, WhatsApp, Email
- Service: server/services/notifications/whatsapp.service.ts, server/services/notifications/email.service.ts, server/services/billing/invoice.service.ts, server/services/radius/coa-handler.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/notifications/push-templates.service.ts, server/services/notifications/admin-notification.service.ts, server/services/billing/invoice-schedule.ts, server/services/billing/first-period.ts, server/services/mikrotik/arp-hotspot.service.ts, server/services/collector-notification.service.ts
- Konsumen: web app/admin/manual-payments/page.tsx, lib/api/billing.ts · Flutter admin

### network

#### `POST /api/network/auto-connect`
- Sumber: [route.ts](../../backend/src/app/api/network/auto-connect/route.ts#L48) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body sourceId, sourceType, targetId, targetType, cableSpec
- Response: status 200/400/404/409/500 · key error, sourceType, details, existingCount, success, connectionType, cable, name, code, tubeCount, coresPerTube, totalCores
- Tabel (model Prisma): network_otbs, fiber_cables, cable_segments, fiber_tubes
- Side effect: cable_segments.create, fiber_cables.create, fiber_tubes.create
- Konsumen: web — · Flutter —

#### `GET /api/network/cables`
- Sumber: [route.ts](../../backend/src/app/api/network/cables/route.ts#L8) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query page, limit, search, status, cableType, includeDetails
- Response: status 200/500 · key cables, pagination, page, totalPages, error, details
- Tabel (model Prisma): fiber_cables, fiber_cores
- Konsumen: web app/admin/network/fiber-cables/page.tsx, app/admin/network/fiber-cores/page.tsx (+3) · Flutter admin, collector

#### `POST /api/network/cables`
- Sumber: [route.ts](../../backend/src/app/api/network/cables/route.ts#L132) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body code, name, cableType, tubeCount, coresPerTube, outerDiameter, manufacturer, partNumber, notes
- Response: status 200/201/400/409/500 · key error, name, details
- Tabel (model Prisma): fiber_cables, fiber_tubes, fiber_cores
- Side effect: fiber_cables.create, fiber_tubes.create, fiber_cores.createMany
- Konsumen: web app/admin/network/fiber-cables/page.tsx, app/admin/network/fiber-cores/page.tsx (+3) · Flutter admin, collector

#### `DELETE /api/network/cables/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/cables/%5Bid%5D/route.ts#L193) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/400/404/500 · key error, message, details
- Tabel (model Prisma): fiber_cables
- Side effect: fiber_cables.delete
- Konsumen: web app/admin/network/fiber-cables/page.tsx · Flutter —

#### `GET /api/network/cables/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/cables/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id] · query includeDetails
- Response: status 200/404/500 · key error, stats, details
- Tabel (model Prisma): fiber_cables
- Konsumen: web app/admin/network/fiber-cables/page.tsx · Flutter —

#### `PUT /api/network/cables/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/cables/%5Bid%5D/route.ts#L121) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/400/404/500 · key error, details
- Tabel (model Prisma): fiber_cables
- Side effect: fiber_cables.update
- Konsumen: web app/admin/network/fiber-cables/page.tsx · Flutter —

#### `DELETE /api/network/connections`
- Sumber: [route.ts](../../backend/src/app/api/network/connections/route.ts#L216) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: query from, to
- Response: status 200/400/404/500 · key error, success, deleted, message, details
- Tabel (model Prisma): cable_segments, fiber_tubes, fiber_cables
- Side effect: cable_segments.deleteMany, fiber_tubes.deleteMany, fiber_cables.delete
- Konsumen: web app/admin/network/unified-map/page.tsx · Flutter —

#### `GET /api/network/connections`
- Sumber: [route.ts](../../backend/src/app/api/network/connections/route.ts#L30) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200/500 · key connections, error, details
- Tabel (model Prisma): cable_segments, networkOLT, networkODC, networkODP, network_otbs, network_joint_closures
- Konsumen: web app/admin/network/unified-map/page.tsx · Flutter —

#### `GET /api/network/cores`
- Sumber: [route.ts](../../backend/src/app/api/network/cores/route.ts#L8) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query page, limit, cableId, tubeId, status, assignedToId
- Response: status 200/500 · key cores, pagination, page, totalPages, error, details
- Tabel (model Prisma): fiber_cores
- Konsumen: web app/admin/network/fiber-cores/page.tsx, app/admin/network/splice-points/page.tsx (+1) · Flutter admin

#### `POST /api/network/cores`
- Sumber: [route.ts](../../backend/src/app/api/network/cores/route.ts#L101) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body action, coreId, assignedToType, assignedToId, notes, coreIds, reason
- Response: status 200/400/404/500 · key error, assignedToType, message, releasedCoreIds, reservedCoreIds, damagedCoreIds, release, details
- Tabel (model Prisma): fiber_cores, core_assignment_history, fiber_tubes
- Side effect: fiber_cores.update, core_assignment_history.create, fiber_tubes.update
- Konsumen: web app/admin/network/fiber-cores/page.tsx, app/admin/network/splice-points/page.tsx (+1) · Flutter admin

#### `DELETE /api/network/customers/assign`
- Sumber: [route.ts](../../backend/src/app/api/network/customers/assign/route.ts#L375) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: query id
- Response: status 200/400/500 · key error, message
- Tabel (model Prisma): odpCustomerAssignment
- Side effect: odpCustomerAssignment.delete
- Konsumen: web app/admin/network/customers/page.tsx, app/admin/network/odps/page.tsx (+2) · Flutter admin

#### `GET /api/network/customers/assign`
- Sumber: [route.ts](../../backend/src/app/api/network/customers/assign/route.ts#L27) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query customerId
- Response: status 200/404/500 · key error
- Tabel (model Prisma): pppoeUser, networkODP, odpCustomerAssignment
- Konsumen: web app/admin/network/customers/page.tsx, app/admin/network/odps/page.tsx (+2) · Flutter admin

#### `POST /api/network/customers/assign`
- Sumber: [route.ts](../../backend/src/app/api/network/customers/assign/route.ts#L142) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body customerId, odpId, portNumber, notes
- Response: status 200/201/400/404/500 · key error
- Tabel (model Prisma): pppoeUser, networkODP, odpCustomerAssignment
- Side effect: odpCustomerAssignment.create
- Konsumen: web app/admin/network/customers/page.tsx, app/admin/network/odps/page.tsx (+2) · Flutter admin

#### `PUT /api/network/customers/assign`
- Sumber: [route.ts](../../backend/src/app/api/network/customers/assign/route.ts#L255) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body id, odpId, portNumber, notes
- Response: status 200/400/404/500 · key error
- Tabel (model Prisma): odpCustomerAssignment, networkODP
- Side effect: odpCustomerAssignment.update
- Konsumen: web app/admin/network/customers/page.tsx, app/admin/network/odps/page.tsx (+2) · Flutter admin

#### `GET /api/network/fiber-paths`
- Sumber: [route.ts](../../backend/src/app/api/network/fiber-paths/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query status, search
- Response: status 200/500 · key success, data, count, error
- Tabel (model Prisma): network_fiber_paths
- Konsumen: web — · Flutter —

#### `POST /api/network/fiber-paths`
- Sumber: [route.ts](../../backend/src/app/api/network/fiber-paths/route.ts#L46) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body name, pathNodes, cableType, usedCores, length, status, lastVerified, verifiedBy, affectedCustomers
- Response: status 200/201/400/500 · key success, error, pathNodes, message, data
- Tabel (model Prisma): network_fiber_paths
- Side effect: network_fiber_paths.create
- Konsumen: web — · Flutter —

#### `DELETE /api/network/fiber-paths/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/fiber-paths/%5Bid%5D/route.ts#L105) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/404/500 · key success, error, message
- Tabel (model Prisma): network_fiber_paths
- Side effect: network_fiber_paths.delete
- Konsumen: web — · Flutter —

#### `GET /api/network/fiber-paths/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/fiber-paths/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key success, error, data
- Tabel (model Prisma): network_fiber_paths
- Konsumen: web — · Flutter —

#### `PUT /api/network/fiber-paths/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/fiber-paths/%5Bid%5D/route.ts#L41) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body name, pathNodes, cableType, usedCores, length, status, lastVerified, verifiedBy, affectedCustomers
- Response: status 200/404/500 · key success, error, message, data
- Tabel (model Prisma): network_fiber_paths
- Side effect: network_fiber_paths.update
- Konsumen: web — · Flutter —

#### `GET /api/network/fiber-paths/trace`
- Sumber: [route.ts](../../backend/src/app/api/network/fiber-paths/trace/route.ts#L31) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query from, to
- Response: status 200/400/404/500 · key success, error
- Tabel (model Prisma): networkOLT, network_otbs, network_joint_closures, networkODC, networkODP, cable_segments
- Konsumen: web app/admin/network/trace/page.tsx · Flutter —

#### `GET /api/network/impact`
- Sumber: [route.ts](../../backend/src/app/api/network/impact/route.ts#L8) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query type, id
- Response: status 200/400/404/500 · key success, error, OTB, ODC, data
- Service: server/services/network/topology-health.service.ts
- Konsumen: web app/admin/network/health/page.tsx · Flutter —

#### `GET /api/network/joint-closures`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query type, status, search
- Response: status 200/500 · key success, data, count, error
- Tabel (model Prisma): network_joint_closures
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+6) · Flutter admin, collector

#### `POST /api/network/joint-closures`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/route.ts#L56) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body name, code, type, latitude, longitude, address, cableType, fiberCount, connections, hasSplitter, splitterRatio, status, installDate, lastInspection, followRoad, customRouteWaypoints, spliceTrayCount, totalSpliceCapacity, closureType
- Response: status 200/201/400/409/500 · key success, error, code, latitude, cableType, message, data
- Tabel (model Prisma): network_joint_closures, network_nodes
- Side effect: network_joint_closures.create, network_nodes.upsert
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+6) · Flutter admin, collector

#### `DELETE /api/network/joint-closures/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/route.ts#L211) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/404/409/500 · key success, error, message
- Tabel (model Prisma): network_joint_closures, network_fiber_paths, network_nodes
- Side effect: network_joint_closures.delete, network_nodes.delete
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-joint-closures/page.tsx (+1) · Flutter —

#### `GET /api/network/joint-closures/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key success, error, data, inputSegments, splicePoints
- Tabel (model Prisma): network_joint_closures, cable_segments, network_otbs, networkODC, networkODP, splice_points
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-joint-closures/page.tsx (+1) · Flutter —

#### `PUT /api/network/joint-closures/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/route.ts#L92) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body name, code, type, latitude, longitude, address, cableType, fiberCount, connections, hasSplitter, splitterRatio, status, installDate, lastInspection, followRoad, customRouteWaypoints, spliceTrayCount, totalSpliceCapacity, closureType
- Response: status 200/404/409/500 · key success, error, message, data
- Tabel (model Prisma): network_joint_closures, network_nodes
- Side effect: network_joint_closures.update, network_nodes.update
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-joint-closures/page.tsx (+1) · Flutter —

#### `DELETE /api/network/joint-closures/[id]/segments`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/segments/route.ts#L128) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · query segmentId
- Response: status 200/400/404/500 · key error, success, details
- Tabel (model Prisma): cable_segments
- Side effect: cable_segments.delete
- Konsumen: web — · Flutter —

#### `GET /api/network/joint-closures/[id]/segments`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/segments/route.ts#L18) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id] · query direction
- Response: status 200/404/500 · key error, inputSegments, fromDevice, details
- Tabel (model Prisma): network_joint_closures, cable_segments, network_otbs
- Konsumen: web — · Flutter —

#### `POST /api/network/joint-closures/[id]/segments`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/segments/route.ts#L63) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body direction, //, 'ODC', 'ODP', 'JOINT_CLOSURE', port, lengthMeters, status
- Response: status 200/201/400/404/500 · key error, details
- Tabel (model Prisma): network_joint_closures, fiber_cables, cable_segments
- Side effect: cable_segments.create
- Konsumen: web — · Flutter —

#### `DELETE /api/network/joint-closures/[id]/splices`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/splices/route.ts#L154) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · query spliceId
- Response: status 200/400/404/500 · key error, success, details
- Tabel (model Prisma): splice_points, fiber_cores
- Side effect: fiber_cores.updateMany, splice_points.delete
- Konsumen: web — · Flutter —

#### `GET /api/network/joint-closures/[id]/splices`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/splices/route.ts#L14) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id] · query tray
- Response: status 200/404/500 · key error, details
- Tabel (model Prisma): network_joint_closures, splice_points
- Konsumen: web — · Flutter —

#### `POST /api/network/joint-closures/[id]/splices`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/%5Bid%5D/splices/route.ts#L59) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body incomingCoreId, outgoingCoreId, trayNumber, spliceType, insertionLoss, reflectance, spliceDate, splicedBy, notes
- Response: status 200/201/400/404/409/500 · key error, details
- Tabel (model Prisma): network_joint_closures, fiber_cores, splice_points
- Side effect: splice_points.create, fiber_cores.updateMany
- Konsumen: web — · Flutter —

#### `POST /api/network/joint-closures/import`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/import/route.ts#L7) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body file (form)
- Response: status 200/400/500 · key success, error, imported, errors, message
- Tabel (model Prisma): network_joint_closures, network_nodes
- Side effect: network_joint_closures.create, network_nodes.create
- Konsumen: web — · Flutter —

#### `GET /api/network/joint-closures/template`
- Sumber: [route.ts](../../backend/src/app/api/network/joint-closures/template/route.ts#L5) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200/500 · key error
- Konsumen: web — · Flutter —

#### `GET /api/network/nodes`
- Sumber: [route.ts](../../backend/src/app/api/network/nodes/route.ts#L28) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query type, status, search, page, limit
- Response: status 200/500 · key success, data, pagination, limit, totalPages, error, details
- Tabel (model Prisma): networkOLT, networkODC, networkODP, network_otbs, network_joint_closures, router
- Konsumen: web app/admin/network/health/page.tsx, app/admin/network/unified-map/page.tsx (+1) · Flutter —

#### `POST /api/network/nodes`
- Sumber: [route.ts](../../backend/src/app/api/network/nodes/route.ts#L123) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body type, code, name, latitude, longitude, address, status, upstreamId, metadata
- Response: status 200/400/409/500 · key error, code, latitude, success, message, data, details
- Tabel (model Prisma): network_nodes, activityLog
- Side effect: network_nodes.create, activityLog.create
- Konsumen: web app/admin/network/health/page.tsx, app/admin/network/unified-map/page.tsx (+1) · Flutter —

#### `DELETE /api/network/nodes/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/nodes/%5Bid%5D/route.ts#L131) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/404/409/500 · key error, success, message, details
- Tabel (model Prisma): network_nodes, activityLog
- Side effect: network_nodes.delete, activityLog.create
- Konsumen: web — · Flutter —

#### `GET /api/network/nodes/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/nodes/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key error, success, data, downstreamNodes, details
- Tabel (model Prisma): network_nodes
- Konsumen: web — · Flutter —

#### `PUT /api/network/nodes/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/nodes/%5Bid%5D/route.ts#L52) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body code, name, latitude, longitude, address, status, upstreamId, capacity, usedPorts, metadata
- Response: status 200/404/500 · key error, success, message, data, details
- Tabel (model Prisma): network_nodes, activityLog
- Side effect: network_nodes.update, activityLog.create
- Konsumen: web — · Flutter —

#### `DELETE /api/network/odcs`
- Sumber: [route.ts](../../backend/src/app/api/network/odcs/route.ts#L166) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: query id · body id
- Response: status 200/400/404/500 · key success, error, message
- Tabel (model Prisma): networkODC
- Side effect: networkODC.delete
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+7) · Flutter admin, collector

#### `GET /api/network/odcs`
- Sumber: [route.ts](../../backend/src/app/api/network/odcs/route.ts#L8) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200/500 · key success, odcs, error
- Tabel (model Prisma): networkODC
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+7) · Flutter admin, collector

#### `POST /api/network/odcs`
- Sumber: [route.ts](../../backend/src/app/api/network/odcs/route.ts#L44) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body name, latitude, longitude, oltId, ponPort, portCount, followRoad
- Response: status 200/400/404/500 · key success, error, odc
- Tabel (model Prisma): networkOLT, networkODC
- Side effect: networkODC.create
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+7) · Flutter admin, collector

#### `PUT /api/network/odcs`
- Sumber: [route.ts](../../backend/src/app/api/network/odcs/route.ts#L104) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body id, name, latitude, longitude, oltId, ponPort, portCount, followRoad, status, splitterConfig, splitterRatio, splitterType
- Response: status 200/400/404/500 · key success, error, odc
- Tabel (model Prisma): networkODC
- Side effect: networkODC.update
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+7) · Flutter admin, collector

#### `DELETE /api/network/odcs/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/odcs/%5Bid%5D/route.ts#L39) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · query id · body id
- Response: status 200/400/404/500 · key success, error, message
- Tabel (model Prisma): networkODC
- Side effect: networkODC.delete
- Konsumen: web app/admin/network/infrastruktur/page.tsx, components/network/SplitterSection.tsx · Flutter —

#### `GET /api/network/odcs/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/odcs/%5Bid%5D/route.ts#L46) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404 · key error, success, odc, network_olts, network_otbs, network_odcs, _count
- Tabel (model Prisma): networkODC
- Konsumen: web app/admin/network/infrastruktur/page.tsx, components/network/SplitterSection.tsx · Flutter —

#### `PUT /api/network/odcs/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/odcs/%5Bid%5D/route.ts#L34) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body id, name, latitude, longitude, oltId, ponPort, portCount, followRoad, status, splitterConfig, splitterRatio, splitterType
- Response: status 200/400/404/500 · key success, error, odc
- Tabel (model Prisma): networkODC
- Side effect: networkODC.update
- Konsumen: web app/admin/network/infrastruktur/page.tsx, components/network/SplitterSection.tsx · Flutter —

#### `DELETE /api/network/odps`
- Sumber: [route.ts](../../backend/src/app/api/network/odps/route.ts#L173) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: query id · body id
- Response: status 200/400/404/500 · key success, error, message
- Tabel (model Prisma): networkODP
- Side effect: networkODP.delete
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+6) · Flutter admin, collector

#### `GET /api/network/odps`
- Sumber: [route.ts](../../backend/src/app/api/network/odps/route.ts#L8) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200/500 · key success, odps, error
- Tabel (model Prisma): networkODP
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+6) · Flutter admin, collector

#### `POST /api/network/odps`
- Sumber: [route.ts](../../backend/src/app/api/network/odps/route.ts#L57) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body name, latitude, longitude, odcId, parentOdpId, ponPort, oltId, portCount, followRoad
- Response: status 200/400/500 · key success, error, odp
- Tabel (model Prisma): networkODP
- Side effect: networkODP.create
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+6) · Flutter admin, collector

#### `PUT /api/network/odps`
- Sumber: [route.ts](../../backend/src/app/api/network/odps/route.ts#L111) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body id, name, latitude, longitude, odcId, parentOdpId, ponPort, oltId, portCount, followRoad, status, splitterConfig, splitterRatio, splitterType
- Response: status 200/400/404/500 · key success, error, odp
- Tabel (model Prisma): networkODP
- Side effect: networkODP.update
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+6) · Flutter admin, collector

#### `DELETE /api/network/odps/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/odps/%5Bid%5D/route.ts#L39) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · query id · body id
- Response: status 200/400/404/500 · key success, error, message
- Tabel (model Prisma): networkODP
- Side effect: networkODP.delete
- Konsumen: web app/admin/network/infrastruktur/page.tsx, components/network/SplitterSection.tsx · Flutter —

#### `GET /api/network/odps/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/odps/%5Bid%5D/route.ts#L47) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404 · key error, success, odp, network_olts, network_odcs, parent_odp, _count, child_odps
- Tabel (model Prisma): networkODP
- Konsumen: web app/admin/network/infrastruktur/page.tsx, components/network/SplitterSection.tsx · Flutter —

#### `PUT /api/network/odps/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/odps/%5Bid%5D/route.ts#L34) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body id, name, latitude, longitude, odcId, parentOdpId, ponPort, oltId, portCount, followRoad, status, splitterConfig, splitterRatio, splitterType
- Response: status 200/400/404/500 · key success, error, odp
- Tabel (model Prisma): networkODP
- Side effect: networkODP.update
- Konsumen: web app/admin/network/infrastruktur/page.tsx, components/network/SplitterSection.tsx · Flutter —

#### `DELETE /api/network/olts`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/route.ts#L247) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: query id · body id
- Response: status 200/400/500 · key success, error, message
- Tabel (model Prisma): network_otbs, networkOLT
- Side effect: network_otbs.updateMany, networkOLT.delete
- Konsumen: web app/admin/network/odcs/page.tsx, app/admin/network/odps/page.tsx (+5) · Flutter admin, collector

#### `GET /api/network/olts`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200/500 · key success, olts, hasSnmpWriteCommunity, uptime, _count, olt_onu_status, error, code
- Tabel (model Prisma): networkOLT, oltOnuStatus
- Side effect: — · Integrasi: OLT
- Service: lib/olt/write-community.ts
- Konsumen: web app/admin/network/odcs/page.tsx, app/admin/network/odps/page.tsx (+5) · Flutter admin, collector

#### `POST /api/network/olts`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/route.ts#L82) · Risk **HIGH** · Phase 4 · Temuan R-08
- Auth: permission · Permission: network.edit
- Request: body name, ipAddress, latitude, longitude, status, routerIds, followRoad, vendor, model, firmwareVersion, username, password, snmpCommunity, snmpWriteCommunity, sshEnabled, telnetEnabled, sshPort, telnetPort, snmpPort, webPort, monitoringEnabled
- Response: status 200/400/500 · key success, error, latitude, olt, hasSnmpWriteCommunity, uptime
- Tabel (model Prisma): networkOLT, networkOLTRouter
- Side effect: networkOLT.create, networkOLTRouter.createMany · Integrasi: OLT
- Service: lib/olt/write-community.ts
- Konsumen: web app/admin/network/odcs/page.tsx, app/admin/network/odps/page.tsx (+5) · Flutter admin, collector

#### `PUT /api/network/olts`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/route.ts#L172) · Risk **HIGH** · Phase 4 · Temuan R-08
- Auth: permission · Permission: network.edit
- Request: body id, name, ipAddress, latitude, longitude, status, routerIds, followRoad, vendor, model, firmwareVersion, username, password, snmpCommunity, snmpWriteCommunity, sshEnabled, telnetEnabled, sshPort, telnetPort, snmpPort, webPort
- Response: status 200/400/500 · key success, error, olt, hasSnmpWriteCommunity, uptime
- Tabel (model Prisma): networkOLT, networkOLTRouter
- Side effect: networkOLT.update, networkOLTRouter.deleteMany, networkOLTRouter.createMany · Integrasi: OLT
- Service: lib/olt/write-community.ts
- Konsumen: web app/admin/network/odcs/page.tsx, app/admin/network/odps/page.tsx (+5) · Flutter admin, collector

#### `DELETE /api/network/olts/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/%5Bid%5D/route.ts#L40) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · query id · body id
- Response: status 200/400/500 · key success, error, message
- Tabel (model Prisma): network_otbs, networkOLT
- Side effect: network_otbs.updateMany, networkOLT.delete
- Konsumen: web lib/api/network.ts · Flutter —

#### `GET /api/network/olts/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/%5Bid%5D/route.ts#L47) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404 · key error
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/write-community.ts
- Konsumen: web lib/api/network.ts · Flutter —

#### `PUT /api/network/olts/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/%5Bid%5D/route.ts#L35) · Risk **HIGH** · Phase 4 · Temuan R-08
- Auth: permission · Permission: network.edit
- Request: path [id] · body id, name, ipAddress, latitude, longitude, status, routerIds, followRoad, vendor, model, firmwareVersion, username, password, snmpCommunity, snmpWriteCommunity, sshEnabled, telnetEnabled, sshPort, telnetPort, snmpPort, webPort
- Response: status 200/400/500 · key success, error, olt, hasSnmpWriteCommunity, uptime
- Tabel (model Prisma): networkOLT, networkOLTRouter
- Side effect: networkOLT.update, networkOLTRouter.deleteMany, networkOLTRouter.createMany · Integrasi: OLT
- Service: lib/olt/write-community.ts
- Konsumen: web lib/api/network.ts · Flutter —

#### `POST /api/network/olts/import`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/import/route.ts#L7) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body file (form)
- Response: status 200/400/500 · key success, error, total, imported, failed, results, errors
- Tabel (model Prisma): networkOLT
- Side effect: networkOLT.create
- Konsumen: web app/admin/network/olts/page.tsx · Flutter admin

#### `POST /api/network/olts/status`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/status/route.ts#L6) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.view
- Request: body oltIds
- Response: status 200/500 · key statusMap, error
- Tabel (model Prisma): networkOLT
- Konsumen: web app/admin/network/olts/page.tsx · Flutter —

#### `GET /api/network/olts/template`
- Sumber: [route.ts](../../backend/src/app/api/network/olts/template/route.ts#L5) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200
- Konsumen: web app/admin/network/olts/page.tsx · Flutter admin

#### `GET /api/network/otbs`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query page, limit, search, status, oltId, sortBy, sortOrder
- Response: status 200/500 · key otbs, page, totalPages, error, details
- Tabel (model Prisma): network_otbs
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+5) · Flutter admin, collector

#### `POST /api/network/otbs`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/route.ts#L86) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body name, code, latitude, longitude, address, oltId, portCount, cableType, feederCable, hasSplitter, splitterRatio, coverageRadiusKm, installDate, status, notes, metadata, incomingCableId, spliceTrayCount, totalSpliceCapacity
- Response: status 200/201/400/409/500 · key error, code, details
- Tabel (model Prisma): network_otbs, fiber_cables, network_nodes
- Side effect: network_otbs.create, network_nodes.upsert
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/fiber-cores/page.tsx (+5) · Flutter admin, collector

#### `DELETE /api/network/otbs/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/route.ts#L217) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/409/500 · key message, error, details
- Tabel (model Prisma): network_otbs, network_nodes
- Side effect: network_nodes.deleteMany, network_otbs.delete
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/infrastruktur/page.tsx (+1) · Flutter —

#### `GET /api/network/otbs/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key error, incomingCable, feederCableAssignments, details
- Tabel (model Prisma): network_otbs, fiber_cables, cable_segments, network_joint_closures
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/infrastruktur/page.tsx (+1) · Flutter —

#### `PUT /api/network/otbs/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/route.ts#L104) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body name, code, latitude, longitude, address, oltId, portCount, cableType, feederCable, hasSplitter, splitterRatio, coverageRadiusKm, installDate, status, notes, metadata, incomingCableId, spliceTrayCount, totalSpliceCapacity
- Response: status 200/400/404/409/500 · key error, details
- Tabel (model Prisma): network_otbs
- Side effect: network_otbs.update
- Konsumen: web app/admin/network/diagrams/page.tsx, app/admin/network/infrastruktur/page.tsx (+1) · Flutter —

#### `DELETE /api/network/otbs/[id]/feeder-cables`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/feeder-cables/route.ts#L120) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · query segmentId
- Response: status 200/400/500 · key error, success, details
- Tabel (model Prisma): cable_segments
- Side effect: cable_segments.deleteMany
- Konsumen: web components/network/AddNodePanel.tsx · Flutter admin

#### `GET /api/network/otbs/[id]/feeder-cables`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/feeder-cables/route.ts#L19) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/500 · key error, details
- Tabel (model Prisma): cable_segments, fiber_cables
- Konsumen: web components/network/AddNodePanel.tsx · Flutter admin

#### `POST /api/network/otbs/[id]/feeder-cables`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/feeder-cables/route.ts#L62) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body cableId, portFrom, portTo
- Response: status 200/201/400/404/409/500 · key error, success, segment, details
- Tabel (model Prisma): network_otbs, fiber_cables, cable_segments
- Side effect: cable_segments.create
- Konsumen: web components/network/AddNodePanel.tsx · Flutter admin

#### `DELETE /api/network/otbs/[id]/segments`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/segments/route.ts#L127) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · query segmentId
- Response: status 200/400/404/500 · key error, success, details
- Tabel (model Prisma): cable_segments
- Side effect: cable_segments.delete
- Konsumen: web app/admin/network/diagrams/page.tsx, components/network/AddNodePanel.tsx · Flutter admin

#### `GET /api/network/otbs/[id]/segments`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/segments/route.ts#L22) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key error, details
- Tabel (model Prisma): network_otbs, cable_segments, network_joint_closures
- Konsumen: web app/admin/network/diagrams/page.tsx, components/network/AddNodePanel.tsx · Flutter admin

#### `POST /api/network/otbs/[id]/segments`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/%5Bid%5D/segments/route.ts#L64) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body tubeNumber, jcId, cableId, lengthMeters, status
- Response: status 200/201/400/404/409/500 · key error, toDevice, details
- Tabel (model Prisma): network_otbs, network_joint_closures, fiber_cables, cable_segments
- Side effect: cable_segments.create
- Konsumen: web app/admin/network/diagrams/page.tsx, components/network/AddNodePanel.tsx · Flutter admin

#### `GET /api/network/otbs/stats`
- Sumber: [route.ts](../../backend/src/app/api/network/otbs/stats/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query oltId
- Response: status 200/500 · key total, inactive, maintenance, error, details
- Tabel (model Prisma): network_otbs
- Konsumen: web — · Flutter —

#### `GET /api/network/quality`
- Sumber: [route.ts](../../backend/src/app/api/network/quality/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200/500 · key success, data, error
- Service: server/services/network/topology-health.service.ts
- Konsumen: web app/admin/network/health/page.tsx · Flutter —

#### `DELETE /api/network/routers`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/route.ts#L458) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: query id
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): router
- Side effect: router.delete · Integrasi: FreeRADIUS, Redis
- Service: server/services/radius/freeradius.service.ts, server/services/activity-log.service.ts
- Konsumen: web app/admin/collectors/page.tsx, app/admin/hotspot/agent/page.tsx (+9) · Flutter admin, collector

#### `GET /api/network/routers`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/route.ts#L33) · Risk **LOW** · Phase 2
- Auth: permission · Permission: routers.view, customers.view, vouchers.view, hotspot.view
- Response: status 200/500 · key routers, vpnClients, radiusServerIp, error
- Tabel (model Prisma): router, vpnClient
- Side effect: — · Integrasi: Redis
- Konsumen: web app/admin/collectors/page.tsx, app/admin/hotspot/agent/page.tsx (+9) · Flutter admin, collector

#### `POST /api/network/routers`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/route.ts#L125) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: body name, ipAddress, nasIpAddress, username, password, port, secret, latitude, longitude, vpnClientId, type, authMode
- Response: status 200/400/409/500 · key error, details, success, router
- Tabel (model Prisma): router
- Side effect: router.create · Integrasi: MikroTik, FreeRADIUS, Redis
- Service: server/services/radius/freeradius.service.ts, server/services/activity-log.service.ts
- Konsumen: web app/admin/collectors/page.tsx, app/admin/hotspot/agent/page.tsx (+9) · Flutter admin, collector

#### `PUT /api/network/routers`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/route.ts#L268) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: body id, name, type, authMode, ipAddress, nasIpAddress, nasname, username, password, port, secret, isActive, latitude, longitude, vpnClientId
- Response: status 200/400/404/500 · key error, details, success, router, vpnClientChanged, authModeMigration
- Tabel (model Prisma): router, pppoeUser
- Side effect: router.update · Integrasi: MikroTik, FreeRADIUS, Redis
- Service: server/services/radius/freeradius.service.ts, server/services/activity-log.service.ts, server/services/external-task.service.ts, server/services/mikrotik/ppp-secret.service.ts
- Konsumen: web app/admin/collectors/page.tsx, app/admin/hotspot/agent/page.tsx (+9) · Flutter admin, collector

#### `POST /api/network/routers/[id]/detect-public-ip`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/detect-public-ip/route.ts#L13) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: path [id]
- Response: status 200/404/500 · key error, success, publicIp, message, hint, details
- Tabel (model Prisma): router
- Side effect: — · Integrasi: MikroTik
- Konsumen: web — · Flutter admin

#### `GET /api/network/routers/[id]/interfaces`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/interfaces/route.ts#L17) · Risk **LOW** · Phase 2
- Auth: permission · Permission: routers.view
- Request: path [id]
- Response: status 200/400/404/500/503 · key error, details, success, router, name, ipAddress
- Tabel (model Prisma): router
- Side effect: — · Integrasi: MikroTik
- Konsumen: web — · Flutter admin

#### `GET /api/network/routers/[id]/ping-olt`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/ping-olt/route.ts#L168) · Risk **LOW** · Phase 2
- Auth: permission · Permission: routers.view
- Request: path [id]
- Response: status 200/404/500 · key error, router, name, ipAddress, latitude, longitude, details
- Tabel (model Prisma): router
- Konsumen: web — · Flutter admin

#### `POST /api/network/routers/[id]/ping-olt`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/ping-olt/route.ts#L22) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: path [id] · body oltId, count, size, timeout
- Response: status 200/400/404/500/503 · key error, details, success, router, name, ipAddress
- Tabel (model Prisma): router
- Side effect: — · Integrasi: MikroTik
- Konsumen: web — · Flutter admin

#### `POST /api/network/routers/[id]/setup-isolir`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/setup-isolir/route.ts#L6) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: path [id]
- Response: status 200/404/500 · key error, success, message, script, poolRange, rateLimit, details
- Tabel (model Prisma): router, company, vpnClient
- Side effect: — · Integrasi: MikroTik
- Service: server/services/isolation.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/network/routers/[id]/setup-radius`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/setup-radius/route.ts#L50) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: path [id]
- Response: status 200/404/500 · key error, details
- Tabel (model Prisma): router, vpnClient, radgroupreply
- Side effect: radgroupreply.create · Integrasi: MikroTik, FreeRADIUS
- Konsumen: web app/admin/network/routers/page.tsx · Flutter admin

#### `DELETE /api/network/routers/[id]/uplinks`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/uplinks/route.ts#L171) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: path [id] · query connectionId
- Response: status 200/400/500 · key error, success, message, details
- Tabel (model Prisma): networkOLTRouter
- Side effect: networkOLTRouter.delete
- Konsumen: web — · Flutter admin

#### `GET /api/network/routers/[id]/uplinks`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/uplinks/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: routers.view
- Request: path [id]
- Response: status 200/500 · key error, details
- Tabel (model Prisma): networkOLTRouter
- Konsumen: web — · Flutter admin

#### `POST /api/network/routers/[id]/uplinks`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/uplinks/route.ts#L49) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: path [id] · body oltId, uplinkPort, priority
- Response: status 200/400/404/500 · key error, details
- Tabel (model Prisma): router, networkOLT, networkOLTRouter
- Side effect: networkOLTRouter.create
- Konsumen: web — · Flutter admin

#### `PUT /api/network/routers/[id]/uplinks`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/%5Bid%5D/uplinks/route.ts#L123) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: path [id] · body connectionId, oltId, uplinkPort, priority, isActive
- Response: status 200/400/500 · key error, success, connection, oltId, oltName, uplinkPort, priority, isActive, details
- Tabel (model Prisma): networkOLTRouter
- Side effect: networkOLTRouter.update
- Konsumen: web — · Flutter admin

#### `POST /api/network/routers/status`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/status/route.ts#L6) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.view
- Request: body routerIds
- Response: status 200/400/500 · key error, statusMap
- Tabel (model Prisma): router
- Side effect: — · Integrasi: MikroTik
- Konsumen: web app/admin/network/routers/page.tsx · Flutter admin

#### `POST /api/network/routers/test`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/test/route.ts#L6) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: body ipAddress, username, password, port
- Response: status 200/400 · key error, Username, usedPort, success, message
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/client.ts
- Konsumen: web app/admin/network/routers/page.tsx · Flutter admin

#### `POST /api/network/routers/test-gateway`
- Sumber: [route.ts](../../backend/src/app/api/network/routers/test-gateway/route.ts#L12) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: routers.manage
- Request: body ipAddress
- Response: status 200/400/500 · key success, message, details, latency
- Side effect: — · Integrasi: MikroTik, Shell
- Konsumen: web app/admin/network/routers/page.tsx · Flutter admin

#### `DELETE /api/network/servers`
- Sumber: [route.ts](../../backend/src/app/api/network/servers/route.ts#L115) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: query id
- Response: status 200/400/500 · key success, error, message
- Tabel (model Prisma): networkServer
- Side effect: networkServer.delete
- Konsumen: web — · Flutter admin

#### `GET /api/network/servers`
- Sumber: [route.ts](../../backend/src/app/api/network/servers/route.ts#L5) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200/500 · key success, servers, error
- Tabel (model Prisma): networkServer
- Konsumen: web — · Flutter admin

#### `POST /api/network/servers`
- Sumber: [route.ts](../../backend/src/app/api/network/servers/route.ts#L37) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body name, ipAddress, latitude, longitude, status, routerId
- Response: status 200/400/500 · key success, error, latitude, server
- Tabel (model Prisma): networkServer
- Side effect: networkServer.create
- Konsumen: web — · Flutter admin

#### `PUT /api/network/servers`
- Sumber: [route.ts](../../backend/src/app/api/network/servers/route.ts#L76) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body id, name, ipAddress, latitude, longitude, status, routerId
- Response: status 200/400/500 · key success, error, server
- Tabel (model Prisma): networkServer
- Side effect: networkServer.update
- Konsumen: web — · Flutter admin

#### `GET /api/network/splices`
- Sumber: [route.ts](../../backend/src/app/api/network/splices/route.ts#L9) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query page, limit, deviceType, deviceId, status, spliceType
- Response: status 200/500 · key splices, page, totalPages, error, details
- Tabel (model Prisma): splice_points
- Konsumen: web app/admin/network/splice-points/page.tsx, components/network/SplicePointsSection.tsx · Flutter admin

#### `POST /api/network/splices`
- Sumber: [route.ts](../../backend/src/app/api/network/splices/route.ts#L107) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body action, deviceType, deviceId, trayNumber, incomingCoreId, outgoingCoreId, spliceType, insertionLoss, reflectance, splicedBy, notes, splices
- Response: status 200/201/400/404/409/500 · key error, deviceId, message, splices, details
- Tabel (model Prisma): fiber_cores, splice_points
- Side effect: splice_points.create
- Konsumen: web app/admin/network/splice-points/page.tsx, components/network/SplicePointsSection.tsx · Flutter admin

#### `DELETE /api/network/splices/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/splices/%5Bid%5D/route.ts#L68) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/404/500 · key error, message, releasedCores, details
- Tabel (model Prisma): splice_points, fiber_cores, core_assignment_history
- Side effect: splice_points.delete, fiber_cores.update, core_assignment_history.create
- Konsumen: web app/admin/network/splice-points/page.tsx, components/network/SplicePointsSection.tsx · Flutter —

#### `GET /api/network/splices/[id]`
- Sumber: [route.ts](../../backend/src/app/api/network/splices/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key error, splice, details
- Tabel (model Prisma): splice_points
- Konsumen: web app/admin/network/splice-points/page.tsx, components/network/SplicePointsSection.tsx · Flutter —

#### `GET /api/network/trace`
- Sumber: [route.ts](../../backend/src/app/api/network/trace/route.ts#L306) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query type, coreId, customerId, odpId, portNumber, deviceType, deviceId, direction
- Response: status 200/400/404/500 · key error, customer, name, username, odp, hierarchyLevel, splitterType, splitterRatio, portCount, JOINT_CLOSURE, details
- Tabel (model Prisma): odpCustomerAssignment, networkODP, splice_points, fiber_cores, network_otbs, network_joint_closures, networkODC
- Konsumen: web app/admin/network/trace/page.tsx · Flutter admin

#### `DELETE /api/network/vpn-client`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-client/route.ts#L596) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: query id
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): vpnClient, vpnServer
- Side effect: vpnClient.delete · Integrasi: MikroTik
- Service: server/services/mikrotik/client.ts
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `GET /api/network/vpn-client`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-client/route.ts#L109) · Risk **LOW** · Phase 2
- Auth: permission · Permission: vpn.view
- Response: status 200/500 · key clients, vpnServers, error, radiusServerIp
- Tabel (model Prisma): vpnClient, vpnServer, router
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `PATCH /api/network/vpn-client`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-client/route.ts#L502) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body id, vpnIp
- Response: status 200/400/404/409/500 · key error, success, client, newIp
- Tabel (model Prisma): vpnClient
- Side effect: vpnClient.update · Integrasi: MikroTik
- Service: server/services/mikrotik/client.ts
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `POST /api/network/vpn-client`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-client/route.ts#L176) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body name, description, vpnServerId, vpnType, customVpnIp
- Response: status 200/400/404/409/500 · key error
- Tabel (model Prisma): vpnServer, vpnClient, router
- Side effect: vpnClient.create, router.update, router.create · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/client.ts
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `PUT /api/network/vpn-client`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-client/route.ts#L561) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body id, isRadiusServer
- Response: status 200/400/500 · key error, success, client
- Tabel (model Prisma): vpnClient
- Side effect: vpnClient.updateMany, vpnClient.update
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `POST /api/network/vpn-routing`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-routing/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body host, port, username, password, script
- Response: status 200/400/422/500 · key success, message, username, output
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/network/vpn-client/page.tsx · Flutter admin

#### `DELETE /api/network/vpn-server`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/route.ts#L152) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: query id
- Response: status 200/400/500 · key error, success
- Tabel (model Prisma): vpnServer
- Side effect: vpnServer.delete
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `GET /api/network/vpn-server`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/route.ts#L21) · Risk **LOW** · Phase 2
- Auth: permission · Permission: vpn.view
- Response: status 200/500 · key servers, error
- Tabel (model Prisma): vpnServer
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `POST /api/network/vpn-server`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/route.ts#L67) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: vpn.manage
- Response: status 200/500 · key server, error
- Tabel (model Prisma): vpnServer
- Side effect: vpnServer.create
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `PUT /api/network/vpn-server`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/route.ts#L106) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: vpn.manage
- Response: status 200/500 · key server, error
- Tabel (model Prisma): vpnServer
- Side effect: vpnServer.update
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin, collector

#### `POST /api/network/vpn-server/l2tp-control`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/l2tp-control/route.ts#L12) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body action, host, username, password, port, //, l2tpUsername, l2tpPassword, vpnSubnet, "10.20.30.0/24")
- Response: status 200/400/401/500 · key success, message, host, l2tpUsername, start, restart, enable, logs, action, error, output, errorOutput
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin

#### `POST /api/network/vpn-server/pptp-control`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/pptp-control/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body action, host, username, password, port, vpnServerIp, pptpUsername, pptpPassword
- Response: status 200/400/401/500 · key success, message, host, pptpUsername, start, restart, action, error, output, errorOutput
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin

#### `POST /api/network/vpn-server/setup`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/setup/route.ts#L58) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body host, username, password, apiPort, subnet, name, serverId
- Response: status 200
- Tabel (model Prisma): vpnServer
- Side effect: vpnServer.update, vpnServer.create · Integrasi: MikroTik
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin

#### `POST /api/network/vpn-server/sstp-control`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/sstp-control/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body action, host, username, password, port, vpnServerIp, sstpUsername, sstpPassword
- Response: status 200/400/401/500 · key success, message, host, sstpUsername, start, restart, action, error, output, errorOutput
- Side effect: — · Integrasi: Shell
- Konsumen: web — · Flutter admin

#### `POST /api/network/vpn-server/test`
- Sumber: [route.ts](../../backend/src/app/api/network/vpn-server/test/route.ts#L6) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body host, username, password, apiPort
- Response: status 200 · key success, message
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/client.ts
- Konsumen: web app/admin/network/vpn-server/page.tsx · Flutter admin

#### `GET /api/network/vps-info`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-info/route.ts#L17) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200 · key vpsIp
- Konsumen: web — · Flutter —

#### `GET /api/network/vps-l2tp-info`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-l2tp-info/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Response: status 200 · key installed, message
- Konsumen: web app/admin/network/vpn-client/page.tsx · Flutter admin

#### `GET /api/network/vps-l2tp-peer`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-l2tp-peer/route.ts#L81) · Risk **LOW** · Phase 2
- Auth: permission · Permission: vpn.view
- Response: status 200 · key installed, message, peers
- Konsumen: web app/admin/network/vpn-client/page.tsx · Flutter admin

#### `PATCH /api/network/vps-l2tp-peer`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-l2tp-peer/route.ts#L284) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body poolStart, poolEnd, gateway
- Response: status 200/400 · key error, success, poolStart, poolEnd, gateway
- Tabel (model Prisma): vpnServer
- Side effect: vpnServer.updateMany · Integrasi: FreeRADIUS, Shell
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web app/admin/network/vpn-client/page.tsx · Flutter admin

#### `POST /api/network/vps-l2tp-peer`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-l2tp-peer/route.ts#L112) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body action, label, username, localNetworks
- Response: status 200/400 · key error, success, username, vpnIp, routerosScript
- Tabel (model Prisma): vpnServer, vpnClient
- Side effect: vpnServer.create, vpnClient.upsert · Integrasi: MikroTik, Shell, Filesystem
- Konsumen: web app/admin/network/vpn-client/page.tsx · Flutter admin

#### `GET /api/network/vps-wg-peer`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-wg-peer/route.ts#L295) · Risk **HIGH** · Phase 2
- Auth: permission · Permission: vpn.view
- Response: status 200 · key installed, message, peers
- Side effect: — · Integrasi: Shell
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin

#### `PATCH /api/network/vps-wg-peer`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-wg-peer/route.ts#L492) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body poolStart, poolEnd, gatewayIp
- Response: status 200/400 · key error, success, poolStart, poolEnd, gatewayIp, subnet
- Tabel (model Prisma): vpnServer
- Side effect: vpnServer.updateMany · Integrasi: FreeRADIUS, Shell
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin

#### `POST /api/network/vps-wg-peer`
- Sumber: [route.ts](../../backend/src/app/api/network/vps-wg-peer/route.ts#L339) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: vpn.manage
- Request: body action, nasName, publicKey, localNetworks
- Response: status 200/400 · key error, success
- Tabel (model Prisma): vpnClient, vpnServer
- Side effect: vpnServer.create, vpnClient.upsert · Integrasi: Shell
- Konsumen: web app/admin/network/vpn-client/page.tsx, app/admin/network/vpn-server/page.tsx · Flutter admin

### notifications

#### `DELETE /api/notifications`
- Sumber: [route.ts](../../backend/src/app/api/notifications/route.ts#L83) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: notifications.manage
- Request: query id, ids
- Response: status 200
- Tabel (model Prisma): notification
- Side effect: notification.deleteMany, notification.delete
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/notifications/page.tsx (+1) · Flutter admin

#### `GET /api/notifications`
- Sumber: [route.ts](../../backend/src/app/api/notifications/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: notifications.view
- Request: query unreadOnly, type, limit, since
- Response: status 200
- Tabel (model Prisma): notification
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/notifications/page.tsx (+1) · Flutter admin

#### `PUT /api/notifications`
- Sumber: [route.ts](../../backend/src/app/api/notifications/route.ts#L52) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: notifications.manage
- Request: body notificationIds, markAll
- Response: status 200
- Tabel (model Prisma): notification
- Side effect: notification.updateMany
- Konsumen: web app/admin/AdminClientLayout.tsx, app/admin/notifications/page.tsx (+1) · Flutter admin

#### `POST /api/notifications/generate`
- Sumber: [route.ts](../../backend/src/app/api/notifications/generate/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: notifications.manage
- Request: body type
- Response: status 200/500 · key success, message, count, error
- Service: server/services/notifications/dispatcher.service.ts
- Konsumen: web — · Flutter —

### olt

#### `GET /api/olt/[id]`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id] · query onuStatus
- Response: status 200/404/500 · key error, details
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/write-community.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `PUT /api/olt/[id]`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/route.ts#L81) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body vendor, model, firmwareVersion, snmpEnabled, snmpCommunity, snmpWriteCommunity, snmpPort, telnetEnabled, telnetPort, webPort, sshEnabled, sshPort, username, password, monitoringEnabled, pollingInterval, routerIds
- Response: status 200/500 · key success, olt, hasSnmpWriteCommunity, uptime, error, details
- Tabel (model Prisma): networkOLT, networkOLTRouter
- Side effect: networkOLT.update, networkOLTRouter.deleteMany, networkOLTRouter.createMany · Integrasi: OLT
- Service: lib/olt/write-community.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `GET /api/olt/[id]/chassis`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/chassis/route.ts#L326) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key error, success, vendor, model, source, chassis, rack
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/telnet.ts, lib/olt/snmp.ts, lib/olt/rack.ts, lib/olt/zte-chassis.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `GET /api/olt/[id]/onus/[onuId]/assign`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/%5BonuId%5D/assign/route.ts#L43) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id], [onuId] · query q
- Response: status 200/404/500 · key error, success, currentCustomer, customers
- Tabel (model Prisma): oltOnuStatus, pppoeUser
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `POST /api/olt/[id]/onus/[onuId]/assign`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/%5BonuId%5D/assign/route.ts#L84) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id], [onuId] · body customerId
- Response: status 200/404/500 · key error, success, onu
- Tabel (model Prisma): oltOnuStatus, pppoeUser, oltMonitoringLog
- Side effect: oltOnuStatus.update, oltMonitoringLog.create
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `POST /api/olt/[id]/onus/[onuId]/config`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/%5BonuId%5D/config/route.ts#L28) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id], [onuId] · body name, description, commit
- Response: status 200/400/404/500 · key error, success, dryRun, interfaceName, message, output
- Tabel (model Prisma): networkOLT, oltOnuStatus, oltMonitoringLog
- Side effect: oltMonitoringLog.create, oltOnuStatus.update · Integrasi: OLT
- Service: lib/olt/telnet.ts, lib/olt/hioso-telnet.ts, lib/olt/vendors/hioso.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `DELETE /api/olt/[id]/onus/[onuId]/delete`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/%5BonuId%5D/delete/route.ts#L82) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id], [onuId]
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): networkOLT, oltOnuStatus, oltMonitoringLog
- Side effect: oltOnuStatus.delete, oltMonitoringLog.create, oltOnuStatus.update · Integrasi: OLT
- Service: lib/olt/telnet.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `GET /api/olt/[id]/onus/[onuId]/detail`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/%5BonuId%5D/detail/route.ts#L176) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id], [onuId]
- Response: status 200/404/500 · key error, success, onu, bandwidthUp, bandwidthDown
- Tabel (model Prisma): networkOLT, oltOnuStatus
- Side effect: — · Integrasi: OLT
- Service: lib/olt/telnet.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `POST /api/olt/[id]/onus/[onuId]/reboot`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/%5BonuId%5D/reboot/route.ts#L10) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id], [onuId]
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): networkOLT, oltOnuStatus, oltMonitoringLog
- Side effect: oltMonitoringLog.create · Integrasi: OLT
- Service: lib/olt/telnet.ts, lib/olt/onu-reboot.ts, lib/olt/vendors/hioso.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `POST /api/olt/[id]/onus/batch-reboot`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/batch-reboot/route.ts#L10) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body onuIds
- Response: status 200/400/404/500 · key error, success, results, total
- Tabel (model Prisma): networkOLT, oltOnuStatus, oltMonitoringLog
- Side effect: oltMonitoringLog.create · Integrasi: OLT
- Service: lib/olt/telnet.ts, lib/olt/onu-reboot.ts, lib/olt/vendors/hioso.ts
- Konsumen: web — · Flutter admin

#### `GET /api/olt/[id]/onus/register`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/register/route.ts#L324) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id] · query frame, slot, port, onuId, serialNumber
- Response: status 200/400/404/422/500 · key error, success, vendor, metadata, tcontProfiles, suggestedOnuId
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/telnet.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `POST /api/olt/[id]/onus/register`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/onus/register/route.ts#L435) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body frame, slot, port, onuId, serialNumber, onuType, vlan, description, serviceTemplate, //, trafficProfile, primaryVlan, secondaryVlan, mgmtVlan, internetVlan, voipVlan, vlanProfile, pppoeUsername, pppoePassword, enableDualSsid, ssid1Name, ssid1Password, ssid1Auth, ssid2Name, ssid2Password, ssid2Auth, enableTr069, tr069Vlan, acsUrl, acsUsername, acsPassword, enableFirewall, firewallLevel, enableSecurityMgmt, srvProfileId
- Response: status 200/400/404/422/500 · key error, port, success, message, vendor, onuInterface
- Tabel (model Prisma): networkOLT, oltOnuStatus
- Side effect: oltOnuStatus.updateMany · Integrasi: OLT, GenieACS
- Service: lib/olt/telnet.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `GET /api/olt/[id]/pon-optical`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/pon-optical/route.ts#L9) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id] · query slot, port
- Response: status 200/400/404/500/502 · key error, success, fields
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/telnet.ts, lib/olt/hioso-telnet.ts, lib/olt/zte-chassis.ts
- Konsumen: web app/admin/olt/[id]/PonOptical.tsx · Flutter —

#### `GET /api/olt/[id]/rack`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/rack/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id]
- Response: status 200/404/500 · key error, success, rack
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/rack.ts
- Konsumen: web app/admin/olt/[id]/StandaloneRack.tsx · Flutter —

#### `POST /api/olt/[id]/sync`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/sync/route.ts#L6) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/202/404/500 · key error, success, background, message
- Tabel (model Prisma): networkOLT, oltMonitoringLog
- Side effect: oltMonitoringLog.create · Integrasi: OLT
- Service: lib/olt/poller.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `GET /api/olt/[id]/uplink`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/uplink/route.ts#L409) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: path [id] · query port, tab
- Response: status 200/400/404/500/503 · key error, success, port, data
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/telnet.ts, lib/olt/snmp.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `POST /api/olt/[id]/uplink`
- Sumber: [route.ts](../../backend/src/app/api/olt/%5Bid%5D/uplink/route.ts#L537) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id] · body port, action, vlanId, mode, description
- Response: status 200/400/404/500/503 · key error, success, port, detail
- Tabel (model Prisma): networkOLT
- Side effect: — · Integrasi: OLT
- Service: lib/olt/telnet.ts
- Konsumen: web app/admin/olt/[id]/page.tsx · Flutter admin

#### `GET /api/olt/alerts`
- Sumber: [route.ts](../../backend/src/app/api/olt/alerts/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query resolved, severity, type, oltId, limit
- Response: status 200/500 · key success, alerts, error, details
- Tabel (model Prisma): oltAlert
- Konsumen: web app/admin/olt/alerts/page.tsx · Flutter admin

#### `DELETE /api/olt/alerts/[id]`
- Sumber: [route.ts](../../backend/src/app/api/olt/alerts/%5Bid%5D/route.ts#L39) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/500 · key success, error, details
- Tabel (model Prisma): oltAlert
- Side effect: oltAlert.delete
- Konsumen: web app/admin/olt/alerts/page.tsx · Flutter admin

#### `PUT /api/olt/alerts/[id]`
- Sumber: [route.ts](../../backend/src/app/api/olt/alerts/%5Bid%5D/route.ts#L6) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: network.edit
- Request: path [id]
- Response: status 200/404/500 · key error, success, alert, details
- Tabel (model Prisma): oltAlert
- Side effect: oltAlert.update
- Konsumen: web app/admin/olt/alerts/page.tsx · Flutter admin

#### `GET /api/olt/metrics`
- Sumber: [route.ts](../../backend/src/app/api/olt/metrics/route.ts#L6) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query oltId, hours, limit
- Response: status 200/400/500 · key error, success, metrics, uptime, rxBytes, txBytes, rxErrors, txErrors, details
- Tabel (model Prisma): oltPerformanceMetric
- Konsumen: web — · Flutter admin

#### `GET /api/olt/monitoring`
- Sumber: [route.ts](../../backend/src/app/api/olt/monitoring/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: network.view
- Request: query search, status
- Response: status 200/500 · key success, olts, uptime, unresolvedAlerts, error, details
- Tabel (model Prisma): networkOLT
- Konsumen: web app/admin/olt/monitoring/page.tsx · Flutter admin

#### `POST /api/olt/monitoring`
- Sumber: [route.ts](../../backend/src/app/api/olt/monitoring/route.ts#L54) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body oltId
- Response: status 200/400/404/500 · key error, success, result, details
- Tabel (model Prisma): networkOLT, oltMonitoringLog
- Side effect: oltMonitoringLog.create · Integrasi: OLT
- Service: lib/olt/poller.ts
- Konsumen: web app/admin/olt/monitoring/page.tsx · Flutter admin

#### `POST /api/olt/test-connection`
- Sumber: [route.ts](../../backend/src/app/api/olt/test-connection/route.ts#L38) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body oltId, protocol, ipAddress, username, password, snmpCommunity, sshPort, telnetPort, snmpPort, sshEnabled, telnetEnabled, vendor, webPort
- Response: status 200/400/404/500 · key error, ssh, success, results, details
- Tabel (model Prisma): networkOLT
- Side effect: networkOLT.update · Integrasi: OLT
- Service: lib/olt/snmp.ts, lib/olt/scan.ts, lib/olt/ssh.ts, lib/olt/telnet.ts, lib/olt/hioso-telnet.ts, lib/olt/hioso-web.ts
- Konsumen: web app/admin/network/olts/page.tsx, app/admin/olt/[id]/page.tsx · Flutter admin

### pay

#### `GET /api/pay/[token]`
- Sumber: [route.ts](../../backend/src/app/api/pay/%5Btoken%5D/route.ts#L4) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: path [token]
- Response: status 200/400/404/500 · key success, error
- Tabel (model Prisma): invoice, manualPayment
- Konsumen: web app/pay-manual/[token]/page.tsx · Flutter —

#### `GET /api/pay/manual`
- Sumber: [route.ts](../../backend/src/app/api/pay/manual/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query token
- Response: status 200/400/404/500 · key success, error, isPaid
- Tabel (model Prisma): invoice, company, manualPayment
- Konsumen: web app/pay-manual/page.tsx · Flutter —

### payment

#### `GET /api/payment/check-order`
- Sumber: [route.ts](../../backend/src/app/api/payment/check-order/route.ts#L34) · Risk **HIGH** · Phase 3 · Temuan R-19
- Auth: tidak terdeteksi
- Request: query orderId
- Response: status 200/400/404/500 · key error, success, type, status, orderId
- Tabel (model Prisma): agentDeposit, invoice, webhookLog
- Konsumen: web app/payment/failed/page.tsx, app/payment/pending/page.tsx (+1) · Flutter —

#### `GET /api/payment/create`
- Sumber: [route.ts](../../backend/src/app/api/payment/create/route.ts#L50) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/405 · key error
- Konsumen: web app/evoucher/pay/[token]/page.tsx, app/isolated/page.tsx (+1) · Flutter customer

#### `POST /api/payment/create`
- Sumber: [route.ts](../../backend/src/app/api/payment/create/route.ts#L62) · Risk **HIGH** · Phase 7
- Auth: webhook-signature
- Request: body invoiceId, orderNumber, amount, gateway, type, paymentMethod, paymentToken
- Response: status 200/400/403/404/409/429/500 · key error, details, success, paymentId, orderId, snapToken
- Tabel (model Prisma): voucherOrder, invoice, payment, webhookLog, paymentGateway, company
- Side effect: payment.create, webhookLog.create · Integrasi: PaymentGateway
- Service: server/services/payment/midtrans.service.ts, server/services/payment/xendit.service.ts, server/services/payment/duitku.service.ts, server/services/payment/tripay.service.ts, server/services/payment/payment-attempt.service.ts, server/services/payment/qris-own.service.ts, server/services/notifications/voucher-order-notify.service.ts
- Konsumen: web app/evoucher/pay/[token]/page.tsx, app/isolated/page.tsx (+1) · Flutter customer

#### `GET /api/payment/duitku-methods`
- Sumber: [route.ts](../../backend/src/app/api/payment/duitku-methods/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: webhook-signature
- Request: query amount
- Response: status 200 · key methods
- Tabel (model Prisma): paymentGateway
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/pay/[token]/page.tsx · Flutter —

#### `GET /api/payment/qris-notify`
- Sumber: [route.ts](../../backend/src/app/api/payment/qris-notify/route.ts#L90) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200 · key ok, message
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

#### `POST /api/payment/qris-notify`
- Sumber: [route.ts](../../backend/src/app/api/payment/qris-notify/route.ts#L97) · Risk **HIGH** · Phase 7
- Auth: webhook-signature
- Request: body device_key, source_app, raw_text, nonce, signature, amount, timestamp, test
- Response: status 200/400/401/429/500 · key error, success, message, ignored, reason, paid, invoiceId, amount, paidAt
- Tabel (model Prisma): company, qrisPending, webhookLog
- Side effect: qrisPending.updateMany, webhookLog.create · Integrasi: PaymentGateway
- Service: server/services/payment/order-settlement.service.ts
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

#### `GET /api/payment/qris-status`
- Sumber: [route.ts](../../backend/src/app/api/payment/qris-status/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query orderId, invoiceId
- Response: status 200/400/404/500 · key error
- Tabel (model Prisma): qrisPending
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/pay/qris/[orderId]/page.tsx · Flutter customer

#### `POST /api/payment/qris-test`
- Sumber: [route.ts](../../backend/src/app/api/payment/qris-test/route.ts#L12) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: settings.payment
- Request: body orderId, uniqueAmount, sourceApp
- Response: status 200/400/404/500 · key error, success, expiredAt, message, invoiceId, amount, paidAt, details
- Tabel (model Prisma): qrisPending
- Side effect: qrisPending.updateMany · Integrasi: PaymentGateway
- Service: server/services/payment/order-settlement.service.ts
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

#### `GET /api/payment/webhook`
- Sumber: [route.ts](../../backend/src/app/api/payment/webhook/route.ts#L24) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query order_id
- Response: status 200
- Tabel (model Prisma): company
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter —

#### `POST /api/payment/webhook`
- Sumber: [route.ts](../../backend/src/app/api/payment/webhook/route.ts#L49) · Risk **CRITICAL** · Phase 7 · Temuan R-02
- Auth: webhook-signature
- Request: body event, data, paid_at
- Response: status 200/400/401/500 · key error, success, gateway, orderId, details
- Tabel (model Prisma): paymentGateway, webhookLog
- Side effect: webhookLog.update, webhookLog.create · Integrasi: PaymentGateway
- Service: server/services/payment/order-settlement.service.ts, server/services/monitoring.service.ts
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter —

### payment-gateway

#### `GET /api/payment-gateway/config`
- Sumber: [route.ts](../../backend/src/app/api/payment-gateway/config/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.payment
- Response: status 200/500 · key error
- Tabel (model Prisma): paymentGateway
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

#### `POST /api/payment-gateway/config`
- Sumber: [route.ts](../../backend/src/app/api/payment-gateway/config/route.ts#L45) · Risk **MEDIUM** · Phase 7
- Auth: permission · Permission: settings.payment
- Request: body provider, ...data
- Response: status 200/400/500 · key error
- Tabel (model Prisma): paymentGateway
- Side effect: paymentGateway.update, paymentGateway.create
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

#### `GET /api/payment-gateway/qris-mandiri`
- Sumber: [route.ts](../../backend/src/app/api/payment-gateway/qris-mandiri/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.payment
- Response: status 200/500 · key qrisEnabled, qrisStaticCode, qrisMerchantName, qrisDeviceKey, qrisUniqueMin, qrisUniqueMax, error
- Tabel (model Prisma): company
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

#### `POST /api/payment-gateway/qris-mandiri`
- Sumber: [route.ts](../../backend/src/app/api/payment-gateway/qris-mandiri/route.ts#L61) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: settings.payment
- Request: body qrisEnabled, qrisStaticCode, qrisMerchantName, qrisDeviceKey, qrisUniqueMin, qrisUniqueMax, generateSecret, qrisDeviceSecret
- Response: status 200/400/404/500 · key error, success, message, qrisDeviceKey, qrisDeviceSecret
- Tabel (model Prisma): company
- Side effect: company.update · Integrasi: PaymentGateway
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

#### `GET /api/payment-gateway/qris-mandiri/unmatched`
- Sumber: [route.ts](../../backend/src/app/api/payment-gateway/qris-mandiri/unmatched/route.ts#L18) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.payment
- Response: status 200/500 · key items, error
- Tabel (model Prisma): webhookLog, qrisPending, invoice
- Side effect: — · Integrasi: PaymentGateway
- Konsumen: web components/admin/QrisUnmatchedPanel.tsx · Flutter —

#### `POST /api/payment-gateway/qris-mandiri/unmatched/[id]`
- Sumber: [route.ts](../../backend/src/app/api/payment-gateway/qris-mandiri/unmatched/%5Bid%5D/route.ts#L19) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: settings.payment
- Request: path [id] · body action, pendingId
- Response: status 200/400/404/409/500 · key error, success
- Tabel (model Prisma): webhookLog, qrisPending
- Side effect: webhookLog.updateMany, qrisPending.updateMany, webhookLog.update · Integrasi: PaymentGateway
- Service: server/services/payment/order-settlement.service.ts
- Konsumen: web components/admin/QrisUnmatchedPanel.tsx · Flutter —

#### `GET /api/payment-gateway/webhook-logs`
- Sumber: [route.ts](../../backend/src/app/api/payment-gateway/webhook-logs/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.payment
- Request: query page, limit, gateway, orderId, status, success
- Response: status 200/500 · key logs, limit, totalPages, error
- Tabel (model Prisma): webhookLog
- Konsumen: web app/admin/payment-gateway/page.tsx · Flutter admin

### permissions

#### `GET /api/permissions`
- Sumber: [route.ts](../../backend/src/app/api/permissions/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: users.permissions
- Response: status 200/500 · key success, permissions, error
- Konsumen: web app/admin/management/page.tsx · Flutter admin

#### `GET /api/permissions/role-templates`
- Sumber: [route.ts](../../backend/src/app/api/permissions/role-templates/route.ts#L10) · Risk **LOW** · Phase 3
- Auth: permission · Permission: users.permissions
- Response: status 200/500 · key success, templates, error
- Tabel (model Prisma): rolePermission
- Konsumen: web app/admin/management/page.tsx · Flutter admin

#### `GET /api/permissions/role/[role]`
- Sumber: [route.ts](../../backend/src/app/api/permissions/role/%5Brole%5D/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: path [role]
- Response: status 200/400/500 · key success, error, role, permissions
- Konsumen: web — · Flutter —

### pppoe

#### `GET /api/pppoe/approvals`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/approvals/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200
- Tabel (model Prisma): pppoeUser
- Konsumen: web app/admin/pppoe/approvals/page.tsx · Flutter admin

#### `POST /api/pppoe/approvals`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/approvals/route.ts#L42) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body userId, action, reason
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts
- Konsumen: web app/admin/pppoe/approvals/page.tsx · Flutter admin

#### `DELETE /api/pppoe/areas`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/areas/route.ts#L155) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.delete
- Request: query id
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): pppoeArea
- Side effect: pppoeArea.delete · Integrasi: Redis
- Service: server/services/activity-log.service.ts
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+4) · Flutter admin, collector

#### `GET /api/pppoe/areas`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/areas/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200/500 · key areas, error
- Tabel (model Prisma): pppoeArea
- Side effect: — · Integrasi: Redis
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+4) · Flutter admin, collector

#### `POST /api/pppoe/areas`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/areas/route.ts#L42) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body name, description, isActive
- Response: status 200/400/500 · key error, area
- Tabel (model Prisma): pppoeArea
- Side effect: pppoeArea.create · Integrasi: Redis
- Service: server/services/activity-log.service.ts
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+4) · Flutter admin, collector

#### `PUT /api/pppoe/areas`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/areas/route.ts#L92) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body id, name, description, isActive
- Response: status 200/400/404/500 · key error, area
- Tabel (model Prisma): pppoeArea
- Side effect: pppoeArea.update · Integrasi: Redis
- Service: server/services/activity-log.service.ts
- Konsumen: web app/admin/collectors/page.tsx, app/admin/management/page.tsx (+4) · Flutter admin, collector

#### `DELETE /api/pppoe/customers`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/customers/route.ts#L195) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.delete
- Request: query id
- Response: status 200/400/404/500 · key error, success
- Konsumen: web — · Flutter —

#### `GET /api/pppoe/customers`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/customers/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query search, status, id, session
- Response: status 200/404/500 · key error, customer, customers
- Konsumen: web — · Flutter —

#### `POST /api/pppoe/customers`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/customers/route.ts#L105) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.create
- Request: body name, phone, email, address, idCardNumber, customerId, areaId
- Response: status 200/201/400/409/500 · key error, success, customer
- Tabel (model Prisma): company
- Konsumen: web — · Flutter —

#### `PUT /api/pppoe/customers`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/customers/route.ts#L156) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body id, name, phone, email, address, idCardNumber, isActive, areaId
- Response: status 200/400/404/409/500 · key error, success, customer
- Konsumen: web — · Flutter —

#### `GET /api/pppoe/customers/bulk`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/customers/bulk/route.ts#L32) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query type, format
- Response: status 200/400 · key error
- Konsumen: web — · Flutter —

#### `POST /api/pppoe/customers/bulk`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/customers/bulk/route.ts#L95) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body file (form)
- Response: status 200/400/500 · key error, success, results
- Tabel (model Prisma): company
- Konsumen: web — · Flutter —

#### `GET /api/pppoe/customers/export`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/customers/export/route.ts#L8) · Risk **HIGH** · Phase 3 · Temuan R-09
- Auth: nextauth
- Request: query page, limit
- Response: status 200/429/500 · key error
- Konsumen: web — · Flutter —

#### `GET /api/pppoe/installers`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/installers/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query active
- Response: status 200/500 · key installers, error
- Tabel (model Prisma): installer, pppoeUser
- Konsumen: web app/admin/pppoe/installers/page.tsx, components/InstallerFilter.tsx (+1) · Flutter admin

#### `POST /api/pppoe/installers`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/installers/route.ts#L46) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body name, isActive
- Response: status 200/201/400/409/500 · key error, installer, customerCount
- Tabel (model Prisma): installer
- Side effect: installer.create
- Service: server/services/activity-log.service.ts
- Konsumen: web app/admin/pppoe/installers/page.tsx, components/InstallerFilter.tsx (+1) · Flutter admin

#### `PATCH /api/pppoe/installers/[id]`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/installers/%5Bid%5D/route.ts#L11) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: path [id] · body name, isActive
- Response: status 200/400/404/409/500 · key error, installer, customerCount
- Tabel (model Prisma): installer
- Side effect: installer.update
- Service: server/services/activity-log.service.ts
- Konsumen: web lib/api/installers.ts · Flutter admin

#### `GET /api/pppoe/installers/import-technicians`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/installers/import-technicians/route.ts#L13) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200 · key count
- Tabel (model Prisma): pppoeUser
- Konsumen: web lib/api/installers.ts · Flutter admin

#### `POST /api/pppoe/installers/import-technicians`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/installers/import-technicians/route.ts#L23) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.edit
- Response: status 200/500 · key assigned, error
- Tabel (model Prisma): pppoeUser
- Side effect: pppoeUser.updateMany
- Service: server/services/activity-log.service.ts, server/services/installer.service.ts
- Konsumen: web lib/api/installers.ts · Flutter admin

#### `DELETE /api/pppoe/profiles`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/route.ts#L348) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.delete
- Request: query id
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): pppoeProfile, pppoeUser, registrationRequest, radgroupreply
- Side effect: radgroupreply.deleteMany, pppoeProfile.delete · Integrasi: FreeRADIUS, Redis
- Konsumen: web app/admin/pppoe/profiles/page.tsx, app/admin/pppoe/users/page.tsx (+1) · Flutter admin, collector

#### `GET /api/pppoe/profiles`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200/500 · key profiles, count, error
- Tabel (model Prisma): pppoeProfile
- Side effect: — · Integrasi: Redis
- Konsumen: web app/admin/pppoe/profiles/page.tsx, app/admin/pppoe/users/page.tsx (+1) · Flutter admin, collector

#### `POST /api/pppoe/profiles`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/route.ts#L45) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body name, description, groupName, mikrotikProfileName, ipPoolName, radiusPoolName, price, downloadSpeed, uploadSpeed, rateLimit, validityValue, validityUnit, sharedUser, hpp, ppnActive, ppnRate, hiddenFromPublic
- Response: status 200/201/400/500 · key error, success, profile, syncedToRadius
- Tabel (model Prisma): pppoeProfile, radgroupreply, radgroupcheck
- Side effect: pppoeProfile.create, radgroupreply.createMany, radgroupcheck.create, pppoeProfile.update · Integrasi: MikroTik, FreeRADIUS, Redis
- Konsumen: web app/admin/pppoe/profiles/page.tsx, app/admin/pppoe/users/page.tsx (+1) · Flutter admin, collector

#### `PUT /api/pppoe/profiles`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/route.ts#L163) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body id, name, description, groupName, mikrotikProfileName, ipPoolName, radiusPoolName, price, downloadSpeed, uploadSpeed, rateLimit, validityValue, validityUnit, sharedUser, isActive, hiddenFromPublic, hpp, ppnActive, ppnRate
- Response: status 200/400/404/500 · key error, success, profile
- Tabel (model Prisma): pppoeProfile, radgroupreply, radgroupcheck, pppoeUser, radacct, router
- Side effect: pppoeProfile.update, radgroupreply.deleteMany, radgroupcheck.deleteMany, radgroupreply.createMany, radgroupcheck.create · Integrasi: MikroTik, FreeRADIUS, Redis
- Service: server/services/mikrotik/rate-limit.ts
- Konsumen: web app/admin/pppoe/profiles/page.tsx, app/admin/pppoe/users/page.tsx (+1) · Flutter admin, collector

#### `GET /api/pppoe/profiles/sync-mikrotik`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/sync-mikrotik/route.ts#L30) · Risk **LOW** · Phase 3
- Auth: permission · Permission: network.view, customers.view
- Response: status 200/500 · key routers, error
- Tabel (model Prisma): router
- Konsumen: web app/admin/pppoe/profiles/page.tsx, app/admin/pppoe/registrations/page.tsx (+1) · Flutter admin

#### `POST /api/pppoe/profiles/sync-mikrotik`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/sync-mikrotik/route.ts#L150) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body id, routerIds, routerId, ipPoolName, localAddress, poolRanges
- Response: status 200/400/404/500 · key error
- Tabel (model Prisma): pppoeProfile, router
- Side effect: pppoeProfile.update · Integrasi: MikroTik
- Konsumen: web app/admin/pppoe/profiles/page.tsx, app/admin/pppoe/registrations/page.tsx (+1) · Flutter admin

#### `PUT /api/pppoe/profiles/sync-mikrotik`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/sync-mikrotik/route.ts#L51) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: network.edit
- Request: body routerId
- Response: status 200/404/500 · key error, success, host, routerName, results
- Tabel (model Prisma): router
- Side effect: — · Integrasi: MikroTik
- Konsumen: web app/admin/pppoe/profiles/page.tsx, app/admin/pppoe/registrations/page.tsx (+1) · Flutter admin

#### `POST /api/pppoe/profiles/sync-radius`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/profiles/sync-radius/route.ts#L7) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body id
- Response: status 200/404/500 · key error, success, message, synced
- Tabel (model Prisma): pppoeProfile, radgroupreply, radgroupcheck · raw SQL
- Side effect: radgroupreply.update, radgroupreply.create, radgroupreply.deleteMany, radgroupcheck.delete, radgroupcheck.update, radgroupcheck.create, pppoeProfile.update · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `DELETE /api/pppoe/users`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/route.ts#L94) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.delete
- Request: query id · body confirmPassword
- Response: status 200
- Tabel (model Prisma): adminUser
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts
- Konsumen: web app/admin/invoices/page.tsx, app/admin/network/customers/page.tsx (+5) · Flutter admin, collector

#### `GET /api/pppoe/users`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query status, search, profileId, routerId, areaId, installerId, page, limit, sortBy, sortOrder
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts
- Konsumen: web app/admin/invoices/page.tsx, app/admin/network/customers/page.tsx (+5) · Flutter admin, collector

#### `POST /api/pppoe/users`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/route.ts#L35) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.create
- Request: body profileId, name, phone, pppoeCustomerId, noPppoeAccount, username, password, idCardPhoto, latitude, longitude
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts
- Konsumen: web app/admin/invoices/page.tsx, app/admin/network/customers/page.tsx (+5) · Flutter admin, collector

#### `PUT /api/pppoe/users`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/route.ts#L72) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body id
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts
- Konsumen: web app/admin/invoices/page.tsx, app/admin/network/customers/page.tsx (+5) · Flutter admin, collector

#### `GET /api/pppoe/users/[id]`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: path [id]
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts
- Konsumen: web app/admin/pppoe/users/[id]/balance/page.tsx, app/admin/pppoe/users/[id]/page.tsx (+1) · Flutter admin

#### `PUT /api/pppoe/users/[id]`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/route.ts#L28) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: path [id]
- Response: status 200
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts
- Konsumen: web app/admin/pppoe/users/[id]/balance/page.tsx, app/admin/pppoe/users/[id]/page.tsx (+1) · Flutter admin

#### `GET /api/pppoe/users/[id]/activity`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/activity/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: path [id] · query type, limit
- Response: status 200/400/404/500 · key success, error, data, username, reply, authdate
- Tabel (model Prisma): pppoeUser, radacct, radpostauth, invoice
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/pppoe/users/[id]/page.tsx, components/UserDetailModal.tsx · Flutter admin

#### `GET /api/pppoe/users/[id]/addons`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/addons/route.ts#L13) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: path [id]
- Response: status 200/404/500 · key error, addons
- Tabel (model Prisma): pppoeUser, customerAddon
- Konsumen: web components/UserDetailModal.tsx · Flutter admin

#### `POST /api/pppoe/users/[id]/addons`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/addons/route.ts#L68) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: customers.edit
- Request: path [id] · body addonTypeId, priceOverride, startDate, notes
- Response: status 200/201/400/404/500 · key error, addon, effective_price
- Tabel (model Prisma): pppoeUser, addonType, customerAddon, invoice, invoiceAddon
- Side effect: customerAddon.create, invoiceAddon.create, invoice.update
- Konsumen: web components/UserDetailModal.tsx · Flutter admin

#### `POST /api/pppoe/users/[id]/extend`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/extend/route.ts#L10) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: customers.edit
- Request: path [id] · body profileId
- Response: status 200/404/500 · key error, success, user, extended, amount, profileChanged, notificationSent, email
- Tabel (model Prisma): pppoeUser, pppoeProfile, radcheck, radreply, company, invoice, transactionCategory, transaction, whatsapp_templates, emailTemplate · raw SQL
- Side effect: pppoeUser.update, radcheck.deleteMany, radreply.deleteMany, invoice.create, transactionCategory.create, transaction.create · Integrasi: MikroTik, FreeRADIUS, WhatsApp, Email
- Service: server/services/billing/invoice.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/billing/invoice-schedule.ts, server/services/mikrotik/arp-hotspot.service.ts, server/services/radius/coa-handler.service.ts, server/services/notifications/whatsapp.service.ts, server/services/notifications/email.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `POST /api/pppoe/users/[id]/mark-paid`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/mark-paid/route.ts#L12) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: invoices.edit
- Request: path [id]
- Response: status 200/404/409/500 · key error, success, markedCount, message
- Tabel (model Prisma): pppoeUser, invoice, pppoeProfile, company, radcheck, radreply · raw SQL
- Side effect: invoice.updateMany, pppoeUser.update, radcheck.deleteMany, radreply.deleteMany · Integrasi: MikroTik, FreeRADIUS, WhatsApp, Email
- Service: server/services/billing/invoice-income.service.ts, server/services/billing/first-period.ts, server/services/notifications/whatsapp-templates.service.ts, server/services/notifications/push-templates.service.ts, server/services/notifications/email.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/notifications/dispatcher.service.ts, server/services/collector-notification.service.ts, server/services/mikrotik/arp-hotspot.service.ts, server/services/radius/coa-handler.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `DELETE /api/pppoe/users/[id]/promise`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/promise/route.ts#L221) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: path [id]
- Response: status 200/404/500 · key error, success, message
- Tabel (model Prisma): pppoeUser, paymentPromise, radcheck · raw SQL
- Side effect: paymentPromise.update, pppoeUser.update, radcheck.deleteMany · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/ppp-secret.service.ts, server/services/radius/coa-handler.service.ts, server/services/notifications/isolation-notice.service.ts
- Konsumen: web components/UserDetailModal.tsx · Flutter admin

#### `GET /api/pppoe/users/[id]/promise`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/promise/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: path [id]
- Response: status 200/404/500 · key error, promises
- Tabel (model Prisma): pppoeUser, paymentPromise
- Konsumen: web components/UserDetailModal.tsx · Flutter admin

#### `POST /api/pppoe/users/[id]/promise`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/promise/route.ts#L50) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: path [id] · body promiseDate, notes, invoiceId, latitude, longitude
- Response: status 200/201/400/404/409/500 · key error, success, message, promise
- Tabel (model Prisma): pppoeUser, paymentPromise, invoice, radcheck, radreply · raw SQL
- Side effect: paymentPromise.create, pppoeUser.update, radcheck.deleteMany, radreply.deleteMany · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/ppp-secret.service.ts, server/services/radius/coa-handler.service.ts
- Konsumen: web components/UserDetailModal.tsx · Flutter admin

#### `POST /api/pppoe/users/[id]/sync-radius`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/%5Bid%5D/sync-radius/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: path [id]
- Response: status 200
- Tabel (model Prisma): pppoeUser, radcheck, radusergroup, radreply · raw SQL
- Side effect: radcheck.create, radusergroup.create, radreply.create, pppoeUser.update · Integrasi: FreeRADIUS
- Service: server/services/radius/freeradius.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `GET /api/pppoe/users/bulk`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/bulk/route.ts#L16) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query type, format, paymentStatus, includePassword
- Response: status 200/400/500 · key error
- Tabel (model Prisma): pppoeUser
- Konsumen: web app/admin/pppoe/users/page.tsx, lib/api/pppoe.ts · Flutter admin

#### `POST /api/pppoe/users/bulk`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/bulk/route.ts#L207) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: customers.edit
- Request: body file (form)
- Response: status 200/400/500 · key error, success, results
- Tabel (model Prisma): pppoeProfile, router, company, pppoeUser, pppoeArea, invoice · raw SQL
- Side effect: pppoeUser.update, pppoeUser.create, invoice.create
- Service: server/services/billing/postpaid-isolir.service.ts, server/services/referral.service.ts, server/services/billing/invoice.service.ts, server/services/billing/first-period-quote.ts
- Konsumen: web app/admin/pppoe/users/page.tsx, lib/api/pppoe.ts · Flutter admin

#### `POST /api/pppoe/users/bulk-migrate-radius`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/bulk-migrate-radius/route.ts#L85) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body routerId
- Response: status 200/400/404/500 · key error, success, message, alreadyRadius, summary, synced, secretsDisabled, profilesSynced, failed, name, authMode
- Tabel (model Prisma): router, pppoeUser, pppoeProfile, radgroupreply · raw SQL
- Side effect: pppoeUser.update, router.update, radgroupreply.update, radgroupreply.create, radgroupreply.delete · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/ppp-secret.service.ts, server/services/radius/freeradius.service.ts, server/services/radius/coa-handler.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `PUT /api/pppoe/users/bulk-status`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/bulk-status/route.ts#L7) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body userIds, status
- Response: status 200/400/404/500 · key error, isolated, success, updated, status
- Tabel (model Prisma): pppoeUser, radcheck, radreply · raw SQL
- Side effect: pppoeUser.updateMany, radcheck.deleteMany, radreply.deleteMany · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/coa-handler.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/mikrotik/arp-hotspot.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `POST /api/pppoe/users/bulk-sync-radius`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/bulk-sync-radius/route.ts#L81) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body routerId
- Response: status 200/500 · key success, message, summary, synced, secretsManaged, profilesSynced, failed, error
- Tabel (model Prisma): pppoeUser, pppoeProfile, radgroupreply · raw SQL
- Side effect: pppoeUser.update, radgroupreply.update, radgroupreply.create, radgroupreply.delete · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/mikrotik/ppp-secret.service.ts, server/services/radius/freeradius.service.ts, server/services/radius/coa-handler.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `PUT /api/pppoe/users/bulk-update`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/bulk-update/route.ts#L19) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body userIds, routerId, billingDay, autoIsolationEnabled, postpaidIsolirMode
- Response: status 200/400/404/500 · key error, billingDay, success, updated, fields
- Tabel (model Prisma): router, pppoeUser · raw SQL
- Side effect: pppoeUser.updateMany · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/billing/postpaid-isolir.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/radius/coa-handler.service.ts, server/services/mikrotik/arp-hotspot.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `GET /api/pppoe/users/check-isolation`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/check-isolation/route.ts#L6) · Risk **HIGH** · Phase 3 · Temuan R-07
- Auth: tidak terdeteksi
- Request: query username, ip
- Response: status 200/400/404/500 · key success, error, isolated, message
- Tabel (model Prisma): radacct, pppoeUser, invoice, paymentGateway, company
- Side effect: — · Integrasi: FreeRADIUS
- Service: server/services/notifications/isolation-template.service.ts
- Konsumen: web app/docs/isolation/page.tsx, app/isolated/page.tsx · Flutter —

#### `GET /api/pppoe/users/export`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/export/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query format, profileId, routerId, status, paymentStatus, areaId, search, installerId, includePassword
- Response: status 200/403/500 · key error, pdfData, headers, summary
- Tabel (model Prisma): pppoeUser
- Service: server/services/installer.service.ts
- Konsumen: web app/admin/pppoe/users/page.tsx, lib/api/pppoe.ts · Flutter —

#### `POST /api/pppoe/users/migrate-local-auth`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/migrate-local-auth/route.ts#L12) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body routerId
- Response: status 200/500 · key success, message, summary, failed, error
- Tabel (model Prisma): router, pppoeUser
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/ppp-secret.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/pppoe/users/online-status`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/online-status/route.ts#L25) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query usernames
- Response: status 200
- Tabel (model Prisma): pppoeUser
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/online-status.service.ts
- Konsumen: web app/admin/pppoe/users/page.tsx, lib/api/pppoe.ts · Flutter admin

#### `POST /api/pppoe/users/send-notification`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/send-notification/route.ts#L8) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: notifications.manage
- Request: body userIds, notificationType, notificationMethod, //, description, estimatedTime, affectedArea
- Response: status 200/400/500 · key error, description, success, message, details, failed, errors
- Tabel (model Prisma): company, pppoeUser, whatsapp_templates, emailTemplate
- Side effect: — · Integrasi: WhatsApp, Email
- Service: server/services/notifications/whatsapp.service.ts, server/services/notifications/email.service.ts
- Konsumen: web app/admin/pppoe/users/[id]/page.tsx, lib/api/pppoe.ts · Flutter admin

#### `PUT /api/pppoe/users/status`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/status/route.ts#L8) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body userId, status
- Response: status 200/400/404/500 · key error, isolated, success, user, coa
- Tabel (model Prisma): pppoeUser, radcheck, radreply · raw SQL
- Side effect: pppoeUser.update, radcheck.deleteMany, radreply.deleteMany · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/coa-handler.service.ts, server/services/activity-log.service.ts, server/services/mikrotik/ppp-secret.service.ts, server/services/mikrotik/arp-hotspot.service.ts, server/services/notifications/dispatcher.service.ts, server/services/notifications/isolation-notice.service.ts
- Konsumen: web app/admin/pppoe/users/[id]/page.tsx, lib/api/pppoe.ts · Flutter admin

#### `GET /api/pppoe/users/sync-audit`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/sync-audit/route.ts#L91) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query routerId
- Response: status 200/400/404/500 · key success, error
- Tabel (model Prisma): router, pppoeUser
- Side effect: — · Integrasi: MikroTik
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `POST /api/pppoe/users/sync-audit`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/sync-audit/route.ts#L311) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body routerId, fixes
- Response: status 200/400/404/500 · key success, error, message
- Tabel (model Prisma): router, pppoeUser
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/ppp-secret.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `GET /api/pppoe/users/sync-check`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/sync-check/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Response: status 200/500 · key success, missing, nasChecked, error
- Tabel (model Prisma): router, pppoeUser
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/ppp-secret.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/pppoe/users/sync-check`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/sync-check/route.ts#L82) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body usernames
- Response: status 200/400/500 · key error, success
- Tabel (model Prisma): pppoeUser
- Side effect: — · Integrasi: MikroTik
- Service: server/services/mikrotik/ppp-secret.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/pppoe/users/sync-mikrotik`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/sync-mikrotik/route.ts#L55) · Risk **LOW** · Phase 3
- Auth: permission · Permission: network.view, customers.view
- Request: query routerId
- Response: status 200/400/404/500 · key success, error, router, name, ipAddress
- Tabel (model Prisma): router, pppoeUser
- Side effect: — · Integrasi: MikroTik
- Konsumen: web lib/api/pppoe.ts · Flutter admin

#### `POST /api/pppoe/users/sync-mikrotik`
- Sumber: [route.ts](../../backend/src/app/api/pppoe/users/sync-mikrotik/route.ts#L136) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.edit
- Request: body routerId, profileId, selectedUsernames, //, defaultPhone
- Response: status 200/400/404/500 · key success, error
- Tabel (model Prisma): router, pppoeProfile, pppoeUser, radcheck, radusergroup, radreply, company
- Side effect: pppoeUser.create, radcheck.deleteMany, radusergroup.deleteMany, radreply.deleteMany, radcheck.create, radusergroup.create, radreply.create, pppoeUser.update · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/referral.service.ts, server/services/radius/freeradius.service.ts
- Konsumen: web lib/api/pppoe.ts · Flutter admin

### public

#### `GET /api/public/apk-releases`
- Sumber: [route.ts](../../backend/src/app/api/public/apk-releases/route.ts#L28) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query abi
- Response: status 200 · key success, releases
- Service: server/services/apk-release.service.ts
- Konsumen: web hooks/useApkRelease.ts · Flutter admin, agent, collector, customer, technician

#### `GET /api/public/areas`
- Sumber: [route.ts](../../backend/src/app/api/public/areas/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/500 · key success, areas
- Tabel (model Prisma): pppoeArea
- Konsumen: web app/daftar/page.tsx · Flutter —

#### `GET /api/public/company`
- Sumber: [route.ts](../../backend/src/app/api/public/company/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200
- Tabel (model Prisma): company
- Konsumen: web app/admin/auth/two-factor/page.tsx, app/admin/hotspot/voucher/page.tsx (+16) · Flutter admin, agent, collector, customer, technician

#### `GET /api/public/payment-gateways`
- Sumber: [route.ts](../../backend/src/app/api/public/payment-gateways/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/500 · key success, gateways, error
- Tabel (model Prisma): paymentGateway
- Side effect: — · Integrasi: PaymentGateway
- Service: server/services/payment/qris-own.service.ts
- Konsumen: web app/pelanggan/history/page.tsx, app/pelanggan/page.tsx (+3) · Flutter customer

#### `GET /api/public/profiles`
- Sumber: [route.ts](../../backend/src/app/api/public/profiles/route.ts#L4) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/500 · key success, ppnRate, error
- Tabel (model Prisma): pppoeProfile
- Konsumen: web app/daftar/page.tsx, app/pelanggan/upgrade/page.tsx · Flutter customer

#### `GET /api/public/promo-banners`
- Sumber: [route.ts](../../backend/src/app/api/public/promo-banners/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/500 · key success, banners, error
- Tabel (model Prisma): promoBanner
- Konsumen: web components/customer/PromoBannerSlider.tsx · Flutter agent, customer

#### `GET /api/public/push-config`
- Sumber: [route.ts](../../backend/src/app/api/public/push-config/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query app
- Response: status 200/400 · key success, error, admin, agent
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/firebase-config.service.ts
- Konsumen: web — · Flutter admin, agent, collector, customer, technician

#### `GET /api/public/stats`
- Sumber: [route.ts](../../backend/src/app/api/public/stats/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/500 · key success, stats, activeVouchers, uptime, error
- Tabel (model Prisma): pppoeUser, hotspotVoucher
- Konsumen: web — · Flutter —

#### `POST /api/public/upload-registration`
- Sumber: [route.ts](../../backend/src/app/api/public/upload-registration/route.ts#L9) · Risk **MEDIUM** · Phase 6
- Auth: tidak terdeteksi
- Request: body file (form)
- Response: status 200/400/500 · key success, error, PNG, url
- Konsumen: web app/daftar/page.tsx · Flutter —

### push

#### `POST /api/push/admin-subscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/admin-subscribe/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: nextauth
- Request: body subscription
- Response: status 200/400/500 · key success, error, subscriptionId
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `POST /api/push/admin-unsubscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/admin-unsubscribe/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: nextauth
- Request: body endpoint, subscription
- Response: status 200/500 · key success, deleted, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `POST /api/push/agent-subscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/agent-subscribe/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: body subscription
- Response: status 200/400/500 · key success, error, subscriptionId
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `POST /api/push/agent-unsubscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/agent-unsubscribe/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: agent-jwt
- Request: body endpoint, subscription
- Response: status 200/500 · key success, deleted, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `POST /api/push/collector-subscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/collector-subscribe/route.ts#L7) · Risk **MEDIUM** · Phase 6
- Auth: collector-jwt
- Request: body subscription
- Response: status 200/400/401 · key success, error, subscriptionId
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web components/collector/CollectorPush.tsx · Flutter —

#### `POST /api/push/collector-unsubscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/collector-unsubscribe/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: collector-jwt
- Request: body endpoint
- Response: status 200/401/500 · key success, error, removed
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web components/collector/CollectorPush.tsx · Flutter —

#### `GET /api/push/send`
- Sumber: [route.ts](../../backend/src/app/api/push/send/route.ts#L9) · Risk **LOW** · Phase 3
- Auth: permission · Permission: notifications.manage
- Request: query action, page, limit
- Response: status 200/500 · key success, stats, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web app/admin/push-notifications/page.tsx · Flutter —

#### `POST /api/push/send`
- Sumber: [route.ts](../../backend/src/app/api/push/send/route.ts#L32) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: notifications.manage
- Request: body title, message, type, recipientRole, targetType, targetIds, data
- Response: status 200/400/500 · key success, error, message, broadcast, stats, sent, failed
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web app/admin/push-notifications/page.tsx · Flutter —

#### `POST /api/push/subscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/subscribe/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: body subscription
- Response: status 200/400/401/500 · key success, error, subscriptionId
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `POST /api/push/technician-subscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/technician-subscribe/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: nextauth, technician-jwt
- Request: body technicianId, subscription
- Response: status 200/400/401/403/404/500 · key success, error, subscriptionId
- Tabel (model Prisma): technician
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `POST /api/push/technician-unsubscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/technician-unsubscribe/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: nextauth, technician-jwt
- Request: body technicianId, endpoint, subscription
- Response: status 200/401/404/500 · key success, deleted, error
- Tabel (model Prisma): technician
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `POST /api/push/unsubscribe`
- Sumber: [route.ts](../../backend/src/app/api/push/unsubscribe/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: customer-session
- Request: body endpoint, subscription
- Response: status 200/401/500 · key success, error, deleted
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web hooks/usePushNotification.ts · Flutter —

#### `GET /api/push/vapid-public-key`
- Sumber: [route.ts](../../backend/src/app/api/push/vapid-public-key/route.ts#L4) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/503 · key success, publicKey, error
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/push-notification.service.ts
- Konsumen: web components/collector/CollectorPush.tsx, hooks/usePushNotification.ts · Flutter —

### pwa

#### `GET /api/pwa/icon`
- Sumber: [route.ts](../../backend/src/app/api/pwa/icon/route.ts#L88) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query size, maskable
- Response: status 200/304
- Tabel (model Prisma): company
- Konsumen: web app/layout.tsx, lib/manifest.ts · Flutter —

### radius

#### `POST /api/radius/accounting`
- Sumber: [route.ts](../../backend/src/app/api/radius/accounting/route.ts#L14) · Risk **CRITICAL** · Phase 4 · Temuan R-04
- Auth: local-only
- Request: body username, statusType, nasIp, sessionTime, inputOctets, outputOctets
- Response: status 200/204
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web — · Flutter —

#### `POST /api/radius/authorize`
- Sumber: [route.ts](../../backend/src/app/api/radius/authorize/route.ts#L17) · Risk **CRITICAL** · Phase 4 · Temuan R-04
- Auth: local-only
- Request: body username
- Response: status 200/204
- Tabel (model Prisma): hotspotVoucher, pppoeUser, radacct, radpostauth
- Side effect: hotspotVoucher.update, radpostauth.create · Integrasi: FreeRADIUS
- Konsumen: web — · Flutter —

#### `GET /api/radius/coa`
- Sumber: [route.ts](../../backend/src/app/api/radius/coa/route.ts#L320) · Risk **LOW** · Phase 2
- Auth: nextauth
- Response: status 200/500 · key error
- Tabel (model Prisma): router
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/coa.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/radius/coa`
- Sumber: [route.ts](../../backend/src/app/api/radius/coa/route.ts#L58) · Risk **HIGH** · Phase 4 · Temuan R-08, R-09
- Auth: nextauth
- Request: body action, username, attributes, fallbackToDisconnect, host, profileId
- Response: status 200/400/404/500/503 · key error, suggestion, success, action, result, example, host, targetHost, username, results, profileId, totalUsers
- Tabel (model Prisma): radacct, pppoeProfile, pppoeUser, router
- Side effect: radacct.update · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/coa.service.ts
- Konsumen: web — · Flutter —

#### `POST /api/radius/post-auth`
- Sumber: [route.ts](../../backend/src/app/api/radius/post-auth/route.ts#L20) · Risk **CRITICAL** · Phase 7 · Temuan R-04
- Auth: local-only
- Request: body username, reply
- Response: status 200/204
- Tabel (model Prisma): hotspotVoucher, transactionCategory, transaction, agent
- Side effect: hotspotVoucher.update, transaction.create · Integrasi: FreeRADIUS
- Konsumen: web — · Flutter —

### registrations

#### `POST /api/registrations`
- Sumber: [route.ts](../../backend/src/app/api/registrations/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: tidak terdeteksi
- Request: body name, phone, email, address, profileId, notes, referralCode, latitude, longitude, idCardNumber, idCardPhoto, areaId
- Response: status 200/400/500 · key error, success, message, registration, name, phone, profile, status
- Tabel (model Prisma): registrationRequest, pppoeProfile, pppoeUser, company
- Side effect: registrationRequest.create · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp-templates.service.ts
- Konsumen: web app/daftar/page.tsx · Flutter —

### sessions

#### `GET /api/sessions`
- Sumber: [route.ts](../../backend/src/app/api/sessions/route.ts#L60) · Risk **LOW** · Phase 2
- Auth: permission · Permission: sessions.view
- Request: query type, routerId, search, live, page, limit
- Response: status 200/500 · key sessions, stats, totalBandwidth, totalDownloadFormatted, totalBandwidthFormatted, error
- Tabel (model Prisma): router, radacct, pppoeUser, hotspotVoucher
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/stale-sessions.ts, server/services/mikrotik/active-sessions.service.ts
- Konsumen: web app/admin/sessions/hotspot/page.tsx, app/admin/sessions/page.tsx (+1) · Flutter admin

#### `POST /api/sessions/disconnect`
- Sumber: [route.ts](../../backend/src/app/api/sessions/disconnect/route.ts#L202) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: customers.isolate, network.edit
- Request: body sessionIds, usernames, useCoA
- Response: status 200/400/500 · key error, success, summary, successful, details
- Tabel (model Prisma): router, radacct, pppoeUser
- Side effect: radacct.update · Integrasi: MikroTik, FreeRADIUS
- Service: server/services/radius/coa.service.ts, server/services/activity-log.service.ts
- Konsumen: web app/admin/sessions/hotspot/page.tsx, app/admin/sessions/page.tsx (+1) · Flutter admin

#### `GET /api/sessions/export`
- Sumber: [route.ts](../../backend/src/app/api/sessions/export/route.ts#L7) · Risk **LOW** · Phase 2
- Auth: permission · Permission: sessions.view
- Request: query format, type, routerId, username, startDate, endDate, mode
- Response: status 200/500 · key pdfData, headers, summary, error
- Tabel (model Prisma): radacct, router
- Side effect: — · Integrasi: FreeRADIUS
- Konsumen: web app/admin/sessions/page.tsx, app/admin/sessions/pppoe/page.tsx · Flutter admin

#### `GET /api/sessions/realtime`
- Sumber: [route.ts](../../backend/src/app/api/sessions/realtime/route.ts#L144) · Risk **LOW** · Phase 2
- Auth: permission · Permission: sessions.view
- Request: query routerId, type, search
- Response: status 200/500 · key sessions, stats, hotspot, pppoe, totalBandwidth, totalBandwidthFormatted, note, routersQueried, error, details
- Tabel (model Prisma): router, pppoeUser, hotspotVoucher
- Side effect: — · Integrasi: MikroTik, FreeRADIUS
- Konsumen: web — · Flutter —

#### `POST /api/sessions/sync`
- Sumber: [route.ts](../../backend/src/app/api/sessions/sync/route.ts#L11) · Risk **MEDIUM** · Phase 4
- Auth: permission · Permission: customers.isolate, network.edit
- Request: query type
- Response: status 200/500 · key success, message, error, detail
- Service: server/cron/additional-jobs.ts
- Konsumen: web app/admin/sessions/hotspot/page.tsx, app/admin/sessions/pppoe/page.tsx · Flutter admin

### settings

#### `GET /api/settings/company`
- Sumber: [route.ts](../../backend/src/app/api/settings/company/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200/500 · key success, company, logo, address, phone, email, error
- Tabel (model Prisma): company
- Konsumen: web — · Flutter —

#### `GET /api/settings/email`
- Sumber: [route.ts](../../backend/src/app/api/settings/email/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key smtpPassword, error, details
- Tabel (model Prisma): emailSettings
- Konsumen: web app/admin/settings/email/page.tsx · Flutter admin

#### `POST /api/settings/email`
- Sumber: [route.ts](../../backend/src/app/api/settings/email/route.ts#L47) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/400/500 · key error, smtpPassword, details
- Tabel (model Prisma): emailSettings
- Side effect: emailSettings.update, emailSettings.create
- Konsumen: web app/admin/settings/email/page.tsx · Flutter admin

#### `GET /api/settings/email/templates`
- Sumber: [route.ts](../../backend/src/app/api/settings/email/templates/route.ts#L455) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): emailTemplate
- Side effect: emailTemplate.create
- Service: server/services/notifications/voucher-order-templates.ts
- Konsumen: web app/admin/settings/email/page.tsx · Flutter admin

#### `POST /api/settings/email/templates`
- Sumber: [route.ts](../../backend/src/app/api/settings/email/templates/route.ts#L526) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body name, type, subject, htmlBody, isActive
- Response: status 200/400/500 · key success, error, data
- Tabel (model Prisma): emailTemplate
- Side effect: emailTemplate.create
- Konsumen: web app/admin/settings/email/page.tsx · Flutter admin

#### `DELETE /api/settings/email/templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/email/templates/%5Bid%5D/route.ts#L42) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [id]
- Response: status 200/500 · key success, message, error
- Tabel (model Prisma): emailTemplate
- Side effect: emailTemplate.delete
- Konsumen: web app/admin/settings/email/page.tsx · Flutter —

#### `PUT /api/settings/email/templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/email/templates/%5Bid%5D/route.ts#L6) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [id] · body name, type, subject, htmlBody, isActive
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): emailTemplate
- Side effect: emailTemplate.update
- Konsumen: web app/admin/settings/email/page.tsx · Flutter —

#### `POST /api/settings/email/test`
- Sumber: [route.ts](../../backend/src/app/api/settings/email/test/route.ts#L5) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body email
- Response: status 200/400/500 · key error, success, message, messageId
- Side effect: — · Integrasi: Email
- Service: server/services/notifications/email.service.ts
- Konsumen: web app/admin/settings/email/page.tsx · Flutter admin

#### `GET /api/settings/genieacs`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/route.ts#L33) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.genieacs
- Response: status 200/500 · key settings, host, username, isActive, hasPassword, nbiSecurityAcknowledged, error
- Tabel (model Prisma): genieacsSettings
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx, app/admin/genieacs/settings/page.tsx · Flutter admin

#### `PATCH /api/settings/genieacs`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/route.ts#L142) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: body nbiSecurityAcknowledged
- Response: status 200/400/404/500 · key error, success
- Tabel (model Prisma): genieacsSettings
- Side effect: genieacsSettings.update · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx, app/admin/genieacs/settings/page.tsx · Flutter admin

#### `POST /api/settings/genieacs`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/route.ts#L65) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: body host, username, password, nbiSecurityAcknowledged
- Response: status 200/400/500 · key error, username, success, settings, host, isActive, nbiSecurityAcknowledged
- Tabel (model Prisma): genieacsSettings
- Side effect: genieacsSettings.update, genieacsSettings.create · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx, app/admin/genieacs/settings/page.tsx · Flutter admin

#### `GET /api/settings/genieacs/devices`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/devices/route.ts#L204) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.genieacs
- Response: status 200 · key success, error, devices, count, statistics, fromCache, cacheAge
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/tr069-parser.ts
- Konsumen: web app/admin/genieacs/devices/page.tsx, app/admin/genieacs/settings/page.tsx · Flutter admin

#### `DELETE /api/settings/genieacs/devices/[deviceId]`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/devices/%5BdeviceId%5D/route.ts#L7) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId]
- Response: status 200/400/404/500 · key success, error, message, deviceId
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter admin

#### `GET /api/settings/genieacs/devices/[deviceId]/detail`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/devices/%5BdeviceId%5D/detail/route.ts#L735) · Risk **LOW** · Phase 3
- Auth: permission · Permission: network.view
- Request: path [deviceId]
- Response: status 200/400/404/500 · key success, error, device
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/tr069-parser.ts, lib/genieacs/wlan-band.ts
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter —

#### `GET /api/settings/genieacs/devices/[deviceId]/parameters`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/devices/%5BdeviceId%5D/parameters/route.ts#L73) · Risk **LOW** · Phase 3
- Auth: permission · Permission: network.view
- Request: path [deviceId]
- Response: status 200/400/404/500 · key success, error, parameters
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter —

#### `POST /api/settings/genieacs/devices/[deviceId]/reboot`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/devices/%5BdeviceId%5D/reboot/route.ts#L17) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId]
- Response: status 200/400/500 · key success, error, message, deviceId
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter —

#### `POST /api/settings/genieacs/devices/[deviceId]/refresh`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/devices/%5BdeviceId%5D/refresh/route.ts#L17) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: path [deviceId]
- Response: status 200/400/500 · key success, error, message, deviceId
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/devices/page.tsx · Flutter —

#### `DELETE /api/settings/genieacs/parameter-display`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/route.ts#L145) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: query configType
- Response: status 200/400/500 · key success, error, message
- Tabel (model Prisma): parameterDisplayConfig
- Side effect: parameterDisplayConfig.deleteMany · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `GET /api/settings/genieacs/parameter-display`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.genieacs
- Request: query configType, section
- Response: status 200/500 · key success, configs, error
- Tabel (model Prisma): parameterDisplayConfig
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `POST /api/settings/genieacs/parameter-display`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/route.ts#L40) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: body configType, section, parameterName, label, parameterPaths, enabled, displayOrder, columnWidth, format, colorCoding, icon
- Response: status 200/400/500 · key success, error, config
- Tabel (model Prisma): parameterDisplayConfig
- Side effect: parameterDisplayConfig.create · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `PUT /api/settings/genieacs/parameter-display`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/route.ts#L104) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: body configs
- Response: status 200/400/500 · key success, error, message
- Tabel (model Prisma): parameterDisplayConfig
- Side effect: parameterDisplayConfig.update · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `DELETE /api/settings/genieacs/parameter-display/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/%5Bid%5D/route.ts#L105) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: path [id]
- Response: status 200/500 · key success, message, error
- Tabel (model Prisma): parameterDisplayConfig
- Side effect: parameterDisplayConfig.delete · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `GET /api/settings/genieacs/parameter-display/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.genieacs
- Request: path [id]
- Response: status 200/404/500 · key success, error, config
- Tabel (model Prisma): parameterDisplayConfig
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `PUT /api/settings/genieacs/parameter-display/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/%5Bid%5D/route.ts#L41) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: path [id] · body section, parameterName, label, parameterPaths, enabled, displayOrder, columnWidth, format, colorCoding, icon
- Response: status 200/400/500 · key success, error, config
- Tabel (model Prisma): parameterDisplayConfig
- Side effect: parameterDisplayConfig.update · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `POST /api/settings/genieacs/parameter-display/reset`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/parameter-display/reset/route.ts#L6) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Response: status 200/500 · key success, message, error
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx · Flutter admin

#### `POST /api/settings/genieacs/tasks`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/tasks/route.ts#L17) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: body deviceId, taskName
- Response: status 200/400/500 · key error, success, data
- Side effect: — · Integrasi: GenieACS
- Konsumen: web — · Flutter admin

#### `POST /api/settings/genieacs/test`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/test/route.ts#L5) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: body host, username, password
- Response: status 200/400 · key success, error, username, message, deviceCount, details
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/settings/page.tsx · Flutter admin

#### `GET /api/settings/genieacs/virtual-parameters`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/virtual-parameters/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.genieacs
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): genieacsVirtualParameter
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx, app/admin/genieacs/virtual-parameters/page.tsx · Flutter admin

#### `POST /api/settings/genieacs/virtual-parameters`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/virtual-parameters/route.ts#L21) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: body name, parameter, expression, description, isActive, displayType, displayOrder, icon, color, category, unit, showInSummary
- Response: status 200/400/500 · key success, error, parameter, data
- Tabel (model Prisma): genieacsVirtualParameter
- Side effect: genieacsVirtualParameter.create · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/parameter-config/page.tsx, app/admin/genieacs/virtual-parameters/page.tsx · Flutter admin

#### `DELETE /api/settings/genieacs/virtual-parameters/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/virtual-parameters/%5Bid%5D/route.ts#L49) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: path [id]
- Response: status 200 · key success, error
- Tabel (model Prisma): genieacsVirtualParameter
- Side effect: genieacsVirtualParameter.delete · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/virtual-parameters/page.tsx · Flutter —

#### `PUT /api/settings/genieacs/virtual-parameters/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/genieacs/virtual-parameters/%5Bid%5D/route.ts#L5) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.genieacs
- Request: path [id] · body name, parameter, expression, description, isActive, displayType, displayOrder, icon, color, category, unit, showInSummary
- Response: status 200/400 · key success, error, parameter, data, details
- Tabel (model Prisma): genieacsVirtualParameter
- Side effect: genieacsVirtualParameter.update · Integrasi: GenieACS
- Konsumen: web app/admin/genieacs/virtual-parameters/page.tsx · Flutter —

#### `GET /api/settings/isolation`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/route.ts#L63) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/404/500 · key success, error, data
- Tabel (model Prisma): company
- Side effect: — · Integrasi: WhatsApp
- Konsumen: web app/admin/settings/isolation/mikrotik/page.tsx, app/admin/settings/isolation/page.tsx (+1) · Flutter admin

#### `PUT /api/settings/isolation`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/route.ts#L110) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body isolationEnabled, isolationIpPool, isolationServerIp, isolationRateLimit, isolationRedirectUrl, isolationMessage, isolationAllowDns, isolationAllowPayment, isolationNotifyWhatsapp, isolationNotifyEmail, gracePeriodDays, postpaidIsolirMode
- Response: status 200/400/404/500 · key success, error, message, data
- Tabel (model Prisma): company · raw SQL
- Side effect: company.update · Integrasi: MikroTik, WhatsApp, Shell
- Service: server/services/isolation.service.ts
- Konsumen: web app/admin/settings/isolation/mikrotik/page.tsx, app/admin/settings/isolation/page.tsx (+1) · Flutter admin

#### `GET /api/settings/isolation/postpaid-mode`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/postpaid-mode/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200 · key success, dueDate, paymentDate
- Tabel (model Prisma): pppoeUser
- Konsumen: web app/admin/settings/isolation/page.tsx · Flutter —

#### `POST /api/settings/isolation/postpaid-mode`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/postpaid-mode/route.ts#L21) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body mode
- Response: status 200/400/500 · key success, error, updated
- Service: server/services/billing/postpaid-isolir.service.ts
- Konsumen: web app/admin/settings/isolation/page.tsx · Flutter —

#### `GET /api/settings/isolation/templates`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/templates/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, data, variables, message
- Tabel (model Prisma): isolationTemplate
- Konsumen: web app/admin/settings/isolation/templates/page.tsx · Flutter admin

#### `POST /api/settings/isolation/templates`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/templates/route.ts#L36) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body type, name, subject, message, variables, isActive
- Response: status 200/400/500 · key success, message, data
- Tabel (model Prisma): isolationTemplate
- Side effect: isolationTemplate.create
- Konsumen: web app/admin/settings/isolation/templates/page.tsx · Flutter admin

#### `DELETE /api/settings/isolation/templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/templates/%5Bid%5D/route.ts#L81) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [id]
- Response: status 200/500 · key success, message
- Tabel (model Prisma): isolationTemplate
- Side effect: isolationTemplate.delete
- Konsumen: web app/admin/settings/isolation/templates/page.tsx · Flutter —

#### `GET /api/settings/isolation/templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/templates/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Request: path [id]
- Response: status 200/404/500 · key success, message, data, variables
- Tabel (model Prisma): isolationTemplate
- Konsumen: web app/admin/settings/isolation/templates/page.tsx · Flutter —

#### `PUT /api/settings/isolation/templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/settings/isolation/templates/%5Bid%5D/route.ts#L43) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: path [id] · body name, subject, message, variables, isActive
- Response: status 200/500 · key success, message, data
- Tabel (model Prisma): isolationTemplate
- Side effect: isolationTemplate.update
- Konsumen: web app/admin/settings/isolation/templates/page.tsx · Flutter —

#### `GET /api/settings/map`
- Sumber: [route.ts](../../backend/src/app/api/settings/map/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key settings, error
- Tabel (model Prisma): mapSettings
- Side effect: mapSettings.create
- Konsumen: web components/network/UnifiedNetworkMap.tsx · Flutter admin

#### `PUT /api/settings/map`
- Sumber: [route.ts](../../backend/src/app/api/settings/map/route.ts#L36) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body defaultLat, defaultLon, defaultZoom, mapTheme, osrmApiUrl, followRoad
- Response: status 200/400/500 · key error, settings
- Tabel (model Prisma): mapSettings
- Side effect: mapSettings.update, mapSettings.create
- Konsumen: web components/network/UnifiedNetworkMap.tsx · Flutter admin

#### `DELETE /api/settings/promo-banners`
- Sumber: [route.ts](../../backend/src/app/api/settings/promo-banners/route.ts#L106) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.company
- Request: query id
- Response: status 200/400/404/500 · key success, error, message
- Tabel (model Prisma): promoBanner
- Side effect: promoBanner.delete
- Konsumen: web app/admin/settings/promo-banner/page.tsx · Flutter admin

#### `GET /api/settings/promo-banners`
- Sumber: [route.ts](../../backend/src/app/api/settings/promo-banners/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.company
- Response: status 200/500 · key success, banners, error
- Tabel (model Prisma): promoBanner
- Konsumen: web app/admin/settings/promo-banner/page.tsx · Flutter admin

#### `POST /api/settings/promo-banners`
- Sumber: [route.ts](../../backend/src/app/api/settings/promo-banners/route.ts#L26) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.company
- Request: body imageUrl, linkUrl, title, order, isActive
- Response: status 200/400/500 · key success, error, banner
- Tabel (model Prisma): promoBanner
- Side effect: promoBanner.create
- Konsumen: web app/admin/settings/promo-banner/page.tsx · Flutter admin

#### `PUT /api/settings/promo-banners`
- Sumber: [route.ts](../../backend/src/app/api/settings/promo-banners/route.ts#L62) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.company
- Request: body id, imageUrl, linkUrl, title, order, isActive
- Response: status 200/400/404/500 · key success, error, banner
- Tabel (model Prisma): promoBanner
- Side effect: promoBanner.update
- Konsumen: web app/admin/settings/promo-banner/page.tsx · Flutter admin

#### `GET /api/settings/restart-services`
- Sumber: [route.ts](../../backend/src/app/api/settings/restart-services/route.ts#L34) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200 · key platform, isLinux, autoRestartAvailable
- Konsumen: web app/admin/settings/company/page.tsx, app/admin/settings/cron/page.tsx · Flutter admin

#### `POST /api/settings/restart-services`
- Sumber: [route.ts](../../backend/src/app/api/settings/restart-services/route.ts#L49) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body services, delay
- Response: status 200/400/500 · key error, success, message, services, delay, details
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web app/admin/settings/company/page.tsx, app/admin/settings/cron/page.tsx · Flutter admin

#### `POST /api/settings/timezone`
- Sumber: [route.ts](../../backend/src/app/api/settings/timezone/route.ts#L76) · Risk **HIGH** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body timezone
- Response: status 200/400/500 · key error, success, message, results, details
- Side effect: — · Integrasi: Shell
- Konsumen: web — · Flutter —

### sse

#### `GET /api/sse/voucher-updates`
- Sumber: [route.ts](../../backend/src/app/api/sse/voucher-updates/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: permission · Permission: vouchers.view
- Response: status 200
- Service: server/services/sse-manager.service.ts
- Konsumen: web app/admin/hotspot/voucher/page.tsx · Flutter —

### system

#### `GET /api/system/radius`
- Sumber: [route.ts](../../backend/src/app/api/system/radius/route.ts#L9) · Risk **HIGH** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200 · key success, status, uptime
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Konsumen: web lib/api/network.ts · Flutter —

#### `POST /api/system/radius`
- Sumber: [route.ts](../../backend/src/app/api/system/radius/route.ts#L54) · Risk **HIGH** · Phase 4
- Auth: permission · Permission: settings.edit
- Request: body action
- Response: status 200/400/500 · key success, error, message
- Side effect: — · Integrasi: FreeRADIUS, Shell
- Service: server/services/activity-log.service.ts
- Konsumen: web lib/api/network.ts · Flutter —

### technician

#### `POST /api/technician/auth/login`
- Sumber: [route.ts](../../backend/src/app/api/technician/auth/login/route.ts#L14) · Risk **MEDIUM** · Phase 8
- Auth: technician-jwt
- Request: body username, password
- Response: status 200/400/401/403/429/500 · key error, success, message, user
- Tabel (model Prisma): technician, adminUser
- Side effect: technician.update, adminUser.update
- Konsumen: web app/teknisi/login/page.tsx · Flutter technician

#### `POST /api/technician/auth/logout`
- Sumber: [route.ts](../../backend/src/app/api/technician/auth/logout/route.ts#L3) · Risk **MEDIUM** · Phase 8
- Auth: technician-jwt
- Response: status 200/500 · key success, message, error
- Konsumen: web app/teknisi/TechnicianPortalLayout.tsx · Flutter technician

#### `GET /api/technician/auth/session`
- Sumber: [route.ts](../../backend/src/app/api/technician/auth/session/route.ts#L6) · Risk **LOW** · Phase 8
- Auth: technician-jwt
- Response: status 200/401/404 · key error, success, technician, name, phoneNumber, email
- Tabel (model Prisma): adminUser, technician
- Konsumen: web app/teknisi/TechnicianPortalLayout.tsx · Flutter technician

#### `GET /api/technician/customers`
- Sumber: [route.ts](../../backend/src/app/api/technician/customers/route.ts#L30) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: query search, status, routerId, areaId, page, limit, map
- Response: status 200/401 · key error, points, users, total, limit
- Tabel (model Prisma): pppoeUser, invoice, adminUser, technician
- Konsumen: web app/teknisi/(portal)/customers/page.tsx · Flutter technician

#### `PATCH /api/technician/customers/[id]/location`
- Sumber: [route.ts](../../backend/src/app/api/technician/customers/%5Bid%5D/location/route.ts#L10) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt
- Request: path [id]
- Response: status 200/401/403 · key error
- Konsumen: web — · Flutter —

#### `POST /api/technician/customers/create`
- Sumber: [route.ts](../../backend/src/app/api/technician/customers/create/route.ts#L33) · Risk **HIGH** · Phase 6
- Auth: technician-jwt
- Request: body username, password, profileId, name, phone
- Response: status 200/201/400/401/404/409/500 · key error, password, name, success, pendingApproval
- Tabel (model Prisma): adminUser, technician
- Side effect: — · Integrasi: MikroTik
- Service: server/services/pppoe.service.ts, server/services/technician-link.service.ts, server/services/notifications/dispatcher.service.ts
- Konsumen: web app/teknisi/(portal)/register/page.tsx · Flutter technician

#### `GET /api/technician/form-data`
- Sumber: [route.ts](../../backend/src/app/api/technician/form-data/route.ts#L31) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Response: status 200/401 · key error, profiles, areas
- Tabel (model Prisma): pppoeProfile, router, pppoeArea, adminUser, technician
- Konsumen: web app/teknisi/(portal)/online/page.tsx, app/teknisi/(portal)/register/page.tsx · Flutter technician

#### `GET /api/technician/genieacs`
- Sumber: [route.ts](../../backend/src/app/api/technician/genieacs/route.ts#L32) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Response: status 200/401 · key error, settings, host, isActive, hasPassword
- Tabel (model Prisma): genieacsSettings, adminUser, technician
- Side effect: — · Integrasi: GenieACS
- Konsumen: web app/teknisi/(portal)/genieacs/page.tsx · Flutter —

#### `GET /api/technician/genieacs/devices`
- Sumber: [route.ts](../../backend/src/app/api/technician/genieacs/devices/route.ts#L87) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: query routerId, areaId
- Response: status 200/401 · key error, success, devices, count, statistics, online, offline
- Tabel (model Prisma): pppoeUser, adminUser, technician
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/tr069-parser.ts
- Konsumen: web app/teknisi/(portal)/genieacs/page.tsx · Flutter technician

#### `GET /api/technician/genieacs/devices/[deviceId]`
- Sumber: [route.ts](../../backend/src/app/api/technician/genieacs/devices/%5BdeviceId%5D/route.ts#L152) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: path [deviceId] · query routerId, areaId
- Response: status 200/400/401/403/404/500 · key error, success, device
- Tabel (model Prisma): pppoeUser, adminUser, technician
- Side effect: — · Integrasi: GenieACS
- Service: lib/genieacs/tr069-parser.ts
- Konsumen: web app/teknisi/(portal)/genieacs/page.tsx · Flutter technician

#### `POST /api/technician/genieacs/devices/[deviceId]`
- Sumber: [route.ts](../../backend/src/app/api/technician/genieacs/devices/%5BdeviceId%5D/route.ts#L260) · Risk **HIGH** · Phase 6
- Auth: technician-jwt
- Request: path [deviceId] · query routerId, areaId · body action, wifiIndex, ssid, wifiPassword
- Response: status 200/400/401/403/500 · key error, success, message
- Tabel (model Prisma): pppoeUser, adminUser, technician
- Side effect: — · Integrasi: GenieACS
- Service: server/services/activity-log.service.ts
- Konsumen: web app/teknisi/(portal)/genieacs/page.tsx · Flutter technician

#### `GET /api/technician/isolated`
- Sumber: [route.ts](../../backend/src/app/api/technician/isolated/route.ts#L37) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Response: status 200/401 · key error, success, data, unreachableRouters
- Tabel (model Prisma): pppoeUser, adminUser, technician
- Service: server/services/technician/connectivity.service.ts
- Konsumen: web app/teknisi/(portal)/isolated/page.tsx · Flutter technician

#### `GET /api/technician/monitor`
- Sumber: [route.ts](../../backend/src/app/api/technician/monitor/route.ts#L60) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Response: status 200/401 · key error, stats, isolatedCustomers
- Tabel (model Prisma): pppoeUser, adminUser, technician
- Service: server/services/technician/connectivity.service.ts
- Konsumen: web app/teknisi/(portal)/monitor/page.tsx · Flutter technician

#### `GET /api/technician/notifications`
- Sumber: [route.ts](../../backend/src/app/api/technician/notifications/route.ts#L29) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: query since
- Response: status 200/401 · key error, success, notifications, count
- Tabel (model Prisma): ticket, ontRemovalTask, pppoeUser, adminUser, technician
- Konsumen: web app/teknisi/TechnicianPortalLayout.tsx · Flutter technician

#### `GET /api/technician/offline`
- Sumber: [route.ts](../../backend/src/app/api/technician/offline/route.ts#L48) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: query search, state, routerId, page, limit
- Response: status 200/401 · key error, users, total, page, totalPages
- Tabel (model Prisma): pppoeUser, adminUser, technician
- Side effect: — · Integrasi: MikroTik
- Service: server/services/technician/connectivity.service.ts
- Konsumen: web app/teknisi/(portal)/offline/page.tsx · Flutter technician

#### `GET /api/technician/ont-removal-tasks`
- Sumber: [route.ts](../../backend/src/app/api/technician/ont-removal-tasks/route.ts#L32) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: query status
- Response: status 200/401/500 · key error, tasks
- Tabel (model Prisma): ontRemovalTask, pppoeUser, adminUser, technician
- Service: server/services/ont-removal-task.service.ts
- Konsumen: web app/teknisi/(portal)/ont-tasks/page.tsx · Flutter technician

#### `PATCH /api/technician/ont-removal-tasks/[id]`
- Sumber: [route.ts](../../backend/src/app/api/technician/ont-removal-tasks/%5Bid%5D/route.ts#L33) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt
- Request: path [id] · body action, notes
- Response: status 200/400/401/403/404/500 · key error, selesai, success, task
- Tabel (model Prisma): ontRemovalTask, adminUser, technician
- Side effect: ontRemovalTask.update
- Service: server/services/ont-removal-task.service.ts, server/services/notifications/event-notices.service.ts
- Konsumen: web app/teknisi/(portal)/ont-tasks/page.tsx · Flutter technician

#### `GET /api/technician/profile`
- Sumber: [route.ts](../../backend/src/app/api/technician/profile/route.ts#L32) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Response: status 200/401/404/500 · key error, success, profile, username, phone
- Tabel (model Prisma): adminUser, technician
- Konsumen: web app/teknisi/(portal)/profile/page.tsx · Flutter technician

#### `PUT /api/technician/profile`
- Sumber: [route.ts](../../backend/src/app/api/technician/profile/route.ts#L58) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt
- Request: body name, email, phone, currentPassword, newPassword
- Response: status 200/400/401/404/500 · key error, success, message
- Tabel (model Prisma): adminUser, technician
- Side effect: adminUser.update, technician.update
- Konsumen: web app/teknisi/(portal)/profile/page.tsx · Flutter technician

#### `DELETE /api/technician/push-token`
- Sumber: [route.ts](../../backend/src/app/api/technician/push-token/route.ts#L42) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt
- Request: query token
- Response: status 200/401/500 · key success, error, removed
- Tabel (model Prisma): adminUser, technician
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter technician

#### `POST /api/technician/push-token`
- Sumber: [route.ts](../../backend/src/app/api/technician/push-token/route.ts#L28) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt
- Response: status 200/400/401/500 · key success, error
- Tabel (model Prisma): adminUser, technician
- Side effect: — · Integrasi: FCM/WebPush
- Service: server/services/fcm-push.service.ts
- Konsumen: web — · Flutter technician

#### `GET /api/technician/sessions`
- Sumber: [route.ts](../../backend/src/app/api/technician/sessions/route.ts#L62) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: query search, routerId, source, page, limit
- Response: status 200/401 · key error, sessions, pagination, page, totalPages
- Tabel (model Prisma): pppoeUser, adminUser, technician
- Side effect: — · Integrasi: MikroTik
- Service: server/services/technician/connectivity.service.ts
- Konsumen: web app/teknisi/(portal)/online/page.tsx · Flutter —

#### `GET /api/technician/tickets`
- Sumber: [route.ts](../../backend/src/app/api/technician/tickets/route.ts#L34) · Risk **LOW** · Phase 3
- Auth: technician-jwt
- Request: query ticketId, status, priority, mine, search
- Response: status 200/401/404 · key error, tickets
- Tabel (model Prisma): ticket, ticketMessage, adminUser, technician
- Service: server/services/technician-area.service.ts
- Konsumen: web app/teknisi/(portal)/dashboard/page.tsx, app/teknisi/(portal)/tickets/page.tsx · Flutter technician

#### `PATCH /api/technician/tickets`
- Sumber: [route.ts](../../backend/src/app/api/technician/tickets/route.ts#L105) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt
- Request: body ticketId, action, status, message, attachments, isInternal
- Response: status 200/400/401/403/404/409 · key error, ticket, message
- Tabel (model Prisma): ticket, ticketMessage, adminUser, technician
- Side effect: ticket.update, ticketMessage.create · Integrasi: FCM/WebPush
- Service: server/services/notifications/admin-notification.service.ts, server/services/technician-area.service.ts, server/services/push-notification.service.ts
- Konsumen: web app/teknisi/(portal)/dashboard/page.tsx, app/teknisi/(portal)/tickets/page.tsx · Flutter technician

#### `POST /api/technician/upload`
- Sumber: [route.ts](../../backend/src/app/api/technician/upload/route.ts#L55) · Risk **MEDIUM** · Phase 6
- Auth: technician-jwt
- Request: body file (form), type (form)
- Response: status 200/400/401/500 · key error, success, PNG, url
- Tabel (model Prisma): adminUser, technician
- Konsumen: web app/teknisi/(portal)/register/page.tsx, app/teknisi/(portal)/tickets/page.tsx · Flutter technician

### telegram

#### `GET /api/telegram/backup-status`
- Sumber: [route.ts](../../backend/src/app/api/telegram/backup-status/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key success, enabled, canRun, problems, schedule, error
- Tabel (model Prisma): telegramBackupSettings, cronScheduleConfig, cronHistory, backupHistory
- Side effect: — · Integrasi: Telegram
- Service: server/cron/telegram-backup.ts
- Konsumen: web app/admin/settings/telegram/page.tsx · Flutter —

#### `GET /api/telegram/bot-settings`
- Sumber: [route.ts](../../backend/src/app/api/telegram/bot-settings/route.ts#L14) · Risk **LOW** · Phase 3
- Auth: permission, api-key · Permission: settings.view
- Response: status 200/500 · key enabled, botToken, webhookSecret, allowedChatIds, enableRedaman, enableCekPelanggan, enableStart, webhook, error
- Side effect: — · Integrasi: Telegram
- Service: server/services/notifications/telegram-bot.service.ts
- Konsumen: web app/admin/settings/telegram-bot/page.tsx · Flutter admin

#### `POST /api/telegram/bot-settings`
- Sumber: [route.ts](../../backend/src/app/api/telegram/bot-settings/route.ts#L53) · Risk **MEDIUM** · Phase 6
- Auth: permission, api-key · Permission: settings.edit
- Request: body enabled, botToken, allowedChatIds, enableRedaman, enableCekPelanggan, enableStart, regenerateSecret
- Response: status 200/400/500 · key error, success, settings
- Side effect: — · Integrasi: Telegram
- Service: server/services/notifications/telegram-bot.service.ts
- Konsumen: web app/admin/settings/telegram-bot/page.tsx · Flutter admin

#### `PUT /api/telegram/bot-settings`
- Sumber: [route.ts](../../backend/src/app/api/telegram/bot-settings/route.ts#L100) · Risk **MEDIUM** · Phase 6
- Auth: permission, api-key · Permission: settings.edit
- Request: body action
- Response: status 200/400/500 · key error, success, message, webhookUrl
- Tabel (model Prisma): company
- Side effect: — · Integrasi: Telegram
- Service: server/services/notifications/telegram-bot.service.ts
- Konsumen: web app/admin/settings/telegram-bot/page.tsx · Flutter admin

#### `POST /api/telegram/send-backup`
- Sumber: [route.ts](../../backend/src/app/api/telegram/send-backup/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body backupId
- Response: status 200/400/404/500 · key error, success, message
- Tabel (model Prisma): telegramBackupSettings, backupHistory
- Side effect: — · Integrasi: Telegram
- Service: server/services/notifications/telegram.service.ts
- Konsumen: web — · Flutter admin

#### `POST /api/telegram/send-health`
- Sumber: [route.ts](../../backend/src/app/api/telegram/send-health/route.ts#L7) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Response: status 200/400/500 · key error, success, message
- Tabel (model Prisma): telegramBackupSettings · raw SQL
- Side effect: — · Integrasi: Telegram
- Service: server/services/notifications/telegram.service.ts
- Konsumen: web — · Flutter —

#### `GET /api/telegram/settings`
- Sumber: [route.ts](../../backend/src/app/api/telegram/settings/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: settings.view
- Response: status 200/500 · key enabled, botToken, chatId, backupTopicId, healthTopicId, schedule, scheduleTime, keepLastN, error
- Tabel (model Prisma): telegramBackupSettings
- Side effect: — · Integrasi: Telegram
- Konsumen: web app/admin/settings/telegram/page.tsx · Flutter admin

#### `POST /api/telegram/settings`
- Sumber: [route.ts](../../backend/src/app/api/telegram/settings/route.ts#L39) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body enabled, botToken, chatId, backupTopicId, healthTopicId, schedule, scheduleTime, keepLastN
- Response: status 200/400/500 · key error, success, settings
- Tabel (model Prisma): telegramBackupSettings
- Side effect: telegramBackupSettings.deleteMany, telegramBackupSettings.create · Integrasi: Telegram
- Konsumen: web app/admin/settings/telegram/page.tsx · Flutter admin

#### `POST /api/telegram/test`
- Sumber: [route.ts](../../backend/src/app/api/telegram/test/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body botToken, chatId, backupTopicId, healthTopicId
- Response: status 200/400/500 · key error, success, message, results
- Side effect: — · Integrasi: Telegram
- Service: server/services/notifications/telegram.service.ts
- Konsumen: web app/admin/settings/telegram/page.tsx · Flutter admin

#### `POST /api/telegram/test-backup`
- Sumber: [route.ts](../../backend/src/app/api/telegram/test-backup/route.ts#L14) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body botToken, chatId, backupTopicId
- Response: status 200/400/500 · key error, success, message, filename, filesize
- Tabel (model Prisma): telegramBackupSettings
- Side effect: — · Integrasi: Telegram
- Service: server/services/backup.service.ts, server/services/notifications/telegram.service.ts
- Konsumen: web app/admin/settings/telegram/page.tsx · Flutter admin

#### `GET /api/telegram/webhook`
- Sumber: [route.ts](../../backend/src/app/api/telegram/webhook/route.ts#L50) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Response: status 200 · key ok, message
- Side effect: — · Integrasi: Telegram
- Konsumen: web — · Flutter —

#### `POST /api/telegram/webhook`
- Sumber: [route.ts](../../backend/src/app/api/telegram/webhook/route.ts#L13) · Risk **MEDIUM** · Phase 6
- Auth: webhook-signature, api-key
- Response: status 200 · key ok, message, error
- Side effect: — · Integrasi: Telegram
- Service: server/services/notifications/telegram-bot.service.ts
- Konsumen: web — · Flutter —

### tickets

#### `DELETE /api/tickets`
- Sumber: [route.ts](../../backend/src/app/api/tickets/route.ts#L460) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: query id
- Response: status 200/400/500 · key error, message
- Tabel (model Prisma): ticket
- Side effect: ticket.delete
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/admin/tickets/page.tsx (+3) · Flutter admin, customer

#### `GET /api/tickets`
- Sumber: [route.ts](../../backend/src/app/api/tickets/route.ts#L80) · Risk **LOW** · Phase 3
- Auth: permission, customer-session · Permission: customers.view
- Request: query id, customerId, status, priority, categoryId, search
- Response: status 200/500 · key error
- Tabel (model Prisma): customerSession, ticket, technician, adminUser
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/admin/tickets/page.tsx (+3) · Flutter admin, customer

#### `POST /api/tickets`
- Sumber: [route.ts](../../backend/src/app/api/tickets/route.ts#L205) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body customerId, customerName, customerEmail, customerPhone, subject, description, categoryId, priority, attachments, latitude, longitude, locationTag
- Response: status 200/400/500 · key error
- Tabel (model Prisma): ticket, ticketMessage, whatsapp_providers, whatsapp_history
- Side effect: ticket.create, ticketMessage.create, whatsapp_history.create · Integrasi: WhatsApp, FCM/WebPush
- Service: server/services/notifications/admin-notification.service.ts, server/services/push-notification.service.ts
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/admin/tickets/page.tsx (+3) · Flutter admin, customer

#### `PUT /api/tickets`
- Sumber: [route.ts](../../backend/src/app/api/tickets/route.ts#L325) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body id, status, priority, categoryId, assignedToId, assignedToType, subject, description, estimatedRepair
- Response: status 200/400/404/500 · key error
- Tabel (model Prisma): ticket, adminUser
- Side effect: ticket.update · Integrasi: FCM/WebPush
- Service: server/services/collector-notification.service.ts, server/services/agent-notification.service.ts, server/services/push-notification.service.ts
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/admin/tickets/page.tsx (+3) · Flutter admin, customer

#### `DELETE /api/tickets/categories`
- Sumber: [route.ts](../../backend/src/app/api/tickets/categories/route.ts#L208) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: query id
- Response: status 200/400/500 · key error, message
- Tabel (model Prisma): ticket, ticketCategory
- Side effect: ticketCategory.delete
- Konsumen: web app/admin/tickets/categories/page.tsx, app/agen/tickets/page.tsx (+1) · Flutter admin, agent, collector, customer

#### `GET /api/tickets/categories`
- Sumber: [route.ts](../../backend/src/app/api/tickets/categories/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission, agent-jwt, customer-session · Permission: customers.view
- Request: query isActive
- Response: status 200/500 · key error, details
- Tabel (model Prisma): customerSession, ticketCategory
- Konsumen: web app/admin/tickets/categories/page.tsx, app/agen/tickets/page.tsx (+1) · Flutter admin, agent, collector, customer

#### `POST /api/tickets/categories`
- Sumber: [route.ts](../../backend/src/app/api/tickets/categories/route.ts#L73) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body name, description, color, isActive
- Response: status 200/400/409/500 · key error
- Tabel (model Prisma): ticketCategory
- Side effect: ticketCategory.create
- Konsumen: web app/admin/tickets/categories/page.tsx, app/agen/tickets/page.tsx (+1) · Flutter admin, agent, collector, customer

#### `PUT /api/tickets/categories`
- Sumber: [route.ts](../../backend/src/app/api/tickets/categories/route.ts#L120) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body id, name, description, color, isActive
- Response: status 200/400/409/500/503 · key error, details
- Tabel (model Prisma): ticketCategory
- Side effect: ticketCategory.create, ticketCategory.update
- Konsumen: web app/admin/tickets/categories/page.tsx, app/agen/tickets/page.tsx (+1) · Flutter admin, agent, collector, customer

#### `POST /api/tickets/dispatch`
- Sumber: [route.ts](../../backend/src/app/api/tickets/dispatch/route.ts#L17) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body customerId, customerName, customerPhone, customerAddress, subject, description, categoryId, priority, routerId, oltId, odcId, odpId, latitude, longitude, attachments, areaId, technicianIds
- Response: status 200/400/500 · key error, customerPhone, success, ticket
- Tabel (model Prisma): adminUser, technician, pppoeArea, ticket, router, networkOLT, networkODC, networkODP, ticketMessage
- Side effect: ticket.create, ticketMessage.create · Integrasi: WhatsApp, FCM/WebPush
- Service: server/services/notifications/whatsapp.service.ts, server/services/notifications/admin-notification.service.ts, server/services/push-notification.service.ts
- Konsumen: web app/admin/tickets/page.tsx · Flutter admin

#### `GET /api/tickets/dispatch-data`
- Sumber: [route.ts](../../backend/src/app/api/tickets/dispatch-data/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query customerSearch
- Response: status 200/500 · key technicians, areas, routers, odcs, customers, error
- Tabel (model Prisma): adminUser, technician, ticketCategory, router, networkOLT, networkODC, networkODP, pppoeUser, pppoeCustomer, pppoeArea
- Service: server/services/technician-area.service.ts
- Konsumen: web app/admin/tickets/page.tsx · Flutter —

#### `DELETE /api/tickets/messages`
- Sumber: [route.ts](../../backend/src/app/api/tickets/messages/route.ts#L301) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: query id
- Response: status 200/400/500 · key error, message
- Tabel (model Prisma): ticketMessage
- Side effect: ticketMessage.delete
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/pelanggan/tickets/[id]/page.tsx · Flutter admin, customer

#### `GET /api/tickets/messages`
- Sumber: [route.ts](../../backend/src/app/api/tickets/messages/route.ts#L86) · Risk **LOW** · Phase 3
- Auth: permission, customer-session
- Request: query ticketId, includeInternal
- Response: status 200/400/401/404/500 · key error
- Tabel (model Prisma): ticket, ticketMessage, customerSession
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/pelanggan/tickets/[id]/page.tsx · Flutter admin, customer

#### `POST /api/tickets/messages`
- Sumber: [route.ts](../../backend/src/app/api/tickets/messages/route.ts#L135) · Risk **MEDIUM** · Phase 6
- Auth: permission, customer-session
- Response: status 200/400/401/404/500 · key error
- Tabel (model Prisma): ticket, ticketMessage, customerSession, whatsapp_providers, whatsapp_history
- Side effect: ticketMessage.create, ticket.update, whatsapp_history.create · Integrasi: WhatsApp, FCM/WebPush
- Service: server/services/notifications/admin-notification.service.ts, server/services/agent-notification.service.ts, server/services/push-notification.service.ts
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/pelanggan/tickets/[id]/page.tsx · Flutter admin, customer

#### `GET /api/tickets/stats`
- Sumber: [route.ts](../../backend/src/app/api/tickets/stats/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query customerId
- Response: status 200/500 · key total, byStatus, inProgress, waitingCustomer, resolved, closed, error
- Tabel (model Prisma): ticket, ticketCategory
- Konsumen: web app/admin/tickets/page.tsx · Flutter —

#### `POST /api/tickets/upload`
- Sumber: [route.ts](../../backend/src/app/api/tickets/upload/route.ts#L33) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body file (form)
- Response: status 200/400/429/500 · key success, error, PNG, url, filename
- Konsumen: web app/admin/tickets/[id]/page.tsx, app/admin/tickets/page.tsx · Flutter admin

### tracking

#### `POST /api/tracking/break`
- Sumber: [route.ts](../../backend/src/app/api/tracking/break/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: employee-jwt
- Request: body action
- Response: status 200/400/404/409/500 · key success, error, onBreak
- Tabel (model Prisma): attendance, attendanceBreak
- Side effect: attendanceBreak.create, attendanceBreak.update
- Service: server/services/attendance.service.ts
- Konsumen: web — · Flutter collector, technician

#### `DELETE /api/tracking/consent`
- Sumber: [route.ts](../../backend/src/app/api/tracking/consent/route.ts#L36) · Risk **MEDIUM** · Phase 6
- Auth: employee-jwt
- Response: status 200/404/500 · key success, error
- Tabel (model Prisma): trackingConsent
- Side effect: trackingConsent.updateMany
- Service: server/services/attendance.service.ts
- Konsumen: web — · Flutter collector, technician

#### `POST /api/tracking/consent`
- Sumber: [route.ts](../../backend/src/app/api/tracking/consent/route.ts#L9) · Risk **MEDIUM** · Phase 6
- Auth: employee-jwt
- Request: body deviceInfo
- Response: status 200/404/409/500 · key success, error, version
- Tabel (model Prisma): trackingConsent
- Side effect: trackingConsent.create
- Service: server/services/attendance.service.ts, server/services/tracking.service.ts
- Konsumen: web — · Flutter collector, technician

#### `POST /api/tracking/ping`
- Sumber: [route.ts](../../backend/src/app/api/tracking/ping/route.ts#L12) · Risk **MEDIUM** · Phase 6
- Auth: employee-jwt
- Request: body points
- Response: status 200/404/500 · key success, error, accepted, trackingActive, reason
- Service: server/services/attendance.service.ts, server/services/tracking.service.ts
- Konsumen: web — · Flutter collector, technician

#### `GET /api/tracking/status`
- Sumber: [route.ts](../../backend/src/app/api/tracking/status/route.ts#L8) · Risk **LOW** · Phase 3
- Auth: employee-jwt
- Response: status 200/404/500 · key success, error
- Service: server/services/attendance.service.ts, server/services/tracking.service.ts
- Konsumen: web — · Flutter collector, technician

### upload

#### `POST /api/upload/banner`
- Sumber: [route.ts](../../backend/src/app/api/upload/banner/route.ts#L25) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body file (form)
- Response: status 200/400/500 · key success, error, JPG, AVIF, url, originalSize, finalSize
- Konsumen: web app/admin/settings/promo-banner/page.tsx · Flutter admin

#### `POST /api/upload/logo`
- Sumber: [route.ts](../../backend/src/app/api/upload/logo/route.ts#L8) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: settings.edit
- Request: body file (form)
- Response: status 200/400/500 · key success, error, JPG, WebP, url, filename
- Konsumen: web app/admin/download-apk/page.tsx, app/admin/settings/company/page.tsx · Flutter admin

#### `POST /api/upload/payment-proof`
- Sumber: [route.ts](../../backend/src/app/api/upload/payment-proof/route.ts#L37) · Risk **MEDIUM** · Phase 7
- Auth: tidak terdeteksi
- Request: body file (form)
- Response: status 200/400/429/500 · key success, error, PNG, url, filename
- Konsumen: web app/agen/dashboard/page.tsx, app/pay-manual/[token]/page.tsx (+1) · Flutter agent

#### `POST /api/upload/pppoe-customer`
- Sumber: [route.ts](../../backend/src/app/api/upload/pppoe-customer/route.ts#L10) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: customers.edit
- Request: body file (form), type (form)
- Response: status 200/400/500 · key success, error, PNG, url, filename
- Konsumen: web app/admin/pppoe/users/new/page.tsx, components/UserDetailModal.tsx (+1) · Flutter admin

### uploads

#### `GET /api/uploads/banners/[filename]`
- Sumber: [route.ts](../../backend/src/app/api/uploads/banners/%5Bfilename%5D/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: path [filename]
- Response: status 200/400/404/500
- Konsumen: web — · Flutter —

#### `GET /api/uploads/logos/[filename]`
- Sumber: [route.ts](../../backend/src/app/api/uploads/logos/%5Bfilename%5D/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: path [filename]
- Response: status 200/400/404/500
- Konsumen: web — · Flutter —

### users

#### `GET /api/users/list`
- Sumber: [route.ts](../../backend/src/app/api/users/list/route.ts#L5) · Risk **LOW** · Phase 3
- Auth: permission · Permission: customers.view
- Request: query status, profileId, routerId, address, name, search, odpIds
- Response: status 200/500 · key success, users, filters, routers, odps, error
- Tabel (model Prisma): odpCustomerAssignment, pppoeUser, pppoeProfile, router, networkODP
- Konsumen: web app/admin/whatsapp/send/page.tsx · Flutter admin

### voucher-templates

#### `GET /api/voucher-templates`
- Sumber: [route.ts](../../backend/src/app/api/voucher-templates/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: vouchers.view
- Response: status 200/500 · key error
- Tabel (model Prisma): voucherTemplate
- Konsumen: web app/admin/hotspot/template/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `POST /api/voucher-templates`
- Sumber: [route.ts](../../backend/src/app/api/voucher-templates/route.ts#L29) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: hotspot.manage
- Request: body name, htmlTemplate, isDefault, isActive
- Response: status 200/201/400/500 · key error
- Tabel (model Prisma): voucherTemplate
- Side effect: voucherTemplate.updateMany, voucherTemplate.create
- Konsumen: web app/admin/hotspot/template/page.tsx, app/admin/hotspot/voucher/page.tsx · Flutter admin

#### `DELETE /api/voucher-templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/voucher-templates/%5Bid%5D/route.ts#L89) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: vouchers.delete
- Request: path [id]
- Response: status 200/404/500 · key success, error
- Tabel (model Prisma): voucherTemplate
- Side effect: voucherTemplate.delete
- Konsumen: web app/admin/hotspot/template/page.tsx · Flutter admin

#### `GET /api/voucher-templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/voucher-templates/%5Bid%5D/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: vouchers.view
- Request: path [id]
- Response: status 200/404/500 · key error
- Tabel (model Prisma): voucherTemplate
- Konsumen: web app/admin/hotspot/template/page.tsx · Flutter admin

#### `PUT /api/voucher-templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/voucher-templates/%5Bid%5D/route.ts#L37) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: hotspot.manage
- Request: path [id] · body name, htmlTemplate, isDefault, isActive
- Response: status 200/404/500 · key error
- Tabel (model Prisma): voucherTemplate
- Side effect: voucherTemplate.updateMany, voucherTemplate.update
- Konsumen: web app/admin/hotspot/template/page.tsx · Flutter admin

#### `GET /api/voucher-templates/presets`
- Sumber: [route.ts](../../backend/src/app/api/voucher-templates/presets/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: permission · Permission: vouchers.view
- Response: status 200 · key success, presets
- Konsumen: web app/admin/hotspot/template/page.tsx · Flutter admin

#### `POST /api/voucher-templates/presets`
- Sumber: [route.ts](../../backend/src/app/api/voucher-templates/presets/route.ts#L18) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: hotspot.manage
- Request: body keys
- Response: status 200/500 · key success, installed, skipped, message, error
- Tabel (model Prisma): voucherTemplate
- Side effect: voucherTemplate.create
- Konsumen: web app/admin/hotspot/template/page.tsx · Flutter admin

### whatsapp

#### `POST /api/whatsapp/broadcast`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/broadcast/route.ts#L32) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.broadcast
- Request: body userIds, message, subject, channel, delay
- Response: status 200/400/500 · key success, error, message, total, successCount, results, email
- Tabel (model Prisma): pppoeUser, company
- Side effect: — · Integrasi: WhatsApp, Email
- Service: server/services/notifications/whatsapp.service.ts, server/services/notifications/email.service.ts, server/services/activity-log.service.ts
- Konsumen: web app/admin/whatsapp/send/page.tsx · Flutter admin

#### `POST /api/whatsapp/broadcast-invoice`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/broadcast-invoice/route.ts#L36) · Risk **HIGH** · Phase 7
- Auth: permission · Permission: whatsapp.broadcast
- Request: body invoiceIds, channel
- Response: status 200/400/500 · key success, error
- Tabel (model Prisma): invoice, company, whatsapp_templates
- Side effect: invoice.update · Integrasi: WhatsApp, Email
- Service: server/services/activity-log.service.ts, server/services/notifications/whatsapp.service.ts, server/services/notifications/email.service.ts
- Konsumen: web app/admin/invoices/page.tsx · Flutter admin

#### `GET /api/whatsapp/history`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/history/route.ts#L6) · Risk **LOW** · Phase 3
- Auth: permission · Permission: whatsapp.view
- Request: query page, limit, status, search
- Response: status 200/500 · key success, data, pagination, limit, totalPages, error
- Tabel (model Prisma): whatsapp_history
- Side effect: — · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/history/page.tsx · Flutter admin

#### `GET /api/whatsapp/providers`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/route.ts#L7) · Risk **LOW** · Phase 3
- Auth: permission · Permission: whatsapp.providers
- Response: status 200/500 · key error
- Tabel (model Prisma): whatsapp_providers
- Side effect: — · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter admin

#### `POST /api/whatsapp/providers`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/route.ts#L26) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.providers
- Request: body name, type, apiKey, apiUrl, senderNumber, description, isActive, priority
- Response: status 200/201/400/500 · key error
- Tabel (model Prisma): whatsapp_providers
- Side effect: whatsapp_providers.create · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter admin

#### `DELETE /api/whatsapp/providers/[id]`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/%5Bid%5D/route.ts#L45) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.providers
- Request: path [id]
- Response: status 200/500 · key success, error
- Tabel (model Prisma): whatsapp_providers
- Side effect: whatsapp_providers.delete · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter —

#### `PUT /api/whatsapp/providers/[id]`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/%5Bid%5D/route.ts#L10) · Risk **MEDIUM** · Phase 6
- Auth: permission, api-key · Permission: whatsapp.providers
- Request: path [id] · body name, type, apiKey, apiUrl, senderNumber, description, isActive, priority
- Response: status 200/500 · key error
- Tabel (model Prisma): whatsapp_providers
- Side effect: whatsapp_providers.update · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter —

#### `GET /api/whatsapp/providers/[id]/qr`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/%5Bid%5D/qr/route.ts#L11) · Risk **LOW** · Phase 3
- Auth: permission, api-key · Permission: whatsapp.providers
- Request: path [id]
- Response: status 200/202/400/404/422/500 · key error, mpwaResponse, status, details, alreadyConnected, message, waiting
- Tabel (model Prisma): whatsapp_providers
- Side effect: — · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter admin

#### `POST /api/whatsapp/providers/[id]/restart`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/%5Bid%5D/restart/route.ts#L11) · Risk **MEDIUM** · Phase 6
- Auth: permission, api-key · Permission: whatsapp.providers
- Request: path [id]
- Response: status 200/400/404/500 · key error, GOWA, success, message, details
- Tabel (model Prisma): whatsapp_providers
- Side effect: — · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter admin

#### `GET /api/whatsapp/providers/[id]/status`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/%5Bid%5D/status/route.ts#L12) · Risk **LOW** · Phase 3
- Auth: permission, api-key · Permission: whatsapp.providers
- Request: path [id]
- Response: status 200/404/500 · key error, status, connected, phone, name
- Tabel (model Prisma): whatsapp_providers
- Side effect: — · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter admin

#### `POST /api/whatsapp/providers/[id]/test`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/providers/%5Bid%5D/test/route.ts#L13) · Risk **MEDIUM** · Phase 6
- Auth: permission, api-key · Permission: whatsapp.providers
- Request: path [id] · body phone
- Response: status 200/400/404/500 · key success, error, response, provider, name, type
- Tabel (model Prisma): whatsapp_providers, whatsapp_history
- Side effect: whatsapp_history.create · Integrasi: WhatsApp
- Konsumen: web — · Flutter admin

#### `GET /api/whatsapp/reminder-settings`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/reminder-settings/route.ts#L9) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.view
- Response: status 200/500 · key success, error
- Tabel (model Prisma): whatsapp_reminder_settings
- Side effect: whatsapp_reminder_settings.create · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/notifications/page.tsx · Flutter admin

#### `PUT /api/whatsapp/reminder-settings`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/reminder-settings/route.ts#L57) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.templates
- Request: body enabled, reminderDays, reminderTime, otpEnabled, otpExpiry, batchSize, batchDelay, randomize
- Response: status 200/400/500 · key success, error, 0, 09
- Tabel (model Prisma): whatsapp_reminder_settings
- Side effect: whatsapp_reminder_settings.update, whatsapp_reminder_settings.create · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/notifications/page.tsx · Flutter admin

#### `POST /api/whatsapp/send`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/send/route.ts#L6) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.send
- Request: body phone, message
- Response: status 200/400/429/500 · key success, error, provider, attempts, response, detail
- Side effect: — · Integrasi: WhatsApp
- Service: server/services/notifications/whatsapp.service.ts
- Konsumen: web app/admin/whatsapp/send/page.tsx · Flutter admin

#### `GET /api/whatsapp/templates`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/templates/route.ts#L487) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.templates, whatsapp.send
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): whatsapp_templates
- Side effect: whatsapp_templates.create · Integrasi: WhatsApp
- Service: server/services/notifications/voucher-order-templates.ts
- Konsumen: web app/admin/whatsapp/send/page.tsx, app/admin/whatsapp/templates/page.tsx · Flutter admin, collector

#### `POST /api/whatsapp/templates`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/templates/route.ts#L560) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.templates
- Request: body name, type, message, isActive
- Response: status 200/400/500 · key success, error, type, data
- Tabel (model Prisma): whatsapp_templates
- Side effect: whatsapp_templates.create · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/send/page.tsx, app/admin/whatsapp/templates/page.tsx · Flutter admin, collector

#### `DELETE /api/whatsapp/templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/templates/%5Bid%5D/route.ts#L42) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.templates
- Request: path [id]
- Response: status 200/500 · key success, message, error
- Tabel (model Prisma): whatsapp_templates
- Side effect: whatsapp_templates.delete · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/templates/page.tsx · Flutter admin

#### `PUT /api/whatsapp/templates/[id]`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/templates/%5Bid%5D/route.ts#L6) · Risk **MEDIUM** · Phase 6
- Auth: permission · Permission: whatsapp.templates
- Request: path [id] · body name, type, message, isActive
- Response: status 200/500 · key success, data, error
- Tabel (model Prisma): whatsapp_templates
- Side effect: whatsapp_templates.update · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/templates/page.tsx · Flutter admin

#### `GET /api/whatsapp/webhook`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/webhook/route.ts#L54) · Risk **LOW** · Phase 3
- Auth: tidak terdeteksi
- Request: query challenge, hub.challenge
- Response: status 200 · key status, endpoint
- Side effect: — · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter —

#### `POST /api/whatsapp/webhook`
- Sumber: [route.ts](../../backend/src/app/api/whatsapp/webhook/route.ts#L16) · Risk **HIGH** · Phase 6 · Temuan R-19
- Auth: tidak terdeteksi
- Request: body user_code, device_id, deviceId, pushName, device, sender, session, payload, from, message, text, phone
- Response: status 200 · key received
- Tabel (model Prisma): whatsapp_history
- Side effect: whatsapp_history.create · Integrasi: WhatsApp
- Konsumen: web app/admin/whatsapp/providers/page.tsx · Flutter —

