import { formatInTimeZone } from 'date-fns-tz';

export const AGING_BUCKETS = ['current', 'd1_30', 'd31_60', 'd61_90', 'd90plus'] as const;
export type AgingBucket = (typeof AGING_BUCKETS)[number];

export interface UnpaidInvoice {
  id: string;
  invoiceNumber: string;
  amount: number;
  dueDate: Date;
  userId: string | null;
  customerName: string | null;
  customerUsername: string | null;
  customerPhone: string | null;
  user: {
    name: string;
    username: string;
    phone: string;
    status: string;
    area: { name: string } | null;
    router: { name: string } | null;
  } | null;
}

export interface Debtor {
  key: string;
  name: string;
  username: string;
  phone: string;
  status: string;
  area: string;
  router: string;
  total: number;
  buckets: Record<AgingBucket, number>;
  oldestDays: number;
  oldestDueDate: string;
  oldestInvoiceId: string;
  invoices: { id: string; number: string; amount: number; dueDate: string; daysLate: number }[];
}

/** Days past the due date by calendar date in the company timezone; 0 or less is not yet due. */
export function daysLate(dueDate: Date, now: Date, timeZone: string): number {
  const day = (d: Date) => Date.parse(`${formatInTimeZone(d, timeZone, 'yyyy-MM-dd')}T00:00:00Z`);
  return Math.round((day(now) - day(dueDate)) / 86_400_000);
}

export function bucketOf(days: number): AgingBucket {
  if (days <= 0) return 'current';
  if (days <= 30) return 'd1_30';
  if (days <= 60) return 'd31_60';
  if (days <= 90) return 'd61_90';
  return 'd90plus';
}

const emptyBuckets = (): Record<AgingBucket, number> => ({ current: 0, d1_30: 0, d31_60: 0, d61_90: 0, d90plus: 0 });

/** One row per customer, largest debt first. */
export function summarizeReceivables(invoices: UnpaidInvoice[], now: Date, timeZone: string) {
  const byCustomer = new Map<string, Debtor>();
  const totals = emptyBuckets();

  // Oldest first, so the first invoice seen for a customer is the one to chase.
  for (const inv of [...invoices].sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime())) {
    const key = inv.userId || inv.customerUsername || inv.customerPhone || inv.id;
    const days = daysLate(inv.dueDate, now, timeZone);
    let row = byCustomer.get(key);
    if (!row) {
      row = {
        key,
        name: inv.user?.name || inv.customerName || inv.customerUsername || '-',
        username: inv.user?.username || inv.customerUsername || '',
        phone: inv.customerPhone || inv.user?.phone || '',
        status: inv.user?.status || 'deleted',
        area: inv.user?.area?.name || '',
        router: inv.user?.router?.name || '',
        total: 0,
        buckets: emptyBuckets(),
        oldestDays: days,
        oldestDueDate: inv.dueDate.toISOString(),
        oldestInvoiceId: inv.id,
        invoices: [],
      };
      byCustomer.set(key, row);
    }
    const bucket = bucketOf(days);
    row.total += inv.amount;
    row.buckets[bucket] += inv.amount;
    totals[bucket] += inv.amount;
    row.invoices.push({ id: inv.id, number: inv.invoiceNumber, amount: inv.amount, dueDate: inv.dueDate.toISOString(), daysLate: days });
  }

  const debtors = [...byCustomer.values()].sort((a, b) => b.total - a.total);
  return { debtors, totals };
}
