import 'server-only'
import crypto from 'crypto';
import { prisma } from '@/server/db/client';
import { createLogger } from '@/lib/logger';
import { fetchPaidStatus } from '@/server/services/payment/gateway-status';
import { settleOrder } from '@/server/services/payment/order-settlement.service';

const log = createLogger('service.payment.reconcile');

const GATEWAYS = ['midtrans', 'xendit', 'duitku', 'tripay'];
const BATCH = 40;
const TIME_BUDGET_MS = 90_000;

// Kapan tiap order terakhir ditanyakan, agar antrean panjang tetap bergiliran.
const lastChecked = new Map<string, number>();

interface Candidate {
  orderId: string;
  gateway: string;
  transactionId: string | null;
  createdAt: Date;
}

/** Catat order yang menunggu pembayaran agar ikut dicek ke gateway. */
export async function recordPendingPayment(p: { gateway: string; orderId: string; amount: number; transactionId?: string | null }) {
  try {
    await prisma.webhookLog.create({
      data: {
        id: crypto.randomUUID(),
        gateway: p.gateway,
        orderId: p.orderId,
        status: 'pending',
        transactionId: p.transactionId || null,
        amount: p.amount,
        success: true,
      },
    });
  } catch (error) {
    log.error('Gagal mencatat pembayaran menunggu', error);
  }
}

/** Order 48 jam terakhir yang belum lunas menurut catatan kita. */
async function findCandidates(): Promise<Candidate[]> {
  const window = { gte: new Date(Date.now() - 48 * 3600_000), lte: new Date(Date.now() - 2 * 60_000) };
  const [logs, attempts, deposits] = await Promise.all([
    prisma.webhookLog.findMany({
      where: { status: 'pending', gateway: { in: GATEWAYS }, createdAt: window },
      select: { orderId: true, gateway: true, transactionId: true, createdAt: true },
    }),
    // CANCELLED ikut dicek: pelanggan masih bisa membayar tautan yang lama.
    prisma.paymentAttempt.findMany({
      where: {
        status: { in: ['CREATED', 'PROCESSING', 'PENDING', 'CANCELLED'] },
        gateway: { in: GATEWAYS },
        createdAt: window,
        invoice: { status: { not: 'PAID' } },
      },
      select: { orderId: true, gateway: true, transactionId: true, createdAt: true },
    }),
    prisma.agentDeposit.findMany({
      where: { status: 'PENDING', paymentGateway: { in: GATEWAYS }, createdAt: window },
      select: { id: true, paymentGateway: true, transactionId: true, createdAt: true },
    }),
  ]);

  const byOrder = new Map<string, Candidate>();
  const all: Candidate[] = [
    ...attempts,
    ...logs,
    ...deposits.map(d => ({ orderId: d.id, gateway: d.paymentGateway!, transactionId: d.transactionId, createdAt: d.createdAt })),
  ];
  for (const c of all) {
    const found = byOrder.get(c.orderId);
    if (!found) byOrder.set(c.orderId, c);
    else if (!found.transactionId) found.transactionId = c.transactionId;
  }
  return [...byOrder.values()];
}

/** Transaksi invoice lunas yang masih tercatat pending (data sebelum perbaikan). */
async function repairPaidPayments(): Promise<number> {
  return prisma.$executeRaw`
    UPDATE payments p JOIN invoices i ON i.id = p.invoiceId
    SET p.status = 'completed', p.paidAt = COALESCE(i.paidAt, p.paidAt)
    WHERE p.status = 'pending' AND i.status = 'PAID'
  `;
}

export async function reconcilePendingPayments() {
  const repaired = await repairPaidPayments();

  const candidates = await findCandidates();
  const open = new Set(candidates.map(c => c.orderId));
  for (const id of lastChecked.keys()) if (!open.has(id)) lastChecked.delete(id);
  candidates.sort((a, b) =>
    (lastChecked.get(a.orderId) ?? 0) - (lastChecked.get(b.orderId) ?? 0) || b.createdAt.getTime() - a.createdAt.getTime());

  const configs = new Map((await prisma.paymentGateway.findMany()).map(g => [g.provider, g]));
  const started = Date.now();
  let checked = 0;
  let settled = 0;
  let failed = 0;

  for (const order of candidates.slice(0, BATCH)) {
    if (Date.now() - started > TIME_BUDGET_MS) break;
    const config = configs.get(order.gateway);
    if (!config) continue;
    lastChecked.set(order.orderId, Date.now());
    checked++;

    try {
      const paid = await fetchPaidStatus(order, config);
      if (!paid) continue;

      const where = { orderId: order.orderId };
      try {
        const found = await settleOrder(order.orderId, 'settlement', order.gateway, paid.paymentType, new Date(), paid.transactionId, paid.amount);
        if (!found) throw new Error('Order tidak ditemukan');
        await prisma.webhookLog.updateMany({
          where,
          data: { status: 'settlement', success: true, errorMessage: null, response: JSON.stringify({ source: 'status_check' }) },
        });
        settled++;
        log.info(`Lunas lewat cek status: ${order.gateway} ${order.orderId}`);
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        // Gangguan sesaat tetap 'pending' agar dicoba lagi; nominal yang tidak cocok tidak.
        await prisma.webhookLog.updateMany({
          where,
          data: { success: false, errorMessage: message, ...(message.includes('AMOUNT_MISMATCH') && { status: 'settlement' }) },
        });
        throw error;
      }
    } catch (error) {
      failed++;
      log.error(`Cek status ${order.gateway} ${order.orderId} gagal`, error);
    }
  }

  return { success: true, waiting: candidates.length, checked, settled, failed, repaired };
}
