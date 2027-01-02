import { firstPostpaidCharge, isServiceBill, estimateFirstPostpaidBill } from '@/server/services/billing/first-period-quote';
import { companyDate } from '@/server/services/billing/invoice-schedule';
/**
 * First invoice quote tests (prorata for new customers)
 *
 * Dates are written in WIB (Asia/Jakarta) and converted to instants, the way the app stores them.
 *
 * Run with: npx tsx tests/first-period-quote.test.ts
 */
import { quoteFirstPeriod, quoteSignup, formatYMD, MIN_FIRST_PERIOD_DAYS, type FirstPeriodInput } from '../src/server/services/billing/first-period-quote';
import { dueBeforeSignup } from '../src/server/services/billing/first-period';

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  PASS: ${message}`);
    passed++;
  } else {
    console.error(`  FAIL: ${message}`);
    failed++;
  }
}

function eq<T>(actual: T, expected: T, message: string) {
  assert(actual === expected, `${message} (expected ${String(expected)}, got ${String(actual)})`);
}

/** Noon on the given WIB date, so it stays on that date in any reading. */
function wib(y: number, m: number, d: number, hour = 12): Date {
  return new Date(Date.UTC(y, m - 1, d, hour - 7, 0, 0));
}

const MONTHLY = { validityUnit: 'MONTHS', validityValue: 1 };

function quote(over: Partial<FirstPeriodInput>) {
  return quoteFirstPeriod({
    subscriptionType: 'POSTPAID',
    prorate: true,
    activation: wib(2026, 11, 20),
    billingDay: 5,
    price: 150_000,
    validity: MONTHLY,
    ...over,
  });
}

function section(name: string) {
  console.log(`\n--- ${name} ---`);
}

function postpaidMidCycle() {
  section('Postpaid, 20 Nov, billing day 5');
  const q = quote({});
  eq(q.prorated, true, 'prorated');
  eq(q.days, 15, 'days to 5 Dec');
  eq(q.cycleDays, 30, 'cycle 5 Nov to 5 Dec');
  eq(q.proratedAmount, 75_000, 'half of 150.000');
  eq(q.totalAmount, 75_000, 'total');
  eq(formatYMD(q.periodEndDate), '2026-12-05', 'runs to 5 Dec');
  eq(q.expiredAt.toISOString(), '2026-12-05T16:59:59.999Z', 'expiry is the end of 5 Dec WIB');
  eq(q.bundledNextCycle, false, 'not bundled');
}

function beforeBillingDay() {
  section('Signing up before the billing day this month');
  const q = quote({ activation: wib(2026, 11, 1), billingDay: 15 });
  eq(q.days, 14, '1 Nov to 15 Nov');
  eq(q.cycleDays, 31, 'cycle is 15 Oct to 15 Nov, not November');
  eq(q.proratedAmount, 67_800, '150.000 x 14/31 = 67.741, rounded up to 67.800');
}

function onBillingDay() {
  section('Signing up on the billing day');
  const q = quote({ activation: wib(2026, 11, 5) });
  eq(q.days, 30, 'a whole cycle');
  eq(q.proratedAmount, 150_000, 'full price');
  eq(q.bundledNextCycle, false, 'not bundled');
  eq(formatYMD(q.periodEndDate), '2026-12-05', 'next cycle ends 5 Dec');
}

function shortStubIsBundled() {
  section('Fewer than the minimum days left');
  eq(MIN_FIRST_PERIOD_DAYS, 7, 'minimum is 7 days');
  const q = quote({ activation: wib(2026, 11, 3), billingDay: 5 });
  eq(q.days, 2, '2 days to 5 Nov');
  eq(q.bundledNextCycle, true, 'bundled');
  eq(q.serviceAmount, q.proratedAmount + 150_000, 'stub plus a whole cycle');
  eq(formatYMD(q.periodEndDate), '2026-12-05', 'runs to the following billing day');
  const exactly7 = quote({ activation: wib(2026, 11, 28), billingDay: 5 });
  eq(exactly7.days, 7, '28 Nov to 5 Dec');
  eq(exactly7.bundledNextCycle, false, '7 days is not short');
}

function endOfMonthBillingDays() {
  section('Billing day 31 in a shorter month');
  const q = quote({ activation: wib(2026, 4, 10), billingDay: 31 });
  eq(formatYMD(q.periodEndDate), '2026-04-30', 'falls on 30 Apr');
  eq(q.cycleDays, 30, '31 Mar to 30 Apr');
  eq(q.days, 20, '10 Apr to 30 Apr');
  eq(q.proratedAmount, 100_000, '150.000 x 20/30');
  const feb = quote({ activation: wib(2027, 2, 1), billingDay: 31 });
  eq(formatYMD(feb.periodEndDate), '2027-02-28', 'falls on 28 Feb');
}

function yearRollover() {
  section('Year rollover');
  const q = quote({ activation: wib(2026, 12, 20), billingDay: 5 });
  eq(formatYMD(q.periodEndDate), '2027-01-05', 'runs to 5 Jan');
  eq(q.days, 16, '20 Dec to 5 Jan');
  eq(q.cycleDays, 31, '5 Dec to 5 Jan');
}

function january31() {
  section('Sign-up on 31 Jan (month-end overflow)');
  const prorated = quote({ activation: wib(2027, 1, 31), billingDay: 5 });
  eq(prorated.days, 5, '31 Jan to 5 Feb');
  eq(prorated.bundledNextCycle, true, 'bundled');
  eq(formatYMD(prorated.periodEndDate), '2027-03-05', 'to 5 Mar, February is not skipped');
  const full = quote({ activation: wib(2027, 1, 31), billingDay: 5, prorate: false });
  eq(formatYMD(full.periodEndDate), '2027-02-05', 'unprorated runs to 5 Feb');
}

function roundingAndCap() {
  section('Rounding');
  const q = quote({ price: 100_000, activation: wib(2026, 11, 20), billingDay: 1 });
  eq(q.days, 11, '20 Nov to 1 Dec');
  eq(q.proratedAmount, 36_700, '100.000 x 11/30 = 36.666 up to 36.700');
  const cheap = quote({ price: 50, activation: wib(2026, 11, 20), billingDay: 5 });
  assert(cheap.proratedAmount <= 50, 'never above the monthly price');
  const free = quote({ price: 0 });
  eq(free.totalAmount, 0, 'a free package stays free');
}

function discountTaxAndFee() {
  section('Discount, tax and installation fee');
  const q = quote({ discount: 30_000, ppnRate: 11, installationFee: 100_000 });
  eq(q.monthlyPrice, 120_000, 'discount comes off before prorating');
  eq(q.proratedAmount, 60_000, 'half of 120.000');
  eq(q.baseAmount, 160_000, 'service plus fee, before tax');
  eq(q.taxAmount, 17_600, '11% of 160.000');
  eq(q.totalAmount, 177_600, 'total');
  eq(q.installationFee, 100_000, 'the fee is not prorated');
}

function notProrated() {
  section('Prorata off');
  const post = quote({ prorate: false });
  eq(post.prorated, false, 'not prorated');
  eq(post.serviceAmount, 150_000, 'one whole price');
  eq(post.days, 0, 'no days');
  eq(formatYMD(post.periodEndDate), '2026-12-05', 'postpaid runs to the next billing day');
  const pre = quote({ subscriptionType: 'PREPAID', prorate: false });
  eq(pre.serviceAmount, 150_000, 'prepaid pays one whole price');
  eq(formatYMD(pre.periodEndDate), '2026-12-20', 'prepaid runs one period from the sign-up day');
}

function prepaid() {
  section('Prepaid prorata');
  const q = quote({ subscriptionType: 'PREPAID', activation: wib(2026, 11, 20), billingDay: 1 });
  eq(q.prorated, true, 'prorated');
  eq(q.days, 11, '20 Nov to 1 Dec');
  eq(q.proratedAmount, 55_000, '150.000 x 11/30');
  eq(formatYMD(q.periodEndDate), '2026-12-01', 'renews on the 1st from now on');
  eq(q.expiredAt.toISOString(), '2026-12-01T16:59:59.999Z', 'expiry is the end of 1 Dec WIB');

  const days = quote({ subscriptionType: 'PREPAID', validity: { validityUnit: 'DAYS', validityValue: 30 } });
  eq(days.prorated, false, 'not prorated for a 30 day package');
  assert(days.unavailableReason !== null, 'says why');
  eq(days.serviceAmount, 150_000, 'charged as a whole price');
  eq(formatYMD(days.periodEndDate), '2026-12-20', 'expiry from the usual rule');

  const quarterly = quote({ subscriptionType: 'PREPAID', validity: { validityUnit: 'MONTHS', validityValue: 3 } });
  eq(quarterly.prorated, false, 'not prorated for a 3 month package');

  const postDays = quote({ validity: { validityUnit: 'DAYS', validityValue: 30 } });
  eq(postpaidUnaffected(postDays), true, 'postpaid does not care about validity');
}

function postpaidUnaffected(q: ReturnType<typeof quote>) {
  return q.prorated === true && q.unavailableReason === null;
}

function timezone() {
  section('Company day, not UTC day');
  // 20 Nov 18:00 UTC is 21 Nov 01:00 in Jakarta.
  const q = quote({ activation: new Date('2026-11-20T18:00:00Z'), billingDay: 5 });
  eq(formatYMD(q.activationDate), '2026-11-21', 'activation date is the Jakarta date');
  eq(q.days, 14, '21 Nov to 5 Dec');
}

function billingDayInput() {
  section('Odd billing day input');
  eq(formatYMD(quote({ billingDay: null }).periodEndDate), '2026-12-01', 'missing means the 1st');
  eq(formatYMD(quote({ billingDay: 0 }).periodEndDate), '2026-12-01', '0 means the 1st');
  eq(formatYMD(quote({ billingDay: 99 }).periodEndDate), '2026-11-30', '99 is capped to 31, then to the month length');
}

function backdatedSignup() {
  section('Past start date');
  const now = wib(2026, 11, 20);
  const input: FirstPeriodInput = { subscriptionType: 'POSTPAID', prorate: true, activation: wib(2026, 11, 15), billingDay: 5, price: 150_000, validity: MONTHLY };
  const recent = quoteSignup(input, now);
  eq(formatYMD(recent.activationDate), '2026-11-15', 'a few days back bills from that day');
  eq(recent.days, 20, '15 Nov to 5 Dec');
  const old = quoteSignup({ ...input, activation: wib(2026, 10, 20) }, now);
  eq(formatYMD(old.activationDate), '2026-11-20', 'a date that would leave the customer expired bills from today');
  assert(old.expiredAt > now, 'the service runs into the future');
  const future = quoteSignup({ ...input, activation: wib(2026, 12, 1) }, now);
  eq(formatYMD(future.activationDate), '2026-12-01', 'a future start date is kept');
}

function billBeforeSignup() {
  section('Bill due before sign-up');
  const signedUp = wib(2026, 11, 20);
  eq(dueBeforeSignup(wib(2026, 11, 5, 23), signedUp), true, '5 Nov is before 20 Nov');
  eq(dueBeforeSignup(wib(2026, 11, 20, 23), signedUp), false, 'the sign-up day itself is not before');
  eq(dueBeforeSignup(wib(2026, 12, 5, 23), signedUp), false, '5 Dec is after');
}

function run() {
  postpaidMidCycle();
  beforeBillingDay();
  onBillingDay();
  shortStubIsBundled();
  endOfMonthBillingDays();
  yearRollover();
  january31();
  roundingAndCap();
  discountTaxAndFee();
  notProrated();
  prepaid();
  timezone();
  billingDayInput();
  backdatedSignup();
  billBeforeSignup();

console.log('\n--- First monthly bill of a prorated postpaid customer ---');
{
  const day = (ymd: string) => new Date(`${ymd}T12:00:00+07:00`);
  const bill = (from: string, due: string, billingDay: number) =>
    firstPostpaidCharge({ from: day(from), dueDate: day(due), billingDay, monthlyPrice: 150_000 })?.amount ?? null;
  eq(bill('2027-01-23', '2027-02-10', 10), 87_100, '23 Jan, due 10 Feb: 18 of 31 days');
  eq(bill('2027-01-10', '2027-02-01', 1), 106_500, '10 Jan, due 1 Feb: 22 of 31 days');
  eq(bill('2027-01-10', '2027-02-20', 20), 198_400, 'due a cycle later adds one month');
  eq(bill('2027-01-10', '2027-04-20', 20), 198_400, 'never more than one month added');
  eq(bill('2027-01-28', '2027-02-01', 1), null, '4 days: no bill this month');
  eq(bill('2027-01-28', '2027-03-01', 1), 169_400, '4 days carried to the next bill');
  eq(bill('2027-01-23', '2027-01-10', 10), null, 'due before sign-up: no bill');
  eq(bill('2027-01-10', '2027-02-10', 10), 150_000, 'signed up on the billing day: whole month');
  eq(isServiceBill({ invoiceType: 'MONTHLY', amount: 25_000 }, 150_000), false, 'a small manual charge is not a service bill');
  eq(isServiceBill({ invoiceType: 'MONTHLY', amount: 166_500, baseAmount: 150_000 }, 150_000), true, 'a full month is');
  eq(isServiceBill({ invoiceType: 'MONTHLY', amount: 87_100, notes: 'Prorata 2027-01-23' }, 150_000), true, 'a prorated bill is');
  const e = estimateFirstPostpaidBill({ from: day('2027-01-28'), billingDay: 1, monthlyPrice: 150_000 });
  eq(e && `${formatYMD(companyDate(e.dueDate))} ${e.amount}`, '2027-03-01 169400', 'estimate skips the short month');
}


  console.log(`\n${passed} passed, ${failed} failed`);
  // lib/timezone starts a database lookup that would keep the process open.
  process.exit(failed > 0 ? 1 : 0);
}

run();
