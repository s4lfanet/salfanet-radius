import 'server-only';
import type { Prisma, invoices_status } from '@prisma/client';
import { startOfDayWIBtoUTC, endOfDayWIBtoUTC } from '@/lib/timezone';

/**
 * Filter daftar pelanggan berdasarkan tagihan, dipakai bersama oleh daftar
 * admin, kolektor, dan teknisi supaya artinya sama di web dan APK.
 *
 * - paymentStatus: unpaid (ada tagihan belum lunas), overdue (ada tagihan
 *   lewat jatuh tempo), paid (tidak ada tagihan belum lunas; bila ada rentang
 *   tanggal, harus ada tagihan di rentang itu), none (belum ada tagihan).
 * - dueFrom/dueTo: rentang tanggal JATUH TEMPO tagihan (inklusif, zona waktu
 *   perusahaan). Dengan rentang, hanya tagihan yang jatuh tempo di rentang itu
 *   yang dihitung. Tanpa status bayar, hasilnya pelanggan yang punya tagihan
 *   jatuh tempo di rentang itu.
 *
 * Tagihan dibatalkan dan top-up saldo tidak dihitung (bukan tagihan bulanan).
 */
export type PaymentStatusFilter = 'paid' | 'unpaid' | 'overdue' | 'none';

export interface InvoiceFilter {
  paymentStatus: PaymentStatusFilter | null;
  dueFrom: Date | null;
  dueTo: Date | null;
}

const PAYMENT_STATUSES: readonly string[] = ['paid', 'unpaid', 'overdue', 'none'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const OPEN: invoices_status[] = ['PENDING', 'OVERDUE'];

export const NO_INVOICE_FILTER: InvoiceFilter = { paymentStatus: null, dueFrom: null, dueTo: null };

function parseDay(value: string | null, endOfDay: boolean): Date | null {
  if (!value || !DAY.test(value) || Number.isNaN(new Date(`${value}T00:00:00Z`).getTime())) return null;
  return endOfDay ? endOfDayWIBtoUTC(value) : startOfDayWIBtoUTC(value);
}

/**
 * Baca paymentStatus, dueFrom, dueTo (YYYY-MM-DD) dari query. `dates: false`
 * mengabaikan rentang tanggal (peran yang tidak boleh memakainya). Nilai yang
 * tidak dikenal diabaikan; rentang terbalik ditukar.
 */
export function parseInvoiceFilter(sp: URLSearchParams, opts: { dates: boolean } = { dates: true }): InvoiceFilter {
  const raw = sp.get('paymentStatus');
  const paymentStatus = raw && PAYMENT_STATUSES.includes(raw) ? (raw as PaymentStatusFilter) : null;
  if (!opts.dates) return { paymentStatus, dueFrom: null, dueTo: null };
  let dueFrom = parseDay(sp.get('dueFrom'), false);
  let dueTo = parseDay(sp.get('dueTo'), true);
  if (dueFrom && dueTo && dueFrom > dueTo) {
    // Rentang terbalik: tukar hari, bukan jam (awal hari tetap awal, akhir hari tetap akhir).
    const a = sp.get('dueFrom')!;
    const b = sp.get('dueTo')!;
    dueFrom = parseDay(b, false);
    dueTo = parseDay(a, true);
  }
  return { paymentStatus, dueFrom, dueTo };
}

export function hasInvoiceFilter(f: InvoiceFilter): boolean {
  return !!(f.paymentStatus || f.dueFrom || f.dueTo);
}

function rangeWhere(f: InvoiceFilter): Prisma.invoiceWhereInput {
  const where: Prisma.invoiceWhereInput = { invoiceType: { not: 'TOPUP' }, status: { not: 'CANCELLED' } };
  if (f.dueFrom || f.dueTo) {
    where.dueDate = { ...(f.dueFrom ? { gte: f.dueFrom } : {}), ...(f.dueTo ? { lte: f.dueTo } : {}) };
  }
  return where;
}

/** Potongan `where` pppoeUser untuk daftar yang dipaginasi di database; null bila tidak ada filter. */
export function invoiceFilterWhere(f: InvoiceFilter, now: Date = new Date()): Prisma.pppoeUserWhereInput | null {
  if (!hasInvoiceFilter(f)) return null;
  const inRange = rangeWhere(f);
  switch (f.paymentStatus) {
    case 'unpaid':
      return { invoices: { some: { ...inRange, status: { in: OPEN } } } };
    case 'overdue':
      return {
        invoices: {
          some: { AND: [inRange, { OR: [{ status: 'OVERDUE' }, { status: 'PENDING', dueDate: { lt: now } }] }] },
        },
      };
    case 'paid': {
      const noOpen: Prisma.pppoeUserWhereInput = { invoices: { none: { ...inRange, status: { in: OPEN } } } };
      return f.dueFrom || f.dueTo ? { AND: [{ invoices: { some: inRange } }, noOpen] } : noOpen;
    }
    case 'none':
      return { invoices: { none: inRange } };
    default:
      return { invoices: { some: inRange } };
  }
}

/**
 * Aturan yang sama untuk daftar yang sudah memuat tagihan di memori (daftar
 * kolektor). `invoices` harus sudah tanpa tagihan dibatalkan dan top-up.
 */
export function matchesInvoiceFilter(invoices: { status: string; dueDate: Date }[], f: InvoiceFilter, now: Date = new Date()): boolean {
  if (!hasInvoiceFilter(f)) return true;
  const inRange = invoices.filter((i) => (!f.dueFrom || i.dueDate >= f.dueFrom) && (!f.dueTo || i.dueDate <= f.dueTo));
  const open = inRange.filter((i) => i.status === 'PENDING' || i.status === 'OVERDUE');
  switch (f.paymentStatus) {
    case 'unpaid':
      return open.length > 0;
    case 'overdue':
      return inRange.some((i) => i.status === 'OVERDUE' || (i.status === 'PENDING' && i.dueDate < now));
    case 'paid':
      return open.length === 0 && (!(f.dueFrom || f.dueTo) || inRange.length > 0);
    case 'none':
      return inRange.length === 0;
    default:
      return inRange.length > 0;
  }
}
