// End-to-end checks for the fixes made to the legacy backend (risk register
// R-01, R-02, R-26). Needs the Node backend on :3001 using the database from
// generate.mjs. Adds its own rows; deletes nothing.
//
//   DATABASE_URL=… COMPAT_FIXTURES=path.json node legacy-fixes.mjs

import './guard.mjs';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const BASE = process.env.LEGACY_URL || 'http://127.0.0.1:3001';
const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
const url = new URL(process.env.DATABASE_URL);
url.pathname = `/${fixtures.database}`;
const prisma = new PrismaClient({ datasourceUrl: url.href });

const run = Date.now().toString();
let failed = 0;
const check = (name, ok, detail = '') => {
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `  → ${detail}`}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const api = async (path, init = {}) => {
  const response = await fetch(BASE + path, { ...init, signal: AbortSignal.timeout(120_000) });
  return { status: response.status, body: await response.json().catch(() => null) };
};
const post = (path, body, headers = {}) =>
  api(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': '127.0.0.1', ...headers }, body: JSON.stringify(body) });
const session = (user) => ({ cookie: `next-auth.session-token=${fixtures.tokens.admin[user]}` });

// R-26: a deactivated or demoted admin keeps a valid token.
{
  const active = await api('/api/pppoe/areas', { headers: session('super') });
  check('R-26 admin aktif tetap bisa masuk', active.status === 200, active.status);
  const disabled = await api('/api/pppoe/areas', { headers: session('disabled') });
  check('R-26 admin nonaktif ditolak', disabled.status === 401, disabled.status);
  // The token claims SUPER_ADMIN; the account is FINANCE. An unknown job type
  // answers 400 when authorised, so nothing is ever run.
  const demoted = await post('/api/cron', { type: 'tidak_ada' }, session('finance'));
  check('R-26 role diambil dari database, bukan token', demoted.status === 401, demoted.status);
  const superAdmin = await post('/api/cron', { type: 'tidak_ada' }, session('super'));
  check('R-26 super admin tetap bisa memicu cron', superAdmin.status === 400, superAdmin.status);
}

const profile = await prisma.pppoeProfile.create({
  data: { id: `fx_plan_${run}`, name: `Fix ${run}`, price: 150000, downloadSpeed: 10, uploadSpeed: 5, groupName: 'fix' },
});
const customer = (suffix) =>
  prisma.pppoeUser.create({
    data: { id: `fx_user_${suffix}_${run}`, username: `fx${suffix}${run}`, password: 'x', name: 'Fix', phone: `628${suffix}${run.slice(-9)}`, profileId: profile.id, status: 'isolated' },
  });
const otp = (otpEnabled) =>
  prisma.whatsapp_reminder_settings.upsert({
    where: { id: 'fx_wa' },
    create: { id: 'fx_wa', reminderDays: '[]', otpEnabled },
    update: { otpEnabled },
  });

// R-01: /api/customer/login must honour the OTP setting.
{
  const user = await customer('1');
  await otp(true);
  const blocked = await post('/api/customer/login', { identifier: user.phone });
  const sessions = await prisma.customerSession.count({ where: { userId: user.id } });
  check('R-01 OTP aktif: tidak ada token dari nomor HP saja', blocked.status === 403 && !blocked.body?.token && sessions === 0, `status ${blocked.status}, sesi ${sessions}`);
  await otp(false);
  const open = await post('/api/customer/login', { identifier: user.phone });
  check('R-01 OTP nonaktif: perilaku lama dipertahankan', open.status === 200 && !!open.body?.token, open.status);
}

// R-02: a verified payment must end with a paid invoice.
const serverKey = `fx-key-${run}`;
await prisma.paymentGateway.upsert({
  where: { provider: 'midtrans' },
  create: { id: 'fx_midtrans', name: 'Midtrans', provider: 'midtrans', midtransServerKey: serverKey, isActive: true },
  update: { midtransServerKey: serverKey },
});

const bill = async (suffix) => {
  const user = await customer(suffix);
  const invoice = await prisma.invoice.create({
    data: { id: `fx_inv_${suffix}_${run}`, invoiceNumber: `INV-FIX${suffix}-${run.slice(-6)}`, userId: user.id, amount: 150000, dueDate: new Date() },
  });
  const attempt = (n, status) => {
    const orderId = `${invoice.invoiceNumber}-${run}${n}`;
    return prisma.paymentAttempt.create({ data: { invoiceId: invoice.id, orderId, gateway: 'midtrans', amount: invoice.amount, status } });
  };
  return { user, invoice, attempt };
};
const webhook = (orderId, transactionId, amount = '150000.00') =>
  post('/api/payment/webhook', {
    order_id: orderId, transaction_id: transactionId, transaction_status: 'settlement', status_code: '200', gross_amount: amount, payment_type: 'qris',
    signature_key: createHash('sha512').update(`${orderId}200${amount}${serverKey}`).digest('hex'),
  });
const invoiceStatus = async (id) => (await prisma.invoice.findUnique({ where: { id } })).status;

{
  // The invoice transaction fails once, then the gateway retries. The fault is
  // a package change to a plan that does not exist: a foreign key error raised
  // inside the transaction.
  const { invoice, attempt } = await bill('2');
  const { orderId } = await attempt(1, 'CREATED');
  const fee = { items: [{ metadata: { type: 'package_change', newPackageId: 'tidak_ada' } }] };
  await prisma.invoice.update({ where: { id: invoice.id }, data: { additionalFees: fee } });
  const first = await webhook(orderId, `trx-${run}-2`);
  check('R-02 gangguan DB: percobaan pertama gagal', first.status === 500 && (await invoiceStatus(invoice.id)) === 'PENDING', first.status);

  await prisma.invoice.update({ where: { id: invoice.id }, data: { additionalFees: { items: [] } } });
  const retry = await webhook(orderId, `trx-${run}-2`);
  const status = await invoiceStatus(invoice.id);
  check('R-02 retry gateway melunasi invoice', retry.status === 200 && status === 'PAID', `status ${retry.status}, invoice ${status}`);
  const again = await webhook(orderId, `trx-${run}-2`);
  const payments = await prisma.payment.count({ where: { invoiceId: invoice.id } });
  check('R-02 webhook ulang tidak menggandakan pembayaran', again.status === 200 && payments === 1, `payments ${payments}`);
}
{
  // A process killed mid-settlement must not leave a log that makes the retry
  // look like a duplicate. Observed by holding the invoice row briefly, well
  // inside Prisma's 5 s transaction limit.
  const { invoice, attempt } = await bill('5');
  const { orderId } = await attempt(1, 'CREATED');
  let pending;
  let logged;
  await prisma.$transaction(async (tx) => {
    await tx.invoice.update({ where: { id: invoice.id }, data: { status: 'PENDING' } });
    pending = webhook(orderId, `trx-${run}-5`);
    for (let i = 0; i < 20 && !logged; i++) {
      await sleep(100);
      logged = await prisma.webhookLog.findFirst({ where: { orderId } });
    }
  }, { timeout: 4500 });
  await pending;
  const done = await prisma.webhookLog.findFirst({ where: { orderId } });
  check('R-02 log webhook baru "sukses" setelah selesai', logged?.success === false && done?.success === true, `saat proses ${logged?.success}, sesudah ${done?.success}`);
}
{
  // A new payment link cancels the old attempt, but the customer pays the old one.
  const { invoice, attempt, user } = await bill('3');
  const old = await attempt(1, 'CANCELLED');
  await attempt(2, 'CREATED');
  const paid = await webhook(old.orderId, `trx-${run}-3`);
  const status = await invoiceStatus(invoice.id);
  const after = await prisma.pppoeUser.findUnique({ where: { id: user.id } });
  check('R-02 bayar lewat tautan lama tetap melunasi', paid.status === 200 && status === 'PAID' && after.status === 'active', `invoice ${status}, pelanggan ${after.status}`);
}
{
  const { invoice, attempt } = await bill('4');
  const { orderId } = await attempt(1, 'CREATED');
  const short = await webhook(orderId, `trx-${run}-4`, '1000.00');
  const flagged = await prisma.paymentAttempt.findUnique({ where: { orderId } });
  check('R-02 nominal salah tetap ditolak dan ditandai', short.status === 400 && (await invoiceStatus(invoice.id)) === 'PENDING' && flagged.mismatchFlagged, `status ${short.status}`);
}

await prisma.$disconnect();
console.log(failed ? `${failed} check(s) failed` : 'all checks passed');
process.exit(failed ? 1 : 0);
