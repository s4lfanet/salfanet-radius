import { companyDate, daysBetween, endOfCompanyDay, firstExpiry, type YMD } from '@/server/services/billing/invoice-schedule';

/**
 * The first invoice of a new customer, in one place. Four paths used to compute it on their own
 * (approving a registration, adding a customer, bulk import, the add form's live estimate) and
 * disagreed: the amount covered one period while the expiry was set to another.
 *
 * Prorating means billing only the days until the customer's billing day, so every later bill
 * falls on that day:
 *
 *   amount = monthly price x days / days in that cycle
 *
 * - The cycle is the one the billing day cuts (e.g. 5 Nov to 5 Dec = 30 days), not the calendar
 *   month of the sign-up date.
 * - The billing day itself starts the next cycle, so a customer who signs up on it pays a whole
 *   cycle and nothing is prorated.
 * - A billing day that a month does not have (31 in April) falls on that month's last day.
 * - Rounded up to the nearest Rp 100 so cash can be collected, never above the monthly price.
 * - The expiry is the end of the billing day the invoice runs to, so what is billed and how long
 *   the service runs always match. Paying the first invoice keeps that expiry (first-period.ts).
 * - Fewer than MIN_FIRST_PERIOD_DAYS days left: the first invoice also covers the next whole
 *   cycle. A customer who signs up three days before the billing day would otherwise get a
 *   three-day bill and a full one right after.
 */

export const MIN_FIRST_PERIOD_DAYS = 7;
const ROUND_UP_TO = 100;

export interface FirstPeriodInput {
  subscriptionType: 'POSTPAID' | 'PREPAID';
  /** The operator's choice. With false the first invoice is one whole package price. */
  prorate: boolean;
  /** The day service starts. */
  activation: Date;
  billingDay: number | null | undefined;
  /** Package price per period, before the customer's discount. */
  price: number;
  discount?: number | null;
  validity: { validityUnit: string; validityValue: number };
  /** Percent. Null or 0 means no tax. */
  ppnRate?: number | null;
  installationFee?: number | null;
  /**
   * Postpaid sign-up: the first invoice carries only the installation fee. The service is billed by the
   * monthly cron from the next cycle. The expiry (and so the days shown) stay as they were.
   */
  deferService?: boolean;
}

export interface FirstPeriodQuote {
  /** Whether the amount and expiry were prorated. False when not asked for, or not possible. */
  prorated: boolean;
  /** Why proration was asked for but not applied. */
  unavailableReason: string | null;
  activationDate: YMD;
  /** The billing day this invoice runs to. */
  periodEndDate: YMD;
  expiredAt: Date;
  /** Days billed in the short first period. 0 when not prorated. */
  days: number;
  /** Days in the cycle those days were cut from. 0 when not prorated. */
  cycleDays: number;
  /** The first invoice also covers the whole next cycle. */
  bundledNextCycle: boolean;
  /** Package price after discount. */
  monthlyPrice: number;
  /** The prorated part alone. 0 when not prorated. */
  proratedAmount: number;
  /** Service charged: the prorated part, plus a whole cycle when bundled; otherwise the package price. */
  serviceAmount: number;
  installationFee: number;
  /** Before tax. This is invoice.baseAmount. */
  baseAmount: number;
  taxRate: number | null;
  taxAmount: number;
  /** invoice.amount */
  totalAmount: number;
  /** The service charge was left off this invoice (postpaid): only the installation fee is billed. */
  serviceDeferred: boolean;
}

function clampBillingDay(day: number | null | undefined): number {
  const n = Math.trunc(Number(day));
  return Number.isFinite(n) ? Math.min(Math.max(n, 1), 31) : 1;
}

function shiftMonth({ year, month }: { year: number; month: number }, by: number): { year: number; month: number } {
  const index = year * 12 + (month - 1) + by;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** The billing day in a month, on the month's last day when it has fewer days. */
function anchorIn(ym: { year: number; month: number }, billingDay: number): YMD {
  const daysInMonth = new Date(Date.UTC(ym.year, ym.month, 0)).getUTCDate();
  return { ...ym, day: Math.min(billingDay, daysInMonth) };
}

function ceilToUnit(value: number): number {
  return Math.ceil(Math.round(value * 100) / 100 / ROUND_UP_TO) * ROUND_UP_TO;
}

export function quoteFirstPeriod(input: FirstPeriodInput): FirstPeriodQuote {
  const activationDate = companyDate(input.activation);
  const billingDay = clampBillingDay(input.billingDay);
  const monthlyPrice = Math.max(0, Math.round(Number(input.price) || 0) - Math.max(0, Math.round(Number(input.discount) || 0)));
  const installationFee = Math.max(0, Math.round(Number(input.installationFee) || 0));
  const taxRate = input.ppnRate && Number(input.ppnRate) > 0 ? Number(input.ppnRate) : null;

  let unavailableReason: string | null = null;
  if (input.prorate && input.subscriptionType === 'PREPAID') {
    const { validityUnit, validityValue } = input.validity;
    // Renewals add the package validity to the expiry. Only a one month package keeps the customer
    // on their billing day afterwards; 30 days or 3 months would drift off it again.
    if (validityUnit !== 'MONTHS' || validityValue !== 1) {
      unavailableReason = 'Prorata prabayar hanya untuk paket berdurasi 1 bulan. Paket ini berdurasi hari, jam, atau lebih dari 1 bulan, sehingga perpanjangan berikutnya tidak jatuh di tanggal tagihan yang sama.';
    }
  }
  const prorate = input.prorate && unavailableReason === null;

  let expiredAt: Date;
  let periodEndDate: YMD;
  let days = 0;
  let cycleDays = 0;
  let bundledNextCycle = false;
  let proratedAmount = 0;
  let serviceAmount = monthlyPrice;

  if (prorate) {
    const thisMonth = anchorIn(activationDate, billingDay);
    const next = activationDate.day < thisMonth.day ? thisMonth : anchorIn(shiftMonth(activationDate, 1), billingDay);
    const previous = anchorIn(shiftMonth(next, -1), billingDay);
    days = daysBetween(activationDate, next);
    cycleDays = daysBetween(previous, next);
    proratedAmount = days >= cycleDays ? monthlyPrice : Math.min(monthlyPrice, ceilToUnit((monthlyPrice * days) / cycleDays));
    serviceAmount = proratedAmount;
    periodEndDate = next;
    if (days < MIN_FIRST_PERIOD_DAYS) {
      bundledNextCycle = true;
      serviceAmount = proratedAmount + monthlyPrice;
      periodEndDate = anchorIn(shiftMonth(next, 1), billingDay);
    }
    expiredAt = endOfCompanyDay(periodEndDate);
  } else if (input.subscriptionType === 'POSTPAID') {
    // One whole price, running to the billing day of the following month.
    periodEndDate = anchorIn(shiftMonth(activationDate, 1), billingDay);
    expiredAt = endOfCompanyDay(periodEndDate);
  } else {
    expiredAt = firstExpiry(input.validity, input.activation);
    periodEndDate = companyDate(expiredAt);
  }

  const deferred = input.deferService === true && input.subscriptionType === 'POSTPAID';
  if (deferred) {
    serviceAmount = 0;
    proratedAmount = 0;
  }
  const baseAmount = serviceAmount + installationFee;
  const taxAmount = taxRate ? Math.round((baseAmount * taxRate) / 100) : 0;

  return {
    prorated: prorate,
    unavailableReason,
    activationDate,
    periodEndDate,
    expiredAt,
    days,
    cycleDays,
    bundledNextCycle,
    monthlyPrice,
    proratedAmount,
    serviceAmount,
    installationFee,
    baseAmount,
    taxRate,
    taxAmount,
    totalAmount: baseAmount + taxAmount,
    serviceDeferred: deferred,
  };
}

/**
 * A sign-up that may carry a past start date. It bills from that day as long as the service then
 * still runs; a date so old that the customer would be expired on arrival bills from `now` instead.
 */
export function quoteSignup(input: FirstPeriodInput, now: Date = new Date()): FirstPeriodQuote {
  const quote = quoteFirstPeriod(input);
  if (input.activation < now && quote.expiredAt <= now) return quoteFirstPeriod({ ...input, activation: now });
  return quote;
}

export interface FirstPostpaidCharge {
  /** Service charge after discount, before tax. */
  amount: number;
  note: string;
}

/**
 * The first monthly bill of a POSTPAID customer who signed up with proration: the days from `from`
 * to the next billing day, plus one whole month when the bill is due a cycle after that (the
 * billing day fell before the monthly run, or the short period was carried over).
 *
 * Null means no bill for this due date: it is not after the sign-up day, or it would cover fewer
 * than MIN_FIRST_PERIOD_DAYS days, which the next month's bill then includes.
 */
export function firstPostpaidCharge(input: {
  from: Date;
  dueDate: Date;
  billingDay: number | null | undefined;
  monthlyPrice: number;
}): FirstPostpaidCharge | null {
  const start = companyDate(input.from);
  const due = companyDate(input.dueDate);
  if (daysBetween(start, due) <= 0) return null;

  const billingDay = clampBillingDay(input.billingDay);
  const thisMonth = anchorIn(start, billingDay);
  const next = start.day < thisMonth.day ? thisMonth : anchorIn(shiftMonth(start, 1), billingDay);
  const cyclesAfter = (due.year - next.year) * 12 + (due.month - next.month);
  if (cyclesAfter < 0) return null;

  const days = daysBetween(start, next);
  const cycleDays = daysBetween(anchorIn(shiftMonth(next, -1), billingDay), next);
  if (cyclesAfter === 0 && days < MIN_FIRST_PERIOD_DAYS) return null;

  const prorated = days >= cycleDays ? input.monthlyPrice : Math.min(input.monthlyPrice, ceilToUnit((input.monthlyPrice * days) / cycleDays));
  // Never more than one whole month on top, even when earlier monthly runs were missed.
  const full = cyclesAfter > 0 ? input.monthlyPrice : 0;
  return {
    amount: prorated + full,
    note: `Prorata ${formatYMD(start)} s/d ${formatYMD(next)}: ${days} dari ${cycleDays} hari${full ? ', ditambah 1 bulan penuh' : ''}`,
  };
}

/** What the automatic run on the 1st will bill first, for showing before the customer is saved. */
export function estimateFirstPostpaidBill(input: {
  from: Date;
  billingDay: number | null | undefined;
  monthlyPrice: number;
}): (FirstPostpaidCharge & { dueDate: Date }) | null {
  const start = companyDate(input.from);
  const billingDay = clampBillingDay(input.billingDay);
  for (let months = 1; months <= 2; months++) {
    const dueDate = endOfCompanyDay(anchorIn(shiftMonth(start, months), billingDay));
    const charge = firstPostpaidCharge({ ...input, dueDate });
    if (charge) return { ...charge, dueDate };
  }
  return null;
}

/**
 * Whether an invoice already charged a month of service, which is what ends the "first bill" of a
 * prorated customer. A smaller manual bill (cable, fee) does not, so it cannot cancel the proration.
 */
export function isServiceBill(
  invoice: { invoiceType?: string | null; baseAmount?: number | null; amount: number; notes?: string | null },
  monthlyPrice: number,
): boolean {
  return invoice.invoiceType === 'RENEWAL'
    || !!invoice.notes?.startsWith('Prorata ')
    || (invoice.baseAmount ?? invoice.amount) >= monthlyPrice;
}

export function formatYMD({ year, month, day }: YMD): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
