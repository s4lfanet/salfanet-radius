/** Run with: npx tsx tests/xendit-session.test.ts */
import assert from 'node:assert/strict';
import { buildSessionPayload, createXenditSession, parseSessionWebhook } from '../src/lib/xendit-session';

const resp = (status: number, json: any) => ({ ok: status < 300, status, json: async () => json });

async function main() {
  const now = new Date('2026-12-15T10:00:00Z');
  const p = buildSessionPayload(
    { referenceId: 'INV-1', amount: 150000.4, description: 'Tagihan', customerName: '  Budi ', successUrl: 'https://x.id/ok', cancelUrl: 'http://x.id/no' },
    now,
  );
  assert.equal(p.reference_id, 'INV-1');
  assert.equal(p.amount, 150000);
  assert.equal(p.session_type, 'PAY');
  assert.equal(p.mode, 'PAYMENT_LINK');
  assert.equal(p.currency, 'IDR');
  assert.equal(p.country, 'ID');
  assert.equal(p.expires_at, '2026-12-16T10:00:00.000Z');
  assert.equal(p.customer.individual_detail.given_names, 'Budi');
  assert.equal((p as any).success_return_url, 'https://x.id/ok');
  assert.equal((p as any).cancel_return_url, undefined, 'http dilewati');
  assert.throws(() => buildSessionPayload({ referenceId: 'A', amount: 0, description: '', customerName: '' }), /lebih dari nol/);
  assert.throws(() => buildSessionPayload({ referenceId: 'x'.repeat(65), amount: 1, description: '', customerName: '' }), /1-64/);
  assert.equal(buildSessionPayload({ referenceId: 'A', amount: 1, description: '', customerName: '' }).customer.individual_detail.given_names, 'Pelanggan');

  // Pembuatan session
  let call: any;
  const r = await createXenditSession('xnd_key', { referenceId: 'INV-1', amount: 1000, description: 'd', customerName: 'A' }, async (u, i) => {
    call = { u, i };
    return resp(201, { payment_session_id: 'ps-1', payment_link_url: 'https://xen.to/abc', status: 'ACTIVE', expires_at: 'x' });
  });
  assert.equal(call.u, 'https://api.xendit.co/sessions');
  assert.equal(call.i.headers.Authorization, `Basic ${Buffer.from('xnd_key:').toString('base64')}`);
  assert.deepEqual([r.id, r.invoiceUrl], ['ps-1', 'https://xen.to/abc']);

  await assert.rejects(createXenditSession('', { referenceId: 'A', amount: 1, description: '', customerName: '' }), /belum diisi/);
  await assert.rejects(createXenditSession('k', { referenceId: 'A', amount: 1, description: '', customerName: '' }, async () => resp(401, {})), /API key/);
  await assert.rejects(
    createXenditSession('k', { referenceId: 'A', amount: 1, description: '', customerName: '' }, async () => resp(400, { error_code: 'INVALID_AMOUNT', message: 'bad' })),
    /INVALID_AMOUNT/,
  );
  await assert.rejects(createXenditSession('k', { referenceId: 'A', amount: 1, description: '', customerName: '' }, async () => resp(200, {})), /Xendit/);

  // Webhook
  const done = parseSessionWebhook({ event: 'payment_session.completed', data: { payment_session_id: 'ps-1', reference_id: 'INV-1', amount: 150000, status: 'COMPLETED' } }, now);
  assert.deepEqual(
    [done?.orderId, done?.status, done?.transactionId, done?.amount, done?.paidAt?.toISOString()],
    ['INV-1', 'settlement', 'ps-1', 150000, now.toISOString()],
  );
  const exp = parseSessionWebhook({ event: 'payment_session.expired', data: { payment_session_id: 'ps-2', reference_id: 'INV-2' } });
  assert.equal(exp?.status, 'expire');
  assert.equal(exp?.paidAt, null);
  assert.equal(parseSessionWebhook({ external_id: 'INV-1', status: 'PAID' }), null, 'invoice legacy bukan session');
  assert.equal(parseSessionWebhook({ event: 'payment.capture', data: { reference_id: 'x' } }), null);
  assert.equal(parseSessionWebhook({ event: 'payment_session.completed', data: {} }), null);
  console.log('xendit-session.test.ts: semua lolos');
}
main().catch((e) => { console.error(e); process.exit(1); });
