import assert from 'node:assert/strict';
import { bucketOf, daysLate, summarizeReceivables, type UnpaidInvoice } from '../src/server/services/billing/receivables';

const TZ = 'Asia/Jakarta';
const now = new Date('2027-01-02T03:00:00Z');

// 00:30 WIB on 2 Jan is still 1 Jan in UTC; it is due today, not one day late.
assert.equal(daysLate(new Date('2027-01-01T17:30:00Z'), now, TZ), 0);
assert.equal(daysLate(new Date('2027-01-01T05:00:00Z'), now, TZ), 1);
assert.deepEqual([0, 1, 30, 31, 60, 61, 90, 91].map(bucketOf), ['current', 'd1_30', 'd1_30', 'd31_60', 'd31_60', 'd61_90', 'd61_90', 'd90plus']);

const inv = (id: string, userId: string | null, amount: number, due: string): UnpaidInvoice => ({
  id, invoiceNumber: id, amount, dueDate: new Date(due), userId,
  customerName: 'Budi', customerUsername: null, customerPhone: '0812', user: null,
});

const { debtors, totals } = summarizeReceivables(
  [inv('b', 'u1', 100, '2026-12-20T05:00:00Z'), inv('a', 'u1', 200, '2026-09-01T05:00:00Z'), inv('c', 'u2', 500, '2027-01-10T05:00:00Z')],
  now,
  TZ,
);
assert.deepEqual(debtors.map((d) => [d.key, d.total]), [['u2', 500], ['u1', 300]]);
assert.equal(debtors[1].oldestInvoiceId, 'a');
assert.equal(debtors[1].oldestDays, 123);
assert.deepEqual(totals, { current: 500, d1_30: 100, d31_60: 0, d61_90: 0, d90plus: 200 });
console.log('receivables: ok');
