# 08 — Feature Parity Matrix

Satu baris per endpoint. Status yang dipakai: `NOT STARTED`, `IN PROGRESS`, `IMPLEMENTED`, `TESTED`, `PARITY VERIFIED`, `BLOCKED`, `READY FOR CUTOVER`.
Rust endpoint direncanakan memakai path yang sama persis; kolomnya diisi saat sudah ada implementasi.

Kolom Blocker merujuk ke [risk register](10-security-risk-register.md): temuan yang harus diputuskan (diperbaiki dulu atau perilakunya ditiru) sebelum endpoint dimigrasikan.

Fitur non-HTTP (cron, worker, konfigurasi FreeRADIUS) dilacak di [05](05-cronjob-inventory.md).

## Rekap

25 endpoint berstatus `PARITY VERIFIED` terhadap backend lama dengan data sintetis lokal (`compat/diff.mjs`). Belum ada yang `READY FOR CUTOVER`. Selebihnya `NOT STARTED`.

| Phase | Endpoint | Status |
|---:|---:|---|
| 2 | 80 | NOT STARTED |
| 3 | 235 | NOT STARTED |
| 4 | 198 | NOT STARTED |
| 5 | 10 | NOT STARTED |
| 6 | 195 | NOT STARTED |
| 7 | 93 | NOT STARTED |
| 8 | 18 | NOT STARTED |

## addon-types

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| addon-types | addon-types | `GET /api/addon-types` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 3 | — |
| addon-types | addon-types | `POST /api/addon-types` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 6 | — |
| addon-types | addon-types | `DELETE /api/addon-types/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| addon-types | addon-types | `PUT /api/addon-types/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |

## admin

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| admin | activity-logs | `GET /api/admin/activity-logs` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | agent-deposits | `GET /api/admin/agent-deposits` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | agent-deposits | `PATCH /api/admin/agent-deposits` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | apk file | `GET /api/admin/apk/file` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | apk release | `GET /api/admin/apk/release` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | apk release | `POST /api/admin/apk/release` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | apk source | `GET /api/admin/apk/source` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | apk source | `PUT /api/admin/apk/source` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | apk status | `GET /api/admin/apk/status` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | apk trigger | `GET /api/admin/apk/trigger` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | apk trigger | `POST /api/admin/apk/trigger` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | attendance | `GET /api/admin/attendance` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | attendance | `POST /api/admin/attendance` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | attendance | `PATCH /api/admin/attendance/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | attendance report | `GET /api/admin/attendance/report` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | auth logout-log | `POST /api/admin/auth/logout-log` | — | — | — | NOT STARTED | — | — | — | Phase 8 | — |
| admin | auth pre-login | `POST /api/admin/auth/pre-login` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 8 | — |
| admin | auth verify | `POST /api/admin/auth/verify` | — | 1 file | — | NOT STARTED | — | — | — | Phase 8 | — |
| admin | auth verify-2fa | `POST /api/admin/auth/verify-2fa` | — | 1 file | — | NOT STARTED | — | — | — | Phase 8 | — |
| admin | cash-advances | `GET /api/admin/cash-advances` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | cash-advances | `POST /api/admin/cash-advances` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | cash-advances cancel | `POST /api/admin/cash-advances/[id]/cancel` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | cash-advances decide | `POST /api/admin/cash-advances/[id]/decide` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | cash-advances disburse | `POST /api/admin/cash-advances/[id]/disburse` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | cash-advances repay | `POST /api/admin/cash-advances/[id]/repay` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | cloudflare-tunnel | `GET /api/admin/cloudflare-tunnel` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | cloudflare-tunnel | `POST /api/admin/cloudflare-tunnel` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | R-08 |
| admin | download-apk | `GET /api/admin/download-apk` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | employees | `GET /api/admin/employees` | — | 4 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | employees | `POST /api/admin/employees` | — | 4 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | employees | `PATCH /api/admin/employees/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | employees face | `DELETE /api/admin/employees/[id]/face` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | evoucher orders | `GET /api/admin/evoucher/orders` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | evoucher orders cancel | `POST /api/admin/evoucher/orders/[id]/cancel` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | evoucher orders resend | `POST /api/admin/evoucher/orders/[id]/resend` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | evoucher orders bulk-delete | `POST /api/admin/evoucher/orders/bulk-delete` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | external-tasks failed | `GET /api/admin/external-tasks/failed` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | external-tasks retry | `POST /api/admin/external-tasks/retry` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | external-tasks stats | `GET /api/admin/external-tasks/stats` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | invoices import | `GET /api/admin/invoices/import` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | invoices import | `POST /api/admin/invoices/import` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | ippool | `DELETE /api/admin/ippool` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 6 | — |
| admin | ippool | `GET /api/admin/ippool` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 3 | — |
| admin | ippool | `POST /api/admin/ippool` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 6 | — |
| admin | ippool | `DELETE /api/admin/ippool/[...path]` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | ippool | `GET /api/admin/ippool/[...path]` | — | — | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | ippool | `POST /api/admin/ippool/[...path]` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | ippool | `PUT /api/admin/ippool/[...path]` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | isolate-user | `POST /api/admin/isolate-user` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | isolated-users | `GET /api/admin/isolated-users` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | laporan | `GET /api/admin/laporan` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | olt model-profiles | `GET /api/admin/olt/model-profiles` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | olt test-connection | `POST /api/admin/olt/test-connection` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | ont-removal-tasks | `GET /api/admin/ont-removal-tasks` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | ont-removal-tasks | `POST /api/admin/ont-removal-tasks` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | ont-removal-tasks | `PATCH /api/admin/ont-removal-tasks/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | ont-removal-tasks assignees | `GET /api/admin/ont-removal-tasks/assignees` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | payment-proofs | `GET /api/admin/payment-proofs` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | payment-proofs verify | `PUT /api/admin/payment-proofs/[id]/verify` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll payslips | `DELETE /api/admin/payroll/payslips/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll payslips | `POST /api/admin/payroll/payslips/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll periods | `GET /api/admin/payroll/periods` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | payroll periods | `POST /api/admin/payroll/periods` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll periods | `DELETE /api/admin/payroll/periods/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll periods | `GET /api/admin/payroll/periods/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | payroll periods approve | `POST /api/admin/payroll/periods/[id]/approve` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll periods generate | `POST /api/admin/payroll/periods/[id]/generate` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll periods pay | `POST /api/admin/payroll/periods/[id]/pay` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | payroll profiles | `GET /api/admin/payroll/profiles` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | payroll profiles | `PUT /api/admin/payroll/profiles/[employeeId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | permissions sync | `POST /api/admin/permissions/sync` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | pppoe radius-sync | `GET /api/admin/pppoe/radius-sync` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | pppoe radius-sync | `POST /api/admin/pppoe/radius-sync` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | pppoe repair-auto-stop | `GET /api/admin/pppoe/repair-auto-stop` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | pppoe repair-auto-stop | `POST /api/admin/pppoe/repair-auto-stop` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | pppoe sync-all-radius | `POST /api/admin/pppoe/sync-all-radius` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | pppoe users deposit | `GET /api/admin/pppoe/users/[id]/deposit` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | pppoe users deposit | `POST /api/admin/pppoe/users/[id]/deposit` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | profile 2fa | `DELETE /api/admin/profile/2fa` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | profile 2fa | `GET /api/admin/profile/2fa` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | profile 2fa | `POST /api/admin/profile/2fa` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | push-config | `DELETE /api/admin/push-config` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | push-config | `GET /api/admin/push-config` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | push-config | `POST /api/admin/push-config` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | push-notifications | `GET /api/admin/push-notifications` | — | — | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | push-notifications | `POST /api/admin/push-notifications` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | push-token | `DELETE /api/admin/push-token` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | push-token | `POST /api/admin/push-token` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | referrals | `GET /api/admin/referrals` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | referrals | `POST /api/admin/referrals/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | referrals config | `GET /api/admin/referrals/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | referrals config | `PUT /api/admin/referrals/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | registrations | `GET /api/admin/registrations` | `GET /api/admin/registrations` | 2 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| admin | registrations | `DELETE /api/admin/registrations/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | registrations approve | `POST /api/admin/registrations/[id]/approve` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| admin | registrations mark-installed | `POST /api/admin/registrations/[id]/mark-installed` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | registrations reject | `POST /api/admin/registrations/[id]/reject` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | search | `GET /api/admin/search` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | settings isolation | `GET /api/admin/settings/isolation` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | settings isolation | `PUT /api/admin/settings/isolation` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | settings isolation mikrotik-script | `GET /api/admin/settings/isolation/mikrotik-script` | — | — | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | shift-roster | `GET /api/admin/shift-roster` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | shift-roster | `POST /api/admin/shift-roster` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | shifts | `GET /api/admin/shifts` | — | 3 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | shifts | `POST /api/admin/shifts` | — | 3 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | shifts | `DELETE /api/admin/shifts/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | shifts | `PATCH /api/admin/shifts/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | suspend-requests | `GET /api/admin/suspend-requests` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | suspend-requests | `PUT /api/admin/suspend-requests/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | system changelog | `GET /api/admin/system/changelog` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | system changelog | `POST /api/admin/system/changelog` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | system freeradius-backup | `GET /api/admin/system/freeradius-backup` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | system freeradius-backup | `POST /api/admin/system/freeradius-backup` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | system freeradius-backup download | `GET /api/admin/system/freeradius-backup/download` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | system freeradius-backup restore | `POST /api/admin/system/freeradius-backup/restore` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | system freeradius-backup upload | `POST /api/admin/system/freeradius-backup/upload` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | system info | `GET /api/admin/system/info` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | technicians | `GET /api/admin/technicians` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 3 | — |
| admin | technicians | `POST /api/admin/technicians` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 6 | — |
| admin | technicians | `DELETE /api/admin/technicians/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | technicians | `PATCH /api/admin/technicians/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | technicians areas | `GET /api/admin/technicians/[id]/areas` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | technicians areas | `PUT /api/admin/technicians/[id]/areas` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | topup-requests | `GET /api/admin/topup-requests` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | topup-requests approve | `POST /api/admin/topup-requests/[id]/approve` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | topup-requests reject | `POST /api/admin/topup-requests/[id]/reject` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | tracking live | `GET /api/admin/tracking/live` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | tracking trail | `GET /api/admin/tracking/trail` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | users | `GET /api/admin/users` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| admin | users | `POST /api/admin/users` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | users | `DELETE /api/admin/users/[id]` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | users | `PUT /api/admin/users/[id]` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | users permissions | `DELETE /api/admin/users/[id]/permissions` | — | 4 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | users permissions | `GET /api/admin/users/[id]/permissions` | `GET /api/admin/users/[id]/permissions` | 4 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| admin | users permissions | `PUT /api/admin/users/[id]/permissions` | — | 4 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| admin | users renewal | `POST /api/admin/users/[id]/renewal` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| admin | work-locations | `GET /api/admin/work-locations` | — | 2 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| admin | work-locations | `POST /api/admin/work-locations` | — | 2 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | work-locations | `DELETE /api/admin/work-locations/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| admin | work-locations | `PATCH /api/admin/work-locations/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |

## agent

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| agent | dashboard | `GET /api/agent/dashboard` | — | 4 file | agent | NOT STARTED | — | — | — | Phase 7 | — |
| agent | deposit check | `GET /api/agent/deposit/check` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| agent | deposit create | `POST /api/agent/deposit/create` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 7 | — |
| agent | deposit manual-request | `POST /api/agent/deposit/manual-request` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 7 | — |
| agent | deposit payment-methods | `GET /api/agent/deposit/payment-methods` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 3 | — |
| agent | deposit webhook | `POST /api/agent/deposit/webhook` | — | — | — | NOT STARTED | — | — | — | Phase 7 | R-02 |
| agent | generate-voucher | `POST /api/agent/generate-voucher` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 7 | — |
| agent | login | `POST /api/agent/login` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 8 | R-06 |
| agent | logout | `POST /api/agent/logout` | — | — | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | notifications | `DELETE /api/agent/notifications` | — | 2 file | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | notifications | `GET /api/agent/notifications` | — | 2 file | agent | NOT STARTED | — | — | — | Phase 3 | — |
| agent | notifications | `PUT /api/agent/notifications` | — | 2 file | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | push-token | `DELETE /api/agent/push-token` | — | — | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | push-token | `POST /api/agent/push-token` | — | — | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | record-sales | `POST /api/agent/record-sales` | — | — | — | NOT STARTED | — | — | — | Phase 7 | — |
| agent | sessions | `GET /api/agent/sessions` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 3 | — |
| agent | tickets | `GET /api/agent/tickets` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 3 | — |
| agent | tickets | `POST /api/agent/tickets` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | tickets | `GET /api/agent/tickets/[id]` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 3 | — |
| agent | tickets | `POST /api/agent/tickets/[id]` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | tickets upload | `POST /api/agent/tickets/upload` | — | — | agent | NOT STARTED | — | — | — | Phase 6 | — |
| agent | verify-otp | `POST /api/agent/verify-otp` | — | 1 file | agent | NOT STARTED | — | — | — | Phase 8 | — |
| agent | voucher-templates | `GET /api/agent/voucher-templates` | — | — | agent | NOT STARTED | — | — | — | Phase 3 | — |
| agent | vouchers print-html | `POST /api/agent/vouchers/print-html` | — | — | agent | NOT STARTED | — | — | — | Phase 6 | — |

## attendance

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| attendance | me | `GET /api/attendance/me` | — | 1 file | collector, technician | NOT STARTED | — | — | — | Phase 3 | — |
| attendance | me check-in | `POST /api/attendance/me/check-in` | — | 1 file | collector, technician | NOT STARTED | — | — | — | Phase 6 | — |
| attendance | me check-out | `POST /api/attendance/me/check-out` | — | 1 file | collector, technician | NOT STARTED | — | — | — | Phase 6 | — |
| attendance | me face | `POST /api/attendance/me/face` | — | 1 file | collector, technician | NOT STARTED | — | — | — | Phase 6 | — |

## backup

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| backup | backup | `GET /api/backup` | — | — | admin | NOT STARTED | — | — | — | Phase 3 | — |
| backup | backup | `POST /api/backup` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| backup | create | `POST /api/backup/create` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| backup | delete | `DELETE /api/backup/delete/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| backup | download | `GET /api/backup/download/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| backup | health | `GET /api/backup/health` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| backup | history | `GET /api/backup/history` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| backup | restore | `POST /api/backup/restore` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| backup | telegram settings | `GET /api/backup/telegram/settings` | — | — | admin | NOT STARTED | — | — | — | Phase 3 | — |
| backup | telegram settings | `PUT /api/backup/telegram/settings` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| backup | telegram test | `POST /api/backup/telegram/test` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |

## billing

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| billing | first-invoice-preview | `POST /api/billing/first-invoice-preview` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |

## cash-advance

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cash-advance | me | `GET /api/cash-advance/me` | — | — | technician | NOT STARTED | — | — | — | Phase 3 | — |
| cash-advance | me | `POST /api/cash-advance/me` | — | — | technician | NOT STARTED | — | — | — | Phase 7 | — |

## collector

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| collector | auth login | `POST /api/collector/auth/login` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 8 | — |
| collector | auth logout | `POST /api/collector/auth/logout` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 8 | — |
| collector | auth session | `GET /api/collector/auth/session` | — | 3 file | collector | NOT STARTED | — | — | — | Phase 8 | — |
| collector | confirm-settlement | `DELETE /api/collector/confirm-settlement` | — | — | admin | NOT STARTED | — | — | — | Phase 7 | — |
| collector | confirm-settlement | `POST /api/collector/confirm-settlement` | — | — | admin | NOT STARTED | — | — | — | Phase 7 | — |
| collector | dashboard | `GET /api/collector/dashboard` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | history | `GET /api/collector/history` | — | — | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | isolir | `GET /api/collector/isolir` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | list | `GET /api/collector/list` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| collector | mark-paid | `POST /api/collector/mark-paid` | — | 2 file | collector | NOT STARTED | — | — | — | Phase 7 | — |
| collector | my-collections | `GET /api/collector/my-collections` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | my-settlements | `GET /api/collector/my-settlements` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | my-settlements range | `GET /api/collector/my-settlements/range` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | notifications | `GET /api/collector/notifications` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | notifications | `POST /api/collector/notifications` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 6 | — |
| collector | ont-removals | `GET /api/collector/ont-removals` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | ont-removals | `POST /api/collector/ont-removals` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 6 | — |
| collector | ont-removals | `PATCH /api/collector/ont-removals/[id]` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 6 | — |
| collector | promise | `POST /api/collector/promise` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 6 | — |
| collector | proofs | `GET /api/collector/proofs` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 3 | — |
| collector | push-token | `DELETE /api/collector/push-token` | — | — | collector | NOT STARTED | — | — | — | Phase 6 | — |
| collector | push-token | `POST /api/collector/push-token` | — | — | collector | NOT STARTED | — | — | — | Phase 6 | — |
| collector | send-invoice | `POST /api/collector/send-invoice` | — | 1 file | collector | NOT STARTED | — | — | — | Phase 7 | — |
| collector | setoran | `GET /api/collector/setoran` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| collector | setoran collectors | `GET /api/collector/setoran/collectors` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| collector | setoran confirm | `POST /api/collector/setoran/confirm` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| collector | setoran unassigned | `GET /api/collector/setoran/unassigned` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| collector | setoran unassigned | `POST /api/collector/setoran/unassigned` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| collector | users | `GET /api/collector/users` | — | 2 file | collector | NOT STARTED | — | — | — | Phase 3 | — |

## company

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| company | company | `GET /api/company` | — | 5 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| company | company | `POST /api/company` | — | 5 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| company | info | `GET /api/company/info` | `GET /api/company/info` | 11 file | publik, rate limit 500/menit | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | rate limit 9 kasus | Phase 3 | galat 500: pesan umum |

## cron

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| cron | cron | `GET /api/cron` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 5 | — |
| cron | cron | `POST /api/cron` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 5 | — |
| cron | acs-alert | `POST /api/cron/acs-alert` | — | — | — | NOT STARTED | — | — | — | Phase 5 | — |
| cron | olt-poll | `POST /api/cron/olt-poll` | — | — | — | NOT STARTED | — | — | — | Phase 5 | — |
| cron | schedules | `DELETE /api/cron/schedules` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 5 | — |
| cron | schedules | `GET /api/cron/schedules` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 5 | — |
| cron | schedules | `PUT /api/cron/schedules` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 5 | — |
| cron | status | `GET /api/cron/status` | — | 2 file | — | NOT STARTED | — | — | — | Phase 5 | — |
| cron | telegram | `GET /api/cron/telegram` | — | 1 file | — | NOT STARTED | — | — | — | Phase 5 | — |
| cron | telegram | `POST /api/cron/telegram` | — | 1 file | — | NOT STARTED | — | — | — | Phase 5 | — |

## customer-addons

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| customer-addons | customer-addons | `DELETE /api/customer-addons/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |

## customer

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| customer | app-notices | `GET /api/customer/app-notices` | — | — | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | auth bypass-login | `POST /api/customer/auth/bypass-login` | — | 1 file | — | NOT STARTED | — | — | — | Phase 8 | R-06 |
| customer | auth login | `POST /api/customer/auth/login` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 8 | R-06 |
| customer | auth logout | `POST /api/customer/auth/logout` | — | 1 file | — | NOT STARTED | — | — | — | Phase 8 | — |
| customer | auth send-otp | `POST /api/customer/auth/send-otp` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 8 | — |
| customer | auth verify-otp | `POST /api/customer/auth/verify-otp` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 8 | — |
| customer | auto-renewal | `POST /api/customer/auto-renewal` | — | — | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | dashboard | `GET /api/customer/dashboard` | — | — | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | invoice regenerate-payment | `POST /api/customer/invoice/regenerate-payment` | — | 4 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| customer | invoices | `GET /api/customer/invoices` | — | 3 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | invoices manual-payment | `POST /api/customer/invoices/[id]/manual-payment` | — | 3 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | invoices payment | `GET /api/customer/invoices/payment` | — | — | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | login | `POST /api/customer/login` | — | — | — | NOT STARTED | — | — | — | Phase 8 | R-01 |
| customer | me | `GET /api/customer/me` | — | 7 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | notifications | `GET /api/customer/notifications` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | notifications | `PATCH /api/customer/notifications` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | notifications read | `POST /api/customer/notifications/[id]/read` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| customer | ont | `GET /api/customer/ont` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| customer | ont reboot | `POST /api/customer/ont/reboot` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | packages | `GET /api/customer/packages` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| customer | payment-history | `GET /api/customer/payment-history` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| customer | payment-methods | `GET /api/customer/payment-methods` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | payments | `GET /api/customer/payments` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| customer | payments | `POST /api/customer/payments` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| customer | payments proof | `POST /api/customer/payments/[id]/proof` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| customer | profile | `GET /api/customer/profile` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| customer | profile | `PATCH /api/customer/profile` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| customer | push-token | `DELETE /api/customer/push-token` | — | — | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | push-token | `POST /api/customer/push-token` | — | — | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | referral | `GET /api/customer/referral` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | referral | `POST /api/customer/referral` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | referral rewards | `GET /api/customer/referral/rewards` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| customer | renewal | `GET /api/customer/renewal` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | renewal | `POST /api/customer/renewal` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | suspend-request | `DELETE /api/customer/suspend-request` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | suspend-request | `GET /api/customer/suspend-request` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | suspend-request | `POST /api/customer/suspend-request` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | tickets | `GET /api/customer/tickets` | — | — | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | tickets | `POST /api/customer/tickets` | — | — | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | tickets upload | `POST /api/customer/tickets/upload` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 6 | — |
| customer | topup-direct | `POST /api/customer/topup-direct` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | topup-request | `POST /api/customer/topup-request` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | upgrade | `POST /api/customer/upgrade` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | upgrade-package | `POST /api/customer/upgrade-package` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| customer | usage | `GET /api/customer/usage` | — | — | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | wifi | `GET /api/customer/wifi` | — | 3 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| customer | wifi | `POST /api/customer/wifi` | — | 3 file | customer | NOT STARTED | — | — | — | Phase 6 | — |

## customers

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| customers | with-location | `GET /api/customers/with-location` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |

## dashboard

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| dashboard | analytics | `GET /api/dashboard/analytics` | `GET /api/dashboard/analytics` | 2 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| dashboard | new-customers | `GET /api/dashboard/new-customers` | `GET /api/dashboard/new-customers` | 1 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| dashboard | payment-activity | `GET /api/dashboard/payment-activity` | `GET /api/dashboard/payment-activity` | 1 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| dashboard | revenue-trend | `GET /api/dashboard/revenue-trend` | `GET /api/dashboard/revenue-trend` | 1 file | — | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| dashboard | stats | `GET /api/dashboard/stats` | `GET /api/dashboard/stats` | 2 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal, CHR) | otorisasi 8 aktor | Phase 3 | — |
| dashboard | traffic | `GET /api/dashboard/traffic` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |

## email

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| email | history | `GET /api/email/history` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |

## evoucher

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| evoucher | order | `GET /api/evoucher/order/[token]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| evoucher | profiles | `GET /api/evoucher/profiles` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| evoucher | purchase | `POST /api/evoucher/purchase` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |

## freeradius

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| freeradius | auth-log | `GET /api/freeradius/auth-log` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| freeradius | cleanup-stale | `POST /api/freeradius/cleanup-stale` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | config list | `GET /api/freeradius/config/list` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| freeradius | config read | `POST /api/freeradius/config/read` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | config save | `POST /api/freeradius/config/save` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | logs | `GET /api/freeradius/logs` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| freeradius | radcheck | `DELETE /api/freeradius/radcheck` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | radcheck | `GET /api/freeradius/radcheck` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| freeradius | radcheck | `POST /api/freeradius/radcheck` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | radtest | `POST /api/freeradius/radtest` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | restart | `POST /api/freeradius/restart` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | start | `POST /api/freeradius/start` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| freeradius | status | `GET /api/freeradius/status` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| freeradius | stop | `POST /api/freeradius/stop` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |

## genieacs

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| genieacs | auto-provision | `DELETE /api/genieacs/auto-provision` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | auto-provision | `GET /api/genieacs/auto-provision` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | auto-provision | `POST /api/genieacs/auto-provision` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | backup | `GET /api/genieacs/backup` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | backup | `POST /api/genieacs/backup` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | config | `DELETE /api/genieacs/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | config | `GET /api/genieacs/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | config | `PUT /api/genieacs/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | device-by-username | `GET /api/genieacs/device-by-username` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices | `GET /api/genieacs/devices` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices | `DELETE /api/genieacs/devices/[deviceId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices | `GET /api/genieacs/devices/[deviceId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices all-parameters | `GET /api/genieacs/devices/[deviceId]/all-parameters` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices connection-request | `POST /api/genieacs/devices/[deviceId]/connection-request` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices download | `POST /api/genieacs/devices/[deviceId]/download` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices factory-reset | `POST /api/genieacs/devices/[deviceId]/factory-reset` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices parameters | `GET /api/genieacs/devices/[deviceId]/parameters` | — | — | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices parameters | `POST /api/genieacs/devices/[deviceId]/parameters` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices reboot | `POST /api/genieacs/devices/[deviceId]/reboot` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices refresh | `POST /api/genieacs/devices/[deviceId]/refresh` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices tasks | `GET /api/genieacs/devices/[deviceId]/tasks` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices tasks | `POST /api/genieacs/devices/[deviceId]/tasks` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices traffic | `GET /api/genieacs/devices/[deviceId]/traffic` | — | — | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices wan | `DELETE /api/genieacs/devices/[deviceId]/wan` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices wan | `POST /api/genieacs/devices/[deviceId]/wan` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices wan | `PUT /api/genieacs/devices/[deviceId]/wan` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices wifi | `GET /api/genieacs/devices/[deviceId]/wifi` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | devices wifi | `POST /api/genieacs/devices/[deviceId]/wifi` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | devices wifi | `PUT /api/genieacs/devices/[deviceId]/wifi` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | faults | `DELETE /api/genieacs/faults` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | faults | `GET /api/genieacs/faults` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | faults bulk-delete | `POST /api/genieacs/faults/bulk-delete` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | presets | `GET /api/genieacs/presets` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | presets | `POST /api/genieacs/presets` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | presets | `DELETE /api/genieacs/presets/[presetId]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | presets | `GET /api/genieacs/presets/[presetId]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | presets | `PUT /api/genieacs/presets/[presetId]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | provisions | `GET /api/genieacs/provisions` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | provisions | `POST /api/genieacs/provisions` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | provisions | `DELETE /api/genieacs/provisions/[provisionId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | provisions | `GET /api/genieacs/provisions/[provisionId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | provisions | `PUT /api/genieacs/provisions/[provisionId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | sync | `POST /api/genieacs/sync` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | tasks | `GET /api/genieacs/tasks` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | tasks | `DELETE /api/genieacs/tasks/[taskId]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | tasks retry | `POST /api/genieacs/tasks/[taskId]/retry` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | virtual-parameters | `GET /api/genieacs/virtual-parameters` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | virtual-parameters | `POST /api/genieacs/virtual-parameters` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | virtual-parameters | `DELETE /api/genieacs/virtual-parameters/[vpId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| genieacs | virtual-parameters | `GET /api/genieacs/virtual-parameters/[vpId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| genieacs | virtual-parameters | `PUT /api/genieacs/virtual-parameters/[vpId]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |

## health

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| health | health | `GET /api/health` | — | 3 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| health | health | `GET /api/health/health` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |

## hotspot

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| hotspot | agent-report | `GET /api/hotspot/agent-report` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | agents | `DELETE /api/hotspot/agents` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 7 | — |
| hotspot | agents | `GET /api/hotspot/agents` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | agents | `POST /api/hotspot/agents` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 7 | — |
| hotspot | agents | `PUT /api/hotspot/agents` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 7 | — |
| hotspot | agents history | `GET /api/hotspot/agents/[id]/history` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | agents balance | `POST /api/hotspot/agents/balance` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| hotspot | profiles | `DELETE /api/hotspot/profiles` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | profiles | `GET /api/hotspot/profiles` | `GET /api/hotspot/profiles` | 2 file | admin, collector | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| hotspot | profiles | `POST /api/hotspot/profiles` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | profiles | `PUT /api/hotspot/profiles` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | profiles sync | `POST /api/hotspot/profiles/sync` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | rekap-voucher | `GET /api/hotspot/rekap-voucher` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | rekap-voucher export | `GET /api/hotspot/rekap-voucher/export` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | voucher | `DELETE /api/hotspot/voucher` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher | `GET /api/hotspot/voucher` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | voucher | `PATCH /api/hotspot/voucher` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher | `POST /api/hotspot/voucher` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher | `DELETE /api/hotspot/voucher/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher | `POST /api/hotspot/voucher/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher bulk | `GET /api/hotspot/voucher/bulk` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | voucher bulk | `POST /api/hotspot/voucher/bulk` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher bulk-delete | `POST /api/hotspot/voucher/bulk-delete` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher cleanup-mikrotik | `POST /api/hotspot/voucher/cleanup-mikrotik` | — | — | — | NOT STARTED | — | — | — | Phase 4 | R-09 |
| hotspot | voucher delete-expired | `POST /api/hotspot/voucher/delete-expired` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher delete-multiple | `POST /api/hotspot/voucher/delete-multiple` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher export | `GET /api/hotspot/voucher/export` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| hotspot | voucher print-html | `POST /api/hotspot/voucher/print-html` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher resync | `POST /api/hotspot/voucher/resync` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher send-whatsapp | `POST /api/hotspot/voucher/send-whatsapp` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | voucher sync-status | `POST /api/hotspot/voucher/sync-status` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| hotspot | vouchers validate | `POST /api/hotspot/vouchers/validate` | — | — | — | NOT STARTED | — | — | — | Phase 4 | R-19 |

## invoices

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| invoices | invoices | `DELETE /api/invoices` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| invoices | invoices | `GET /api/invoices` | `GET /api/invoices` | 3 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| invoices | invoices | `POST /api/invoices` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| invoices | invoices | `PUT /api/invoices` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| invoices | pdf | `GET /api/invoices/[id]/pdf` | — | 5 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| invoices | by-token | `GET /api/invoices/by-token/[token]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| invoices | check | `GET /api/invoices/check` | — | 3 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| invoices | counts | `GET /api/invoices/counts` | `GET /api/invoices/counts` | 2 file | — | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| invoices | export | `GET /api/invoices/export` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| invoices | generate | `POST /api/invoices/generate` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| invoices | send-reminder | `POST /api/invoices/send-reminder` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| invoices | send-reminders-bulk | `POST /api/invoices/send-reminders-bulk` | — | — | — | NOT STARTED | — | — | — | Phase 7 | — |

## keuangan

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| keuangan | categories | `DELETE /api/keuangan/categories` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | categories | `GET /api/keuangan/categories` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 3 | — |
| keuangan | categories | `POST /api/keuangan/categories` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | categories | `PUT /api/keuangan/categories` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | expenses | `GET /api/keuangan/expenses` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| keuangan | expenses | `POST /api/keuangan/expenses` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | export | `GET /api/keuangan/export` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| keuangan | kewajiban | `GET /api/keuangan/kewajiban` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| keuangan | kewajiban adjustments | `DELETE /api/keuangan/kewajiban/adjustments` | — | — | — | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | kewajiban adjustments | `POST /api/keuangan/kewajiban/adjustments` | — | — | — | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | kewajiban settings | `PUT /api/keuangan/kewajiban/settings` | — | — | — | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | transactions | `DELETE /api/keuangan/transactions` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | transactions | `GET /api/keuangan/transactions` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| keuangan | transactions | `POST /api/keuangan/transactions` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| keuangan | transactions | `PUT /api/keuangan/transactions` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 7 | — |

## manual-payments

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| manual-payments | manual-payments | `GET /api/manual-payments` | `GET /api/manual-payments` | 5 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| manual-payments | manual-payments | `POST /api/manual-payments` | — | 5 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| manual-payments | manual-payments | `DELETE /api/manual-payments/[id]` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| manual-payments | manual-payments | `GET /api/manual-payments/[id]` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| manual-payments | manual-payments | `PATCH /api/manual-payments/[id]` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 7 | — |

## network

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| network | auto-connect | `POST /api/network/auto-connect` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | cables | `GET /api/network/cables` | — | 5 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | cables | `POST /api/network/cables` | — | 5 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | cables | `DELETE /api/network/cables/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | cables | `GET /api/network/cables/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | cables | `PUT /api/network/cables/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | connections | `DELETE /api/network/connections` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | connections | `GET /api/network/connections` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | cores | `GET /api/network/cores` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | cores | `POST /api/network/cores` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | customers assign | `DELETE /api/network/customers/assign` | — | 4 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | customers assign | `GET /api/network/customers/assign` | — | 4 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | customers assign | `POST /api/network/customers/assign` | — | 4 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | customers assign | `PUT /api/network/customers/assign` | — | 4 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | fiber-paths | `GET /api/network/fiber-paths` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | fiber-paths | `POST /api/network/fiber-paths` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | fiber-paths | `DELETE /api/network/fiber-paths/[id]` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | fiber-paths | `GET /api/network/fiber-paths/[id]` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | fiber-paths | `PUT /api/network/fiber-paths/[id]` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | fiber-paths trace | `GET /api/network/fiber-paths/trace` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | impact | `GET /api/network/impact` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | joint-closures | `GET /api/network/joint-closures` | — | 8 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | joint-closures | `POST /api/network/joint-closures` | — | 8 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures | `DELETE /api/network/joint-closures/[id]` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures | `GET /api/network/joint-closures/[id]` | — | 3 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | joint-closures | `PUT /api/network/joint-closures/[id]` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures segments | `DELETE /api/network/joint-closures/[id]/segments` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures segments | `GET /api/network/joint-closures/[id]/segments` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | joint-closures segments | `POST /api/network/joint-closures/[id]/segments` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures splices | `DELETE /api/network/joint-closures/[id]/splices` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures splices | `GET /api/network/joint-closures/[id]/splices` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | joint-closures splices | `POST /api/network/joint-closures/[id]/splices` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures import | `POST /api/network/joint-closures/import` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | joint-closures template | `GET /api/network/joint-closures/template` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | nodes | `GET /api/network/nodes` | — | 3 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | nodes | `POST /api/network/nodes` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | nodes | `DELETE /api/network/nodes/[id]` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | nodes | `GET /api/network/nodes/[id]` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | nodes | `PUT /api/network/nodes/[id]` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | odcs | `DELETE /api/network/odcs` | — | 9 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | odcs | `GET /api/network/odcs` | — | 9 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | odcs | `POST /api/network/odcs` | — | 9 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | odcs | `PUT /api/network/odcs` | — | 9 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | odcs | `DELETE /api/network/odcs/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | odcs | `GET /api/network/odcs/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | odcs | `PUT /api/network/odcs/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | odps | `DELETE /api/network/odps` | — | 8 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | odps | `GET /api/network/odps` | — | 8 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | odps | `POST /api/network/odps` | — | 8 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | odps | `PUT /api/network/odps` | — | 8 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | odps | `DELETE /api/network/odps/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | odps | `GET /api/network/odps/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | odps | `PUT /api/network/odps/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | olts | `DELETE /api/network/olts` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | olts | `GET /api/network/olts` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | olts | `POST /api/network/olts` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | R-08 |
| network | olts | `PUT /api/network/olts` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | R-08 |
| network | olts | `DELETE /api/network/olts/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | olts | `GET /api/network/olts/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | olts | `PUT /api/network/olts/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | R-08 |
| network | olts import | `POST /api/network/olts/import` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | olts status | `POST /api/network/olts/status` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | olts template | `GET /api/network/olts/template` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | otbs | `GET /api/network/otbs` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | otbs | `POST /api/network/otbs` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | otbs | `DELETE /api/network/otbs/[id]` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | otbs | `GET /api/network/otbs/[id]` | — | 3 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | otbs | `PUT /api/network/otbs/[id]` | — | 3 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | otbs feeder-cables | `DELETE /api/network/otbs/[id]/feeder-cables` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | otbs feeder-cables | `GET /api/network/otbs/[id]/feeder-cables` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | otbs feeder-cables | `POST /api/network/otbs/[id]/feeder-cables` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | otbs segments | `DELETE /api/network/otbs/[id]/segments` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | otbs segments | `GET /api/network/otbs/[id]/segments` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | otbs segments | `POST /api/network/otbs/[id]/segments` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | otbs stats | `GET /api/network/otbs/stats` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | quality | `GET /api/network/quality` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | routers | `DELETE /api/network/routers` | — | 11 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers | `GET /api/network/routers` | `GET /api/network/routers` | 11 file | admin, collector | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 2 | — |
| network | routers | `POST /api/network/routers` | — | 11 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers | `PUT /api/network/routers` | — | 11 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers detect-public-ip | `POST /api/network/routers/[id]/detect-public-ip` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers interfaces | `GET /api/network/routers/[id]/interfaces` | — | — | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | routers ping-olt | `GET /api/network/routers/[id]/ping-olt` | — | — | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | routers ping-olt | `POST /api/network/routers/[id]/ping-olt` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers setup-isolir | `POST /api/network/routers/[id]/setup-isolir` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers setup-radius | `POST /api/network/routers/[id]/setup-radius` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers uplinks | `DELETE /api/network/routers/[id]/uplinks` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers uplinks | `GET /api/network/routers/[id]/uplinks` | — | — | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | routers uplinks | `POST /api/network/routers/[id]/uplinks` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers uplinks | `PUT /api/network/routers/[id]/uplinks` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers status | `POST /api/network/routers/status` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers test | `POST /api/network/routers/test` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | routers test-gateway | `POST /api/network/routers/test-gateway` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | servers | `DELETE /api/network/servers` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | servers | `GET /api/network/servers` | — | — | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | servers | `POST /api/network/servers` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | servers | `PUT /api/network/servers` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | splices | `GET /api/network/splices` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | splices | `POST /api/network/splices` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | splices | `DELETE /api/network/splices/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 4 | — |
| network | splices | `GET /api/network/splices/[id]` | — | 2 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | trace | `GET /api/network/trace` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | vpn-client | `DELETE /api/network/vpn-client` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-client | `GET /api/network/vpn-client` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | vpn-client | `PATCH /api/network/vpn-client` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-client | `POST /api/network/vpn-client` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-client | `PUT /api/network/vpn-client` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-routing | `POST /api/network/vpn-routing` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server | `DELETE /api/network/vpn-server` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server | `GET /api/network/vpn-server` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 2 | — |
| network | vpn-server | `POST /api/network/vpn-server` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server | `PUT /api/network/vpn-server` | — | 1 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server l2tp-control | `POST /api/network/vpn-server/l2tp-control` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server pptp-control | `POST /api/network/vpn-server/pptp-control` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server setup | `POST /api/network/vpn-server/setup` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server sstp-control | `POST /api/network/vpn-server/sstp-control` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vpn-server test | `POST /api/network/vpn-server/test` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vps-info | `GET /api/network/vps-info` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| network | vps-l2tp-info | `GET /api/network/vps-l2tp-info` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | vps-l2tp-peer | `GET /api/network/vps-l2tp-peer` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | vps-l2tp-peer | `PATCH /api/network/vps-l2tp-peer` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vps-l2tp-peer | `POST /api/network/vps-l2tp-peer` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vps-wg-peer | `GET /api/network/vps-wg-peer` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| network | vps-wg-peer | `PATCH /api/network/vps-wg-peer` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| network | vps-wg-peer | `POST /api/network/vps-wg-peer` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |

## notifications

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| notifications | notifications | `DELETE /api/notifications` | `DELETE /api/notifications` | 3 file | admin | PARITY VERIFIED | lulus (lokal, 2 database) | lulus (lokal) | otorisasi 8 aktor | Phase 6 | — |
| notifications | notifications | `GET /api/notifications` | `GET /api/notifications` | 3 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| notifications | notifications | `PUT /api/notifications` | `PUT /api/notifications` | 3 file | admin | PARITY VERIFIED | lulus (lokal, 2 database) | lulus (lokal) | otorisasi 8 aktor | Phase 6 | — |
| notifications | generate | `POST /api/notifications/generate` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |

## olt

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| olt | olt | `GET /api/olt/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | olt | `PUT /api/olt/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | chassis | `GET /api/olt/[id]/chassis` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | onus assign | `GET /api/olt/[id]/onus/[onuId]/assign` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | onus assign | `POST /api/olt/[id]/onus/[onuId]/assign` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | onus config | `POST /api/olt/[id]/onus/[onuId]/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | onus delete | `DELETE /api/olt/[id]/onus/[onuId]/delete` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | onus detail | `GET /api/olt/[id]/onus/[onuId]/detail` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | onus reboot | `POST /api/olt/[id]/onus/[onuId]/reboot` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | onus batch-reboot | `POST /api/olt/[id]/onus/batch-reboot` | — | — | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | onus register | `GET /api/olt/[id]/onus/register` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | onus register | `POST /api/olt/[id]/onus/register` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | pon-optical | `GET /api/olt/[id]/pon-optical` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| olt | rack | `GET /api/olt/[id]/rack` | — | 1 file | — | NOT STARTED | — | — | — | Phase 2 | — |
| olt | sync | `POST /api/olt/[id]/sync` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | uplink | `GET /api/olt/[id]/uplink` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | uplink | `POST /api/olt/[id]/uplink` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | alerts | `GET /api/olt/alerts` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | alerts | `DELETE /api/olt/alerts/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | alerts | `PUT /api/olt/alerts/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | metrics | `GET /api/olt/metrics` | — | — | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | monitoring | `GET /api/olt/monitoring` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| olt | monitoring | `POST /api/olt/monitoring` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| olt | test-connection | `POST /api/olt/test-connection` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |

## pay

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| pay | pay | `GET /api/pay/[token]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| pay | manual | `GET /api/pay/manual` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |

## payment-gateway

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| payment-gateway | config | `GET /api/payment-gateway/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| payment-gateway | config | `POST /api/payment-gateway/config` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| payment-gateway | qris-mandiri | `GET /api/payment-gateway/qris-mandiri` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| payment-gateway | qris-mandiri | `POST /api/payment-gateway/qris-mandiri` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| payment-gateway | qris-mandiri unmatched | `GET /api/payment-gateway/qris-mandiri/unmatched` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| payment-gateway | qris-mandiri unmatched | `POST /api/payment-gateway/qris-mandiri/unmatched/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | — |
| payment-gateway | webhook-logs | `GET /api/payment-gateway/webhook-logs` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |

## payment

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| payment | check-order | `GET /api/payment/check-order` | — | 3 file | — | NOT STARTED | — | — | — | Phase 3 | R-19 |
| payment | create | `GET /api/payment/create` | — | 3 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| payment | create | `POST /api/payment/create` | — | 3 file | customer | NOT STARTED | — | — | — | Phase 7 | — |
| payment | duitku-methods | `GET /api/payment/duitku-methods` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| payment | qris-notify | `GET /api/payment/qris-notify` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| payment | qris-notify | `POST /api/payment/qris-notify` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| payment | qris-status | `GET /api/payment/qris-status` | — | 1 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| payment | qris-test | `POST /api/payment/qris-test` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| payment | webhook | `GET /api/payment/webhook` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| payment | webhook | `POST /api/payment/webhook` | — | 1 file | — | NOT STARTED | — | — | — | Phase 7 | R-02 |

## permissions

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| permissions | permissions | `GET /api/permissions` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| permissions | role-templates | `GET /api/permissions/role-templates` | `GET /api/permissions/role-templates` | 1 file | izin `users.permissions` | PARITY VERIFIED | lulus (staging MySQL 8) | lulus (staging MySQL 8) | seri urutan, larik kosong, izin nonaktif, 401/403, galat 500 | Phase 3 | urutan larik = urutan baris tabel (kunci utama), disalin apa adanya |
| permissions | role | `GET /api/permissions/role/[role]` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |

## pppoe

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| pppoe | approvals | `GET /api/pppoe/approvals` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | approvals | `POST /api/pppoe/approvals` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | areas | `DELETE /api/pppoe/areas` | `DELETE /api/pppoe/areas` | 6 file | admin, collector | PARITY VERIFIED | lulus (lokal, 2 database) | lulus (lokal) | otorisasi 8 aktor | Phase 4 | — |
| pppoe | areas | `GET /api/pppoe/areas` | `GET /api/pppoe/areas` | 6 file | admin, collector | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| pppoe | areas | `POST /api/pppoe/areas` | `POST /api/pppoe/areas` | 6 file | admin, collector | PARITY VERIFIED | lulus (lokal, 2 database) | lulus (lokal) | otorisasi 8 aktor | Phase 4 | — |
| pppoe | areas | `PUT /api/pppoe/areas` | `PUT /api/pppoe/areas` | 6 file | admin, collector | PARITY VERIFIED | lulus (lokal, 2 database) | lulus (lokal) | otorisasi 8 aktor | Phase 4 | — |
| pppoe | customers | `DELETE /api/pppoe/customers` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | customers | `GET /api/pppoe/customers` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | customers | `POST /api/pppoe/customers` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | customers | `PUT /api/pppoe/customers` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | customers bulk | `GET /api/pppoe/customers/bulk` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | customers bulk | `POST /api/pppoe/customers/bulk` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | customers export | `GET /api/pppoe/customers/export` | — | — | — | NOT STARTED | — | — | — | Phase 3 | R-09 |
| pppoe | installers | `GET /api/pppoe/installers` | `GET /api/pppoe/installers` | 3 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| pppoe | installers | `POST /api/pppoe/installers` | `POST /api/pppoe/installers` | 3 file | admin | PARITY VERIFIED | lulus (lokal, 2 database) | lulus (lokal) | otorisasi 8 aktor | Phase 4 | — |
| pppoe | installers | `PATCH /api/pppoe/installers/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | installers import-technicians | `GET /api/pppoe/installers/import-technicians` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | installers import-technicians | `POST /api/pppoe/installers/import-technicians` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | profiles | `DELETE /api/pppoe/profiles` | — | 3 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | profiles | `GET /api/pppoe/profiles` | `GET /api/pppoe/profiles` | 3 file | admin, collector | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| pppoe | profiles | `POST /api/pppoe/profiles` | — | 3 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | profiles | `PUT /api/pppoe/profiles` | — | 3 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | profiles sync-mikrotik | `GET /api/pppoe/profiles/sync-mikrotik` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | profiles sync-mikrotik | `POST /api/pppoe/profiles/sync-mikrotik` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | profiles sync-mikrotik | `PUT /api/pppoe/profiles/sync-mikrotik` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | profiles sync-radius | `POST /api/pppoe/profiles/sync-radius` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users | `DELETE /api/pppoe/users` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users | `GET /api/pppoe/users` | `GET /api/pppoe/users` | 7 file | admin, collector | PARITY VERIFIED | lulus (lokal) | lulus (lokal, CHR) | otorisasi 8 aktor | Phase 3 | — |
| pppoe | users | `POST /api/pppoe/users` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users | `PUT /api/pppoe/users` | — | 7 file | admin, collector | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users | `GET /api/pppoe/users/[id]` | `GET /api/pppoe/users/[id]` | 3 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal, CHR) | otorisasi 8 aktor | Phase 3 | — |
| pppoe | users | `PUT /api/pppoe/users/[id]` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users activity | `GET /api/pppoe/users/[id]/activity` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users addons | `GET /api/pppoe/users/[id]/addons` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users addons | `POST /api/pppoe/users/[id]/addons` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| pppoe | users extend | `POST /api/pppoe/users/[id]/extend` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| pppoe | users mark-paid | `POST /api/pppoe/users/[id]/mark-paid` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| pppoe | users promise | `DELETE /api/pppoe/users/[id]/promise` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users promise | `GET /api/pppoe/users/[id]/promise` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users promise | `POST /api/pppoe/users/[id]/promise` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users sync-radius | `POST /api/pppoe/users/[id]/sync-radius` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users bulk | `GET /api/pppoe/users/bulk` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users bulk | `POST /api/pppoe/users/bulk` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| pppoe | users bulk-migrate-radius | `POST /api/pppoe/users/bulk-migrate-radius` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users bulk-status | `PUT /api/pppoe/users/bulk-status` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users bulk-sync-radius | `POST /api/pppoe/users/bulk-sync-radius` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users bulk-update | `PUT /api/pppoe/users/bulk-update` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users check-isolation | `GET /api/pppoe/users/check-isolation` | — | 2 file | — | NOT STARTED | — | — | — | Phase 3 | R-07 |
| pppoe | users export | `GET /api/pppoe/users/export` | — | 2 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users migrate-local-auth | `POST /api/pppoe/users/migrate-local-auth` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users online-status | `GET /api/pppoe/users/online-status` | `GET /api/pppoe/users/online-status` | 2 file | admin | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | otorisasi 8 aktor | Phase 3 | — |
| pppoe | users send-notification | `POST /api/pppoe/users/send-notification` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users status | `PUT /api/pppoe/users/status` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users sync-audit | `GET /api/pppoe/users/sync-audit` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users sync-audit | `POST /api/pppoe/users/sync-audit` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users sync-check | `GET /api/pppoe/users/sync-check` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users sync-check | `POST /api/pppoe/users/sync-check` | — | — | — | NOT STARTED | — | — | — | Phase 4 | — |
| pppoe | users sync-mikrotik | `GET /api/pppoe/users/sync-mikrotik` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| pppoe | users sync-mikrotik | `POST /api/pppoe/users/sync-mikrotik` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 4 | — |

## public

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| public | apk-releases | `GET /api/public/apk-releases` | — | 1 file | admin, agent, collector, customer, technician | NOT STARTED | — | — | — | Phase 3 | — |
| public | areas | `GET /api/public/areas` | `GET /api/public/areas` | 1 file | publik | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | 200, kosong, 500 | Phase 3 | — |
| public | company | `GET /api/public/company` | `GET /api/public/company` | 18 file | publik | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | 200, string kosong, tanpa baris, galat | Phase 3 | — |
| public | payment-gateways | `GET /api/public/payment-gateways` | — | 5 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| public | profiles | `GET /api/public/profiles` | — | 2 file | customer | NOT STARTED | — | — | — | Phase 3 | — |
| public | promo-banners | `GET /api/public/promo-banners` | `GET /api/public/promo-banners` | 1 file | publik | PARITY VERIFIED | lulus (lokal) | lulus (lokal) | 200 dengan seri, kosong, 500 | Phase 3 | — |
| public | push-config | `GET /api/public/push-config` | — | — | admin, agent, collector, customer, technician | NOT STARTED | — | — | — | Phase 3 | — |
| public | stats | `GET /api/public/stats` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| public | upload-registration | `POST /api/public/upload-registration` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |

## push

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| push | admin-subscribe | `POST /api/push/admin-subscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | admin-unsubscribe | `POST /api/push/admin-unsubscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | agent-subscribe | `POST /api/push/agent-subscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | agent-unsubscribe | `POST /api/push/agent-unsubscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | collector-subscribe | `POST /api/push/collector-subscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | collector-unsubscribe | `POST /api/push/collector-unsubscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | send | `GET /api/push/send` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| push | send | `POST /api/push/send` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | subscribe | `POST /api/push/subscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | technician-subscribe | `POST /api/push/technician-subscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | technician-unsubscribe | `POST /api/push/technician-unsubscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | unsubscribe | `POST /api/push/unsubscribe` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| push | vapid-public-key | `GET /api/push/vapid-public-key` | — | 2 file | — | NOT STARTED | — | — | — | Phase 3 | — |

## pwa

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| pwa | icon | `GET /api/pwa/icon` | — | 2 file | — | NOT STARTED | — | — | — | Phase 3 | — |

## radius

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| radius | accounting | `POST /api/radius/accounting` | — | — | — | NOT STARTED | — | — | — | Phase 4 | R-04 |
| radius | authorize | `POST /api/radius/authorize` | — | — | — | NOT STARTED | — | — | — | Phase 4 | R-04 |
| radius | coa | `GET /api/radius/coa` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| radius | coa | `POST /api/radius/coa` | — | — | — | NOT STARTED | — | — | — | Phase 4 | R-08, R-09 |
| radius | post-auth | `POST /api/radius/post-auth` | — | — | — | NOT STARTED | — | — | — | Phase 7 | R-04 |

## registrations

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| registrations | registrations | `POST /api/registrations` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |

## sessions

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sessions | sessions | `GET /api/sessions` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| sessions | disconnect | `POST /api/sessions/disconnect` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 4 | — |
| sessions | export | `GET /api/sessions/export` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 2 | — |
| sessions | realtime | `GET /api/sessions/realtime` | — | — | — | NOT STARTED | — | — | — | Phase 2 | — |
| sessions | sync | `POST /api/sessions/sync` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 4 | — |

## settings

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| settings | company | `GET /api/settings/company` | `GET /api/settings/company` | — | publik | PARITY VERIFIED | lulus (staging MySQL 8) | lulus (staging MySQL 8) | terisi, NULL, string kosong, tanpa baris (5 kunci), galat 500 | Phase 3 | tanpa `||`: string kosong tetap kosong |
| settings | email | `GET /api/settings/email` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | email | `POST /api/settings/email` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | email templates | `GET /api/settings/email/templates` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | email templates | `POST /api/settings/email/templates` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | email templates | `DELETE /api/settings/email/templates/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | email templates | `PUT /api/settings/email/templates/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | email test | `POST /api/settings/email/test` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs | `GET /api/settings/genieacs` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | genieacs | `PATCH /api/settings/genieacs` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs | `POST /api/settings/genieacs` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs devices | `GET /api/settings/genieacs/devices` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | genieacs devices | `DELETE /api/settings/genieacs/devices/[deviceId]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs devices detail | `GET /api/settings/genieacs/devices/[deviceId]/detail` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| settings | genieacs devices parameters | `GET /api/settings/genieacs/devices/[deviceId]/parameters` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| settings | genieacs devices reboot | `POST /api/settings/genieacs/devices/[deviceId]/reboot` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs devices refresh | `POST /api/settings/genieacs/devices/[deviceId]/refresh` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs parameter-display | `DELETE /api/settings/genieacs/parameter-display` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs parameter-display | `GET /api/settings/genieacs/parameter-display` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | genieacs parameter-display | `POST /api/settings/genieacs/parameter-display` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs parameter-display | `PUT /api/settings/genieacs/parameter-display` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs parameter-display | `DELETE /api/settings/genieacs/parameter-display/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs parameter-display | `GET /api/settings/genieacs/parameter-display/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | genieacs parameter-display | `PUT /api/settings/genieacs/parameter-display/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs parameter-display reset | `POST /api/settings/genieacs/parameter-display/reset` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs tasks | `POST /api/settings/genieacs/tasks` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs test | `POST /api/settings/genieacs/test` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs virtual-parameters | `GET /api/settings/genieacs/virtual-parameters` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | genieacs virtual-parameters | `POST /api/settings/genieacs/virtual-parameters` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs virtual-parameters | `DELETE /api/settings/genieacs/virtual-parameters/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | genieacs virtual-parameters | `PUT /api/settings/genieacs/virtual-parameters/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | isolation | `GET /api/settings/isolation` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | isolation | `PUT /api/settings/isolation` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | isolation postpaid-mode | `GET /api/settings/isolation/postpaid-mode` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| settings | isolation postpaid-mode | `POST /api/settings/isolation/postpaid-mode` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | isolation templates | `GET /api/settings/isolation/templates` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | isolation templates | `POST /api/settings/isolation/templates` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | isolation templates | `DELETE /api/settings/isolation/templates/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | isolation templates | `GET /api/settings/isolation/templates/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| settings | isolation templates | `PUT /api/settings/isolation/templates/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| settings | map | `GET /api/settings/map` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | map | `PUT /api/settings/map` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | promo-banners | `DELETE /api/settings/promo-banners` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | promo-banners | `GET /api/settings/promo-banners` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | promo-banners | `POST /api/settings/promo-banners` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | promo-banners | `PUT /api/settings/promo-banners` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | restart-services | `GET /api/settings/restart-services` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| settings | restart-services | `POST /api/settings/restart-services` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| settings | timezone | `POST /api/settings/timezone` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |

## sse

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| sse | voucher-updates | `GET /api/sse/voucher-updates` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |

## system

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| system | radius | `GET /api/system/radius` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| system | radius | `POST /api/system/radius` | — | 1 file | — | NOT STARTED | — | — | — | Phase 4 | — |

## technician

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| technician | auth login | `POST /api/technician/auth/login` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 8 | — |
| technician | auth logout | `POST /api/technician/auth/logout` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 8 | — |
| technician | auth session | `GET /api/technician/auth/session` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 8 | — |
| technician | customers | `GET /api/technician/customers` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | customers location | `PATCH /api/technician/customers/[id]/location` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| technician | customers create | `POST /api/technician/customers/create` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 6 | — |
| technician | form-data | `GET /api/technician/form-data` | — | 2 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | genieacs | `GET /api/technician/genieacs` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| technician | genieacs devices | `GET /api/technician/genieacs/devices` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | genieacs devices | `GET /api/technician/genieacs/devices/[deviceId]` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | genieacs devices | `POST /api/technician/genieacs/devices/[deviceId]` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 6 | — |
| technician | isolated | `GET /api/technician/isolated` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | monitor | `GET /api/technician/monitor` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | notifications | `GET /api/technician/notifications` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | offline | `GET /api/technician/offline` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | ont-removal-tasks | `GET /api/technician/ont-removal-tasks` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | ont-removal-tasks | `PATCH /api/technician/ont-removal-tasks/[id]` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 6 | — |
| technician | profile | `GET /api/technician/profile` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | profile | `PUT /api/technician/profile` | — | 1 file | technician | NOT STARTED | — | — | — | Phase 6 | — |
| technician | push-token | `DELETE /api/technician/push-token` | — | — | technician | NOT STARTED | — | — | — | Phase 6 | — |
| technician | push-token | `POST /api/technician/push-token` | — | — | technician | NOT STARTED | — | — | — | Phase 6 | — |
| technician | sessions | `GET /api/technician/sessions` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| technician | tickets | `GET /api/technician/tickets` | — | 2 file | technician | NOT STARTED | — | — | — | Phase 3 | — |
| technician | tickets | `PATCH /api/technician/tickets` | — | 2 file | technician | NOT STARTED | — | — | — | Phase 6 | — |
| technician | upload | `POST /api/technician/upload` | — | 2 file | technician | NOT STARTED | — | — | — | Phase 6 | — |

## telegram

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| telegram | backup-status | `GET /api/telegram/backup-status` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| telegram | bot-settings | `GET /api/telegram/bot-settings` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| telegram | bot-settings | `POST /api/telegram/bot-settings` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| telegram | bot-settings | `PUT /api/telegram/bot-settings` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| telegram | send-backup | `POST /api/telegram/send-backup` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| telegram | send-health | `POST /api/telegram/send-health` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |
| telegram | settings | `GET /api/telegram/settings` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| telegram | settings | `POST /api/telegram/settings` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| telegram | test | `POST /api/telegram/test` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| telegram | test-backup | `POST /api/telegram/test-backup` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| telegram | webhook | `GET /api/telegram/webhook` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| telegram | webhook | `POST /api/telegram/webhook` | — | — | — | NOT STARTED | — | — | — | Phase 6 | — |

## tickets

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| tickets | tickets | `DELETE /api/tickets` | — | 5 file | admin, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | tickets | `GET /api/tickets` | — | 5 file | admin, customer | NOT STARTED | — | — | — | Phase 3 | — |
| tickets | tickets | `POST /api/tickets` | — | 5 file | admin, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | tickets | `PUT /api/tickets` | — | 5 file | admin, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | categories | `DELETE /api/tickets/categories` | — | 3 file | admin, agent, collector, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | categories | `GET /api/tickets/categories` | — | 3 file | admin, agent, collector, customer | NOT STARTED | — | — | — | Phase 3 | — |
| tickets | categories | `POST /api/tickets/categories` | — | 3 file | admin, agent, collector, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | categories | `PUT /api/tickets/categories` | — | 3 file | admin, agent, collector, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | dispatch | `POST /api/tickets/dispatch` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | dispatch-data | `GET /api/tickets/dispatch-data` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| tickets | messages | `DELETE /api/tickets/messages` | — | 2 file | admin, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | messages | `GET /api/tickets/messages` | — | 2 file | admin, customer | NOT STARTED | — | — | — | Phase 3 | — |
| tickets | messages | `POST /api/tickets/messages` | — | 2 file | admin, customer | NOT STARTED | — | — | — | Phase 6 | — |
| tickets | stats | `GET /api/tickets/stats` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| tickets | upload | `POST /api/tickets/upload` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |

## tracking

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| tracking | break | `POST /api/tracking/break` | — | — | collector, technician | NOT STARTED | — | — | — | Phase 6 | — |
| tracking | consent | `DELETE /api/tracking/consent` | — | — | collector, technician | NOT STARTED | — | — | — | Phase 6 | — |
| tracking | consent | `POST /api/tracking/consent` | — | — | collector, technician | NOT STARTED | — | — | — | Phase 6 | — |
| tracking | ping | `POST /api/tracking/ping` | — | — | collector, technician | NOT STARTED | — | — | — | Phase 6 | — |
| tracking | status | `GET /api/tracking/status` | — | — | collector, technician | NOT STARTED | — | — | — | Phase 3 | — |

## upload

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| upload | banner | `POST /api/upload/banner` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| upload | logo | `POST /api/upload/logo` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| upload | payment-proof | `POST /api/upload/payment-proof` | — | 3 file | agent | NOT STARTED | — | — | — | Phase 7 | — |
| upload | pppoe-customer | `POST /api/upload/pppoe-customer` | — | 3 file | admin | NOT STARTED | — | — | — | Phase 6 | — |

## uploads

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| uploads | banners | `GET /api/uploads/banners/[filename]` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |
| uploads | logos | `GET /api/uploads/logos/[filename]` | — | — | — | NOT STARTED | — | — | — | Phase 3 | — |

## users

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| users | list | `GET /api/users/list` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |

## voucher-templates

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| voucher-templates | voucher-templates | `GET /api/voucher-templates` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| voucher-templates | voucher-templates | `POST /api/voucher-templates` | — | 2 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| voucher-templates | voucher-templates | `DELETE /api/voucher-templates/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| voucher-templates | voucher-templates | `GET /api/voucher-templates/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| voucher-templates | voucher-templates | `PUT /api/voucher-templates/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| voucher-templates | presets | `GET /api/voucher-templates/presets` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| voucher-templates | presets | `POST /api/voucher-templates/presets` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |

## whatsapp

| Module | Feature | Legacy endpoint | Rust endpoint | Web consumer | Flutter consumer | Implementation | Contract test | Integration test | Security test | Migration | Blocker |
|---|---|---|---|---|---|---|---|---|---|---|---|
| whatsapp | broadcast | `POST /api/whatsapp/broadcast` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | broadcast-invoice | `POST /api/whatsapp/broadcast-invoice` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 7 | — |
| whatsapp | history | `GET /api/whatsapp/history` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| whatsapp | providers | `GET /api/whatsapp/providers` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| whatsapp | providers | `POST /api/whatsapp/providers` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | providers | `DELETE /api/whatsapp/providers/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | providers | `PUT /api/whatsapp/providers/[id]` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | providers qr | `GET /api/whatsapp/providers/[id]/qr` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| whatsapp | providers restart | `POST /api/whatsapp/providers/[id]/restart` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | providers status | `GET /api/whatsapp/providers/[id]/status` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 3 | — |
| whatsapp | providers test | `POST /api/whatsapp/providers/[id]/test` | — | — | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | reminder-settings | `GET /api/whatsapp/reminder-settings` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | reminder-settings | `PUT /api/whatsapp/reminder-settings` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | send | `POST /api/whatsapp/send` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | templates | `GET /api/whatsapp/templates` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | templates | `POST /api/whatsapp/templates` | — | 2 file | admin, collector | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | templates | `DELETE /api/whatsapp/templates/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | templates | `PUT /api/whatsapp/templates/[id]` | — | 1 file | admin | NOT STARTED | — | — | — | Phase 6 | — |
| whatsapp | webhook | `GET /api/whatsapp/webhook` | — | 1 file | — | NOT STARTED | — | — | — | Phase 3 | — |
| whatsapp | webhook | `POST /api/whatsapp/webhook` | — | 1 file | — | NOT STARTED | — | — | — | Phase 6 | R-19 |

