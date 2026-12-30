/**
 * Standalone Next.js Cron Runner — thin scheduler.
 *
 * This file does NOT contain business logic. It only schedules jobs and
 * triggers them via HTTP POST to /api/cron (the Next.js API route).
 * All business logic lives in the API route, which can import from src/server/*
 * (no 'server-only' restriction).
 *
 * Usage:
 *   npx tsx cron-runner.ts                          # run all jobs on schedule
 *   npx tsx cron-runner.ts --job=pppoe_auto_isolir  # trigger single job
 *
 * PM2:
 *   pm2 start 'npx tsx cron-runner.ts' --name salfanet-cron --cwd /var/www/salfanet-radius/frontend
 */
import 'dotenv/config'
import cron from 'node-cron'
import { PrismaClient } from '@prisma/client'
import http from 'http'
import { formatInTimeZone } from 'date-fns-tz'

// ─── Prisma (standalone, for schedule config only) ──────────────────────────

const prisma = new PrismaClient({ log: ['warn', 'error'] })

process.on('uncaughtException', (error) => {
  console.error('[Cron-Runner] uncaughtException:', error)
})
process.on('unhandledRejection', (reason) => {
  console.error('[Cron-Runner] unhandledRejection:', reason)
})

// ─── Timezone helper ────────────────────────────────────────────────────────
// Uses the system timezone (TZ env var or OS default).
// On the VPS, TZ=Asia/Jakarta is set in .env / ecosystem.config.js.
// This avoids manual +7h manipulation — new Date() already returns local time.

function nowLocal(): Date {
  return new Date()
}

// ─── Company timezone (loaded from DB) ──────────────────────────────────────

let companyTimezone = process.env.TZ || 'Asia/Jakarta'

async function loadCompanyTimezone(): Promise<void> {
  try {
    const company = await prisma.company.findFirst({ select: { timezone: true } })
    if (company?.timezone) {
      companyTimezone = company.timezone
      // Also update the timezone module's cache
      try {
        const { setCurrentTimezone } = await import('./src/lib/timezone')
        setCurrentTimezone(company.timezone)
      } catch { /* non-fatal */ }
    }
  } catch {
    // Table might not exist yet — use default
  }
}

// Periodically refresh timezone from DB (every 5 minutes)
// This ensures cron schedule uses the correct timezone even if
// company settings are changed without restarting the cron runner.
setInterval(async () => {
  await loadCompanyTimezone()
}, 5 * 60 * 1000)

// ─── CRON_SECRET validation ─────────────────────────────────────────────────

const CRON_SECRET = process.env.CRON_SECRET || ''
const isProduction = process.env.NODE_ENV === 'production'

if (isProduction && !CRON_SECRET) {
  console.error('[Cron-Runner] FATAL: CRON_SECRET is not set in production. Refusing to start.')
  console.error('[Cron-Runner] Set CRON_SECRET in your .env file to a strong random value.')
  process.exit(1)
}

// ─── Cron Job Definitions ───────────────────────────────────────────────────

interface CronJobDef {
  type: string
  name: string
  description: string
  defaultSchedule: string
  /** Off until an admin turns it on; mirrors src/server/cron/jobs.ts. */
  defaultEnabled?: boolean
}

const CRON_JOB_DEFS: CronJobDef[] = [
  { type: 'hotspot_sync',          name: 'Hotspot Sync',           description: 'Sinkronisasi voucher hotspot', defaultSchedule: '* * * * *' },
  { type: 'pppoe_auto_isolir',     name: 'Auto Isolir PPPoE',      description: 'Isolir user expired (prepaid)', defaultSchedule: '0 * * * *' },
  { type: 'agent_sales',           name: 'Agent Sales',            description: 'Catat penjualan voucher agent', defaultSchedule: '*/5 * * * *' },
  { type: 'invoice_generate',      name: 'Invoice Generate',       description: 'Generate invoice bulanan', defaultSchedule: '0 7 * * *' },
  { type: 'invoice_reminder',      name: 'Invoice Reminder',       description: 'Reminder invoice jatuh tempo', defaultSchedule: '0 * * * *' },
  { type: 'invoice_status_update', name: 'Invoice Status Update',  description: 'Update status invoice', defaultSchedule: '0 * * * *' },
  { type: 'invoice_auto_cancel',  name: 'Invoice Auto-Cancel',    description: 'Batalkan invoice basi (pelanggan sudah perpanjang)', defaultSchedule: '0 6 * * *' },
  { type: 'notification_check',    name: 'Notification Check',     description: 'Cek notifikasi expired/overdue', defaultSchedule: '0 */6 * * *' },
  { type: 'session_monitor',       name: 'Session Monitor',        description: 'Monitor sesi mencurigakan', defaultSchedule: '*/15 * * * *' },
  { type: 'disconnect_sessions',   name: 'Disconnect Sessions',    description: 'Disconnect sesi stop/blocked', defaultSchedule: '*/5 * * * *' },
  { type: 'auto_renewal',          name: 'Auto Renewal',           description: 'Auto renew prepaid dari saldo', defaultSchedule: '0 8 * * *' },
  { type: 'activity_log_cleanup',  name: 'Activity Log Cleanup',   description: 'Hapus log >30 hari', defaultSchedule: '0 2 * * *' },
  { type: 'webhook_log_cleanup',   name: 'Webhook Log Cleanup',    description: 'Hapus webhook log >7 hari', defaultSchedule: '0 3 * * *' },
  { type: 'freeradius_health',     name: 'FreeRADIUS Health',      description: 'Cek kesehatan FreeRADIUS', defaultSchedule: '*/5 * * * *' },
  { type: 'pppoe_session_sync',    name: 'PPPoE Session Sync',     description: 'Sync sesi PPPoE ke radacct', defaultSchedule: '*/5 * * * *' },
  { type: 'auto_stop',             name: 'Auto Stop',              description: 'Stop user isolated >30 hari', defaultSchedule: '0 5 * * *', defaultEnabled: false },
  { type: 'suspend_check',         name: 'Suspend Check',          description: 'Cek user yang perlu disuspend', defaultSchedule: '0 * * * *' },
  { type: 'cron_history_cleanup',  name: 'History Cleanup',        description: 'Hapus cron history >30 hari', defaultSchedule: '0 4 * * *' },
  { type: 'radius_sync_retry',     name: 'RADIUS Sync Retry',      description: 'Retry failed FreeRADIUS syncs', defaultSchedule: '*/5 * * * *' },
  { type: 'radius_reconciliation', name: 'RADIUS Reconciliation',  description: 'Daily reconciliation SalfaNet vs FreeRADIUS', defaultSchedule: '0 6 * * *' },
  { type: 'external_task_processor', name: 'External Task Processor', description: 'Process external task outbox (MikroTik, WhatsApp, Email, CoA)', defaultSchedule: '* * * * *' },
  { type: 'whatsapp_outbox',       name: 'Kirim Ulang WhatsApp',  description: 'Kirim ulang bukti bayar dan kode voucher yang gagal terkirim lewat WhatsApp', defaultSchedule: '* * * * *' },
  { type: 'financial_reconciliation', name: 'Financial Reconciliation', description: 'Reconcile invoice-payment consistency', defaultSchedule: '0 5 * * *' },
  { type: 'hotspot_voucher_sync',  name: 'Hotspot Voucher Sync',  description: 'Sync voucher status dari MikroTik API + RADIUS radacct', defaultSchedule: '*/5 * * * *' },
  { type: 'olt_poll',              name: 'OLT Poll',              description: 'Polling semua OLT (status, ONU, optical power)', defaultSchedule: '*/5 * * * *' },
  { type: 'tracking_cleanup',      name: 'Tracking Cleanup',      description: 'Hapus titik lokasi karyawan >90 hari', defaultSchedule: '15 4 * * *' },
  { type: 'radpostauth_cleanup',   name: 'RADIUS Auth Log Cleanup', description: 'Hapus log autentikasi RADIUS >30 hari', defaultSchedule: '30 3 * * *' },
  { type: 'telegram_backup',       name: 'Telegram Backup',       description: 'Backup database ke Telegram sesuai jadwal di Pengaturan Telegram', defaultSchedule: '*/5 * * * *' },
  { type: 'acs_alert',             name: 'ACS Alert',             description: 'Deteksi RX degradation & offline ONU via GenieACS', defaultSchedule: '*/3 * * * *' },
  { type: 'connectivity_monitor', name: 'Monitor Router dan PPPoE', description: 'Notifikasi router mati/hidup dan PPPoE putus/tersambung', defaultSchedule: '*/3 * * * *' },
  { type: 'pppoe_event_flush',    name: 'Notifikasi PPPoE Putus', description: 'Notifikasi PPPoE putus dari skrip on-down MikroTik', defaultSchedule: '* * * * *' },
  { type: 'network_incidents',    name: 'Gangguan Jaringan',     description: 'Insiden per node FTTH, eskalasi, pengingat TTR', defaultSchedule: '*/2 * * * *' },
  { type: 'fup_check',            name: 'FUP Kuota',              description: 'Turunkan kecepatan pelanggan yang kuota FUP-nya habis', defaultSchedule: '*/10 * * * *' },
  { type: 'payment_status_check', name: 'Cek Status Pembayaran',  description: 'Cek pembayaran menunggu ke payment gateway', defaultSchedule: '*/3 * * * *' },
  { type: 'digiflazz_check',      name: 'Cek Transaksi Digiflazz', description: 'Cek transaksi pulsa dan PPOB yang masih menunggu', defaultSchedule: '*/2 * * * *' },
  { type: 'rx_anomaly',           name: 'Anomali RX ONU',        description: 'Sinyal ONU turun tajam dari kebiasaannya', defaultSchedule: '*/15 * * * *' },
]

// ─── Schedule config ────────────────────────────────────────────────────────

async function getEffectiveSchedule(jobType: string): Promise<{ schedule: string; enabled: boolean }> {
  const def = CRON_JOB_DEFS.find(d => d.type === jobType)
  if (!def) return { schedule: '* * * * *', enabled: false }
  try {
    const config = await prisma.cronScheduleConfig.findUnique({ where: { jobType } })
    if (config) return { schedule: config.schedule, enabled: config.enabled }
  } catch {
    // Table might not exist yet
  }
  return { schedule: def.defaultSchedule, enabled: def.defaultEnabled ?? true }
}

// ─── HTTP trigger to /api/cron ──────────────────────────────────────────────

const API_URL = process.env.CRON_API_URL || 'http://localhost:3001'

// Per-job timeout configuration (seconds).
// Jobs that may take longer get a higher timeout.
const JOB_TIMEOUTS: Record<string, number> = {
  payment_status_check: 180,  // 40 order, batas waktu 90 detik di layanan
  digiflazz_check: 660,       // 20 transaksi x 30 detik
  fup_check: 540,             // 9 min, mengganti kecepatan lewat router satu per satu
  invoice_generate: 300,      // 5 min — generates many invoices
  invoice_reminder: 3300,     // 55 min — WhatsApp batch delays from the reminder settings
  radius_reconciliation: 300, // 5 min — full DB scan
  radius_sync_retry: 180,     // 3 min — batch processing
  pppoe_session_sync: 180,    // 3 min — MikroTik API calls
  auto_renewal: 180,          // 3 min — per-user processing
  auto_stop: 180,             // 3 min — per-user processing
  notification_check: 180,    // 3 min — bulk notifications
  session_monitor: 180,       // 3 min — session analysis
  external_task_processor: 300, // 5 min — MikroTik API calls (8s timeout each)
  connectivity_monitor: 180,  // 3 min, router mati ditunggu sampai timeout
  whatsapp_outbox: 300,       // 5 min, penyedia yang tidak menjawab ditunggu 30 detik
  telegram_backup: 900,
  tracking_cleanup: 600,      // 10 min — batched delete
  radpostauth_cleanup: 900,   // 15 min — first run may delete ~1M rows in batches       // 15 min — mysqldump + upload of up to 50 MB
}
const DEFAULT_JOB_TIMEOUT = 120 // 2 min

function getJobTimeout(jobType: string): number {
  return (JOB_TIMEOUTS[jobType] || DEFAULT_JOB_TIMEOUT) * 1000
}

/**
 * Trigger a job via HTTP POST to /api/cron.
 * Uses Node.js built-in http module — NO shell curl, so CRON_SECRET
 * is never exposed in the process list (ps/proc).
 * The API route handles all business logic (can import from src/server/*).
 * Returns the job result from the API.
 */
type TriggerResult = { success?: boolean; error?: string; [key: string]: unknown }

// Connection never reached the API, so sending again cannot run a job twice.
const CONNECT_ERRORS = new Set(['ECONNREFUSED', 'ETIMEDOUT', 'EADDRNOTAVAIL', 'ENETUNREACH'])

/** Node's dual-stack connect fails with an AggregateError whose message is empty. */
function describeError(err: any): string {
  const inner = Array.isArray(err?.errors) ? err.errors.map((e: any) => `${e.code || e.message}@${e.address || '?'}`).join(', ') : ''
  return [err?.code, err?.message, inner].filter(Boolean).join(' ') || String(err)
}

async function triggerJobViaAPI(jobType: string): Promise<TriggerResult> {
  const first = await triggerOnce(jobType)
  if (first.connectError) {
    await new Promise((r) => setTimeout(r, 2000))
    const second = await triggerOnce(jobType)
    return second.result
  }
  return first.result
}

async function triggerOnce(jobType: string): Promise<{ result: TriggerResult; connectError?: boolean }> {
  const body = JSON.stringify({ type: jobType })
  const timeout = getJobTimeout(jobType)

  // Parse API_URL to extract host/port. "localhost" resolves to ::1 first on
  // these servers while the API listens on 127.0.0.1 only; when a dozen jobs
  // start on the same tick the IPv6-then-IPv4 fallback timed out and the job
  // failed with an empty "HTTP request failed:". Connect to IPv4 directly.
  const url = new URL(API_URL)
  const options: http.RequestOptions = {
    hostname: url.hostname === 'localhost' ? '127.0.0.1' : url.hostname,
    port: url.port || '80',
    path: '/api/cron',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-cron-secret': CRON_SECRET,
      'Content-Length': Buffer.byteLength(body),
    },
  }

  return new Promise((resolve) => {
    let connected = false
    const req = http.request(options, (res) => {
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => {
        try {
          resolve({ result: JSON.parse(data) })
        } catch {
          resolve({ result: { success: false, error: `HTTP ${res.statusCode}`, raw: data.slice(0, 500) } })
        }
      })
    })
    req.on('socket', (socket) => socket.on('connect', () => { connected = true }))

    req.on('error', (err: any) => {
      const codes = [err?.code, ...(Array.isArray(err?.errors) ? err.errors.map((e: any) => e.code) : [])]
      resolve({
        result: { success: false, error: `HTTP request failed: ${describeError(err)}` },
        connectError: !connected && codes.some((c) => CONNECT_ERRORS.has(c)),
      })
    })

    req.setTimeout(timeout, () => {
      req.destroy(new Error('Job timeout'))
      resolve({ result: { success: false, error: `Job timeout after ${timeout / 1000}s` } })
    })

    req.write(body)
    req.end()
  })
}

// ─── Job runner with atomic distributed lock + heartbeat + history logging ──

// In-memory guard: prevents overlapping runs within the same process.
// This is an OPTIMIZATION only — not a security/reliability mechanism.
// The DB distributed lock is the authoritative guard.
const runningJobs = new Set<string>()

// Lock TTL — stale locks are reclaimable after this duration.
// Heartbeat renews the lock before this TTL expires.
const LOCK_TTL_MS = 10 * 60 * 1000 // 10 minutes (shorter = faster stale recovery)
const HEARTBEAT_INTERVAL_MS = 3 * 60 * 1000 // 3 minutes (renew at 1/3 of TTL)

async function runJob(jobType: string) {
  const { enabled } = await getEffectiveSchedule(jobType)
  if (!enabled) {
    console.log(`[${new Date().toISOString()}] [CRON] ${jobType} — skipped (disabled)`)
    return
  }

  // ─── In-memory guard (fast path — prevents overlap within same process) ───
  if (runningJobs.has(jobType)) {
    console.log(`[${new Date().toISOString()}] [CRON] ${jobType} — skipped (already running in-process)`)
    return
  }

  // ─── Atomic database lock (distributed — prevents overlap across instances) ──
  // Uses MySQL primary key constraint for atomic acquisition.
  // Stale locks (expired TTL) are automatically reclaimed.
  //
  // In production: DB lock is REQUIRED. If it fails, the job is NOT run.
  // In development: fall back to in-memory guard only (for convenience).
  let ownerToken: string | null = null
  let lockService: { acquireCronLock: typeof import('./src/server/services/cron-lock.service').acquireCronLock; releaseCronLock: typeof import('./src/server/services/cron-lock.service').releaseCronLock; renewCronLock: typeof import('./src/server/services/cron-lock.service').renewCronLock } | null = null
  try {
    const mod = await import('./src/server/services/cron-lock.service')
    lockService = mod
    ownerToken = await mod.acquireCronLock(jobType, LOCK_TTL_MS)
    if (!ownerToken) {
      console.log(`[${new Date().toISOString()}] [CRON] ${jobType} — skipped (lock held by another instance)`)
      return
    }
  } catch (err) {
    if (isProduction) {
      // PRODUCTION: DB lock is mandatory. Do NOT fall back to in-memory guard.
      const errMsg = err instanceof Error ? err.message : String(err)
      console.error(`[${new Date().toISOString()}] [CRON] ${jobType} — FATAL: DB lock failed in production. Job NOT run. Error: ${errMsg}`)
      // Record error in cron history
      try {
        const jobId = `cron_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
        await prisma.cronHistory.create({
          data: {
            id: jobId,
            jobType,
            status: 'error',
            startedAt: nowLocal(),
            completedAt: nowLocal(),
            duration: 0,
            error: `DB lock failed (production): ${errMsg}`,
          },
        })
      } catch { /* non-fatal */ }
      return
    }
    // DEVELOPMENT: fall back to in-memory guard only
    console.warn(`[${new Date().toISOString()}] [CRON] ${jobType} — lock service unavailable (dev mode, using in-memory guard only):`, err instanceof Error ? err.message : err)
  }

  runningJobs.add(jobType)
  const startedAt = nowLocal()
  const jobId = `cron_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
  console.log(`[${startedAt.toISOString()}] [CRON] ${jobType} — starting`)

  // Create history record
  try {
    await prisma.cronHistory.create({
      data: { id: jobId, jobType, status: 'running', startedAt },
    })
  } catch {
    // Table might not exist
  }

  // ─── Heartbeat: renew lock periodically while job is running ──────────────
  let heartbeatTimer: NodeJS.Timeout | null = null
  let lockLost = false

  if (ownerToken && lockService) {
    heartbeatTimer = setInterval(async () => {
      if (!lockService || !ownerToken || lockLost) return
      try {
        const ok = await lockService.renewCronLock(jobType, ownerToken, LOCK_TTL_MS)
        if (!ok) {
          // Lock was lost — another instance may have taken over.
          // Mark lockLost so the job result is NOT recorded as success.
          lockLost = true
          console.error(`[${new Date().toISOString()}] [CRON] ${jobType} — LOCK_LOST: heartbeat renewal failed. Another instance may have taken over.`)
        }
      } catch (err) {
        // Heartbeat error — don't silently continue. Mark as lost.
        lockLost = true
        console.error(`[${new Date().toISOString()}] [CRON] ${jobType} — LOCK_LOST: heartbeat error:`, err instanceof Error ? err.message : err)
      }
    }, HEARTBEAT_INTERVAL_MS)
  }

  try {
    const result = await triggerJobViaAPI(jobType)
    const completedAt = nowLocal()
    const duration = completedAt.getTime() - startedAt.getTime()

    // If lock was lost during execution, do NOT record as success.
    // The job may have been executed by another instance too.
    if (lockLost) {
      try {
        await prisma.cronHistory.update({
          where: { id: jobId },
          data: {
            status: 'error',
            completedAt,
            duration,
            error: 'LOCK_LOST: heartbeat failed during execution. Result may be duplicate.',
            result: JSON.stringify(result).slice(0, 1000),
          },
        })
      } catch { /* non-fatal */ }
      console.error(`[${completedAt.toISOString()}] [CRON] ${jobType} — completed but LOCK_LOST (result discarded to prevent duplicate)`)
      return
    }

    const success = result?.success !== false
    try {
      await prisma.cronHistory.update({
        where: { id: jobId },
        data: {
          status: success ? 'success' : 'error',
          completedAt,
          duration,
          result: JSON.stringify(result).slice(0, 1000),
          ...(result?.error && { error: String(result.error).slice(0, 500) }),
        },
      })
    } catch { /* non-fatal */ }

    console.log(`[${completedAt.toISOString()}] [CRON] ${jobType} — ${success ? 'success' : 'error'} (${duration}ms)`, result)
  } catch (error) {
    const completedAt = nowLocal()
    const duration = completedAt.getTime() - startedAt.getTime()
    try {
      await prisma.cronHistory.update({
        where: { id: jobId },
        data: {
          status: 'error',
          completedAt,
          duration,
          error: lockLost
            ? `LOCK_LOST + ${error instanceof Error ? error.message : 'Job failed'}`
            : (error instanceof Error ? error.message : 'Job failed'),
        },
      })
    } catch { /* non-fatal */ }
    console.error(`[${completedAt.toISOString()}] [CRON] ${jobType} — error${lockLost ? ' (LOCK_LOST)' : ''}:`, error instanceof Error ? error.message : error)
  } finally {
    // Stop heartbeat
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
    runningJobs.delete(jobType)
    // Release the distributed lock (only if we acquired it and still own it)
    if (ownerToken && lockService) {
      try {
        await lockService.releaseCronLock(jobType, ownerToken)
      } catch {
        // Non-fatal — lock will expire via TTL
      }
    }
  }
}

// ─── Missed-job catch-up ────────────────────────────────────────────────────
//
// node-cron (and any tick-based scheduler) can ONLY fire while this process
// is running. If the VPS/process was down during a job's scheduled time
// (e.g. server restart, power outage, maintenance), that day's run is
// silently skipped — there is no built-in catch-up.
//
// For jobs with real business impact if skipped for a whole day (invoices
// not generated, auto-renewals not processed, users not auto-stopped, etc.),
// we check on startup whether a successful run already happened today
// (in company timezone) after its scheduled time. If not, and the scheduled
// time for today has already passed, we run it once immediately.

interface CatchUpJobDef {
  type: string
  // Scheduled hour:minute (company timezone) — only single daily "M H * * *" schedules supported.
  hour: number
  minute: number
}

// Critical daily jobs where missing a whole day has real business impact.
// Frequent jobs (every N minutes/hours) self-heal on the next tick and are
// intentionally excluded — catching them up could cause duplicate side effects.
const CRITICAL_DAILY_JOBS: CatchUpJobDef[] = [
  { type: 'invoice_generate',        hour: 7, minute: 0 },
  { type: 'auto_renewal',            hour: 8, minute: 0 },
  { type: 'auto_stop',               hour: 5, minute: 0 },
  { type: 'radius_reconciliation',   hour: 6, minute: 0 },
  { type: 'financial_reconciliation', hour: 5, minute: 0 },
]

async function runMissedCatchUpJobs(): Promise<void> {
  const nowStr = formatInTimeZone(new Date(), companyTimezone, 'yyyy-MM-dd HH:mm')
  const [todayStr, nowTimeStr] = nowStr.split(' ')
  const [nowHour, nowMinute] = nowTimeStr.split(':').map(Number)
  const todayStartUTC = new Date(
    new Date(`${todayStr}T00:00:00.000Z`).getTime() - getCompanyOffsetMs()
  )

  for (const job of CRITICAL_DAILY_JOBS) {
    try {
      const { enabled } = await getEffectiveSchedule(job.type)
      if (!enabled) continue

      // Has today's scheduled time already passed?
      const scheduledPassed = nowHour > job.hour || (nowHour === job.hour && nowMinute >= job.minute)
      if (!scheduledPassed) continue

      // Was there already a successful run today?
      const alreadyRan = await prisma.cronHistory.findFirst({
        where: {
          jobType: job.type,
          status: 'success',
          startedAt: { gte: todayStartUTC },
        },
      })
      if (alreadyRan) continue

      console.log(`[${new Date().toISOString()}] [CRON] ${job.type} — CATCH-UP: missed today's ${String(job.hour).padStart(2, '0')}:${String(job.minute).padStart(2, '0')} run (VPS/process likely was down). Running now...`)
      await runJob(job.type)
    } catch (err) {
      console.error(`[CRON] Catch-up check failed for ${job.type}:`, err instanceof Error ? err.message : err)
    }
  }
}

function getCompanyOffsetMs(): number {
  const offsetStr = formatInTimeZone(new Date(), companyTimezone, 'xxx') // e.g. "+07:00"
  const match = offsetStr.match(/^([+-])(\d{2}):(\d{2})$/)
  if (!match) return 0
  const sign = match[1] === '+' ? 1 : -1
  return sign * (parseInt(match[2]) * 60 + parseInt(match[3])) * 60 * 1000
}

// ─── Main ───────────────────────────────────────────────────────────────────

async function main() {
  // Load company timezone from DB
  await loadCompanyTimezone()

  console.log('═══════════════════════════════════════════════════════════')
  console.log('  Salfanet Cron Runner — thin scheduler (HTTP → /api/cron)')
  console.log(`  API URL: ${API_URL}`)
  console.log(`  CRON_SECRET: ${CRON_SECRET ? 'set (length: ' + CRON_SECRET.length + ')' : 'NOT SET'}`)
  console.log(`  Timezone: ${companyTimezone}`)
  console.log(`  Lock TTL: ${LOCK_TTL_MS / 1000}s, Heartbeat: ${HEARTBEAT_INTERVAL_MS / 1000}s`)
  console.log(`  Environment: ${process.env.NODE_ENV || 'development'}`)
  console.log('═══════════════════════════════════════════════════════════')

  // Manual trigger: --job=xxx
  const jobArg = process.argv.find(a => a.startsWith('--job='))
  if (jobArg) {
    const jobType = jobArg.split('=')[1]
    const def = CRON_JOB_DEFS.find(d => d.type === jobType)
    if (!def) {
      console.error(`Unknown job: ${jobType}`)
      console.log('Available jobs:', CRON_JOB_DEFS.map(d => d.type).join(', '))
      process.exit(1)
    }
    console.log(`Manual trigger: ${jobType}`)
    await runJob(jobType)
    await prisma.$disconnect()
    process.exit(0)
  }

  // Rows left at 'running' by a restart mid-job (deploys) would stay that way
  // forever. Nothing runs longer than the largest job timeout, so anything
  // older is orphaned. On start, then every 15 minutes.
  const markOrphans = async () => {
    try {
      const maxTimeoutMs = Math.max(DEFAULT_JOB_TIMEOUT, ...Object.values(JOB_TIMEOUTS)) * 1000
      const { count } = await prisma.cronHistory.updateMany({
        where: { status: 'running', startedAt: { lt: new Date(Date.now() - maxTimeoutMs - 60_000) } },
        data: { status: 'error', completedAt: nowLocal(), error: 'Interrupted (process restarted before job finished)' },
      })
      if (count) console.log(`[CRON] Marked ${count} orphaned 'running' history row(s) as interrupted`)
    } catch (err) {
      console.error('[CRON] Orphaned history cleanup failed (non-fatal):', err instanceof Error ? err.message : err)
    }
  }
  await markOrphans()
  setInterval(markOrphans, 15 * 60 * 1000)

  // Schedule all jobs using company timezone
  const tasks: ReturnType<typeof cron.schedule>[] = []
  for (const def of CRON_JOB_DEFS) {
    const { schedule, enabled } = await getEffectiveSchedule(def.type)
    if (!enabled) {
      console.log(`  [SKIP] ${def.type} — disabled`)
      continue
    }

    if (!cron.validate(schedule)) {
      console.log(`  [ERR]  ${def.type} — invalid schedule: ${schedule}`)
      continue
    }

    // Use company timezone for cron schedule — NOT system timezone.
    // This ensures jobs run at the correct local time regardless of VPS TZ.
    const task = cron.schedule(schedule, async () => {
      try { await runJob(def.type) } catch (e) { console.error(`[CRON] Uncaught in ${def.type}:`, e) }
    }, { timezone: companyTimezone })

    tasks.push(task)
    console.log(`  [OK]   ${def.type.padEnd(25)} ${schedule.padEnd(15)} ${def.name}`)
  }

  console.log('═══════════════════════════════════════════════════════════')
  console.log(`  ${tasks.length} jobs scheduled. Waiting for next tick...`)
  console.log('')

  // Catch up on critical daily jobs that may have been missed while this
  // process/VPS was down (e.g. server restart, power outage).
  runMissedCatchUpJobs().catch(err => {
    console.error('[CRON] Catch-up sweep failed:', err instanceof Error ? err.message : err)
  })

  process.on('SIGINT', async () => {
    console.log('\n[CRON] Shutting down...')
    tasks.forEach(t => t.stop())
    await prisma.$disconnect()
    process.exit(0)
  })
  process.on('SIGTERM', async () => {
    console.log('\n[CRON] SIGTERM, shutting down...')
    tasks.forEach(t => t.stop())
    await prisma.$disconnect()
    process.exit(0)
  })
}

main().catch(e => {
  console.error('[CRON] Fatal:', e)
  process.exit(1)
})
