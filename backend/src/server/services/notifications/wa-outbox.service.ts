import 'server-only';
import { Prisma } from '@prisma/client';
import { prisma } from '@/server/db/client';
import { WhatsAppService, WhatsAppSendError } from './whatsapp.service';
import { isRecipientError, nextWaRetry } from './wa-retry-schedule';

/**
 * Antrean ulang untuk pesan WhatsApp yang tidak boleh hilang: bukti bayar dan kode voucher.
 * Memakai tabel external_task yang sudah ada, tetapi diproses terpisah dari tugas router dan RADIUS
 * supaya gateway WhatsApp yang mati tidak menahan sinkron pelanggan.
 */
export const WA_OPERATION = 'send_wa_text';

export type WaEntity = 'voucher_order' | 'invoice_paid' | 'renewal';
export type WaDelivery = 'sent' | 'queued' | 'failed';

interface WaPayload {
  phone: string;
  message: string;
  label: string;
}

const taskId = (entityType: string, entityId: string) => `${entityType}:${entityId}:${WA_OPERATION}`;
const isUncertain = (error: unknown) => error instanceof WhatsAppSendError && error.attempts.some((a) => a.uncertain);
/** Nomor tidak terdaftar, atau pesan mungkin sudah sampai: tidak diulang otomatis. */
const isPermanent = (error: unknown) =>
  error instanceof WhatsAppSendError && (isUncertain(error) || error.attempts.some((a) => isRecipientError(a.error ?? '')));
const RUN_BUDGET_MS = 90_000;
const PAUSE_MS = 2_000;
const STALE_MS = 15 * 60_000;

async function saveTask(entityType: WaEntity, entityId: string, data: {
  status: 'PENDING' | 'SUCCESS' | 'DEAD';
  payload: Partial<WaPayload>;
  result?: string | null;
  lastError?: string | null;
  nextRetryAt?: Date | null;
}) {
  const now = new Date();
  const common = {
    status: data.status,
    retryCount: 0,
    payload: data.payload as Prisma.InputJsonValue,
    result: data.result ?? null,
    lastError: data.lastError ?? null,
    lastAttemptAt: now,
    nextRetryAt: data.nextRetryAt ?? null,
    completedAt: data.status === 'SUCCESS' ? now : null,
    failedAt: data.status === 'DEAD' ? now : null,
  };
  await prisma.externalTask.upsert({
    where: { id: taskId(entityType, entityId) },
    // createdAt adalah awal hitungan batas waktu, jadi dimulai lagi saat pesan diantrekan ulang.
    create: { id: taskId(entityType, entityId), entityType, entityId, operation: WA_OPERATION, ...common, createdAt: now },
    update: { ...common, createdAt: now },
  });
}

/**
 * Kirim sekarang; bila semua penyedia gagal, pesan masuk antrean. Tidak pernah melempar error.
 * `track` menyimpan juga hasil yang langsung terkirim, untuk halaman yang menampilkan status.
 */
export async function sendWaReliable(input: {
  entityType: WaEntity;
  entityId: string;
  phone: string;
  message: string;
  label: string;
  track?: boolean;
}): Promise<{ status: WaDelivery; error?: string }> {
  const { entityType, entityId, phone, message, label, track } = input;
  try {
    const sent = await WhatsAppService.sendMessage({ phone, message });
    try {
      if (track) await saveTask(entityType, entityId, { status: 'SUCCESS', payload: { label }, result: `Terkirim lewat ${sent.provider}` });
      else {
        await prisma.externalTask.updateMany({
          where: { id: taskId(entityType, entityId), status: { not: 'SUCCESS' } },
          data: { status: 'SUCCESS', payload: { label }, result: `Terkirim lewat ${sent.provider}`, lastError: null, nextRetryAt: null, completedAt: new Date() },
        });
      }
    } catch (e) {
      console.error('[WA Outbox] Gagal mencatat status terkirim:', e);
    }
    return { status: 'sent' };
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    // Tanpa penyedia aktif tidak ada yang bisa dicoba ulang.
    const retryable = error instanceof WhatsAppSendError && !isPermanent(error);
    try {
      if (retryable) {
        await saveTask(entityType, entityId, {
          status: 'PENDING', payload: { phone, message, label }, lastError: reason.slice(0, 1000), nextRetryAt: nextWaRetry(0, new Date(), new Date()),
        });
        return { status: 'queued', error: reason };
      }
      if (track) await saveTask(entityType, entityId, { status: 'DEAD', payload: { label }, lastError: reason.slice(0, 1000) });
    } catch (e) {
      console.error('[WA Outbox] Gagal menyimpan antrean:', e);
    }
    return { status: 'failed', error: reason };
  }
}

/** Dijalankan tiap menit oleh job whatsapp_outbox. */
export async function processWaOutbox(pauseMs = PAUSE_MS): Promise<{ sent: number; failed: number; expired: number }> {
  const result = { sent: 0, failed: 0, expired: 0 };
  const started = Date.now();

  // Proses yang mati di tengah kirim meninggalkan status PROCESSING.
  await prisma.externalTask.updateMany({
    where: { operation: WA_OPERATION, status: 'PROCESSING', lastAttemptAt: { lt: new Date(started - STALE_MS) } },
    data: { status: 'PENDING', nextRetryAt: new Date() },
  });

  const due = await prisma.externalTask.findMany({
    where: { operation: WA_OPERATION, status: 'PENDING', nextRetryAt: { lte: new Date() } },
    orderBy: { nextRetryAt: 'asc' },
    take: 20,
  });
  if (due.length === 0) return result;
  if ((await WhatsAppService.getActiveProviders()).length === 0) return result;

  let failuresInARow = 0;
  for (const task of due) {
    if (Date.now() - started > RUN_BUDGET_MS) break;
    const claimed = await prisma.externalTask.updateMany({
      where: { id: task.id, status: 'PENDING' },
      data: { status: 'PROCESSING', lastAttemptAt: new Date() },
    });
    if (claimed.count === 0) continue;

    const payload = task.payload as unknown as WaPayload;
    try {
      const sent = await WhatsAppService.sendMessage({ phone: payload.phone, message: payload.message, logFailures: false });
      await prisma.externalTask.update({
        where: { id: task.id },
        data: { status: 'SUCCESS', payload: { label: payload.label }, result: `Terkirim lewat ${sent.provider}`, lastError: null, nextRetryAt: null, completedAt: new Date() },
      });
      result.sent++;
      failuresInARow = 0;
    } catch (error) {
      const reason = (error instanceof Error ? error.message : String(error)).slice(0, 1000);
      const permanent = isPermanent(error);
      const next = permanent ? null : nextWaRetry(task.retryCount + 1, task.createdAt, new Date());
      await prisma.externalTask.update({
        where: { id: task.id },
        data: { status: next ? 'PENDING' : 'DEAD', retryCount: { increment: 1 }, lastError: reason, nextRetryAt: next, failedAt: next ? null : new Date() },
      });
      if (next) result.failed++;
      else {
        result.expired++;
        const { notifyAdmins } = await import('./event-notices.service');
        await notifyAdmins({
          type: 'whatsapp_failed',
          title: 'Pesan WhatsApp tidak terkirim',
          message: `${payload.label} ke ${payload.phone} ${isUncertain(error) ? 'belum pasti terkirim. Cek ponsel tujuan sebelum kirim ulang' : permanent ? 'gagal: nomornya tidak terdaftar di WhatsApp. Kirim ulang secara manual' : 'gagal selama 24 jam. Kirim ulang secara manual'}.`,
          link: task.entityType === 'voucher_order' ? '/admin/hotspot/evoucher' : '/admin/whatsapp/history',
        });
      }
      // Gateway kemungkinan masih mati; sisanya dicoba di putaran berikutnya.
      if (!permanent && ++failuresInARow >= 3) break;
    }
    if (pauseMs) await new Promise((r) => setTimeout(r, pauseMs));
  }
  return result;
}

/** Pesan yang sama sudah dikirim ulang manual: jangan dikirim lagi oleh antrean. */
export async function settleQueuedWa(phone: string, message: string): Promise<void> {
  const pending = await prisma.externalTask.findMany({ where: { operation: WA_OPERATION, status: { in: ['PENDING', 'DEAD'] } }, select: { id: true, payload: true } });
  const clean = WhatsAppService.cleanPhone(phone);
  for (const task of pending) {
    const p = task.payload as unknown as Partial<WaPayload>;
    if (!p.phone || WhatsAppService.cleanPhone(p.phone) !== clean || p.message !== message) continue;
    await prisma.externalTask.update({
      where: { id: task.id },
      data: { status: 'SUCCESS', payload: { label: p.label ?? '' }, result: 'Dikirim ulang manual', lastError: null, nextRetryAt: null, completedAt: new Date() },
    });
  }
}

/** Bukti untuk entitas ini sudah dikirim manual. */
export async function settleWaEntity(entityType: WaEntity, entityId: string): Promise<void> {
  await prisma.externalTask.updateMany({
    where: { id: taskId(entityType, entityId), status: { in: ['PENDING', 'DEAD'] } },
    data: { status: 'SUCCESS', result: 'Dikirim ulang manual', lastError: null, nextRetryAt: null, completedAt: new Date() },
  });
}

/** Status kirim terakhir per entitas, untuk ditampilkan di panel. */
export async function getWaDeliveries(entityType: WaEntity, ids: string[]): Promise<Map<string, { status: WaDelivery; error: string | null; nextRetryAt: Date | null }>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.externalTask.findMany({
    where: { entityType, operation: WA_OPERATION, entityId: { in: ids } },
    select: { entityId: true, status: true, lastError: true, nextRetryAt: true },
  });
  return new Map(rows.map((r) => [r.entityId, {
    status: r.status === 'SUCCESS' ? 'sent' : r.status === 'DEAD' ? 'failed' : 'queued',
    error: r.lastError,
    nextRetryAt: r.nextRetryAt,
  }]));
}
