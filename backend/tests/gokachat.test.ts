/** Run with: npx tsx tests/gokachat.test.ts */
import assert from 'node:assert/strict';
import { gokachatBaseUrl, gokachatPhone, sendViaGokachat } from '../src/server/services/notifications/gokachat';

const resp = (status: number, json: any) => ({ ok: status < 300, status, json: async () => json });

async function main() {
  assert.equal(gokachatBaseUrl('https://evil.example.com'), 'https://gokachat.com/api/v1/unofficial');
  assert.equal(gokachatBaseUrl('https://gokachat.com/api/v1/unofficial/'), 'https://gokachat.com/api/v1/unofficial');
  assert.equal(gokachatBaseUrl(''), 'https://gokachat.com/api/v1/unofficial');
  assert.equal(gokachatPhone('0812-3456-7890'), '6281234567890');
  assert.equal(gokachatPhone('+62 812 3456 7890'), '6281234567890');
  assert.equal(gokachatPhone('81234567890'), '6281234567890');
  assert.equal(gokachatPhone('6281234567890'), '6281234567890');

  // berhasil (202) tanpa deviceId
  let calls: any[] = [];
  const r = await sendViaGokachat({ apiKey: ' gkc_test ' }, '08123456789', 'Halo', async (u, i) => {
    calls.push({ u, i });
    return resp(202, { data: { id: 'b1', status: 'queued', queuePosition: 3 } });
  });
  assert.deepEqual(r, { id: 'b1', status: 'queued', queuePosition: 3 });
  assert.equal(calls[0].u, 'https://gokachat.com/api/v1/unofficial/messages');
  assert.equal(calls[0].i.method, 'POST');
  assert.equal(calls[0].i.headers.Authorization, 'Bearer gkc_test');
  assert.deepEqual(JSON.parse(calls[0].i.body), { to: '628123456789', text: 'Halo' });

  // dengan deviceId
  calls = [];
  await sendViaGokachat({ apiKey: 'k', senderNumber: ' dev-1 ' }, '0812111', 'x', async (_u, i) => {
    calls.push(JSON.parse(i.body));
    return resp(202, { data: { id: 'b2', status: 'queued' } });
  });
  assert.equal(calls[0].deviceId, 'dev-1');

  // host lain diabaikan: token tidak dikirim ke sana
  calls = [];
  await sendViaGokachat({ apiKey: 'k', apiUrl: 'https://evil.example.com' }, '0812111', 'x', async (u) => {
    calls.push(u);
    return resp(202, { data: {} });
  });
  assert.equal(calls[0], 'https://gokachat.com/api/v1/unofficial/messages');

  // galat
  await assert.rejects(sendViaGokachat({ apiKey: ' ' }, '0812111', 'x'), /token/);
  await assert.rejects(sendViaGokachat({ apiKey: 'k' }, '0812111', 'x', async () => resp(401, {})), /tidak valid/);
  await assert.rejects(sendViaGokachat({ apiKey: 'k' }, '0812111', 'x', async () => resp(429, {})), /120 request/);
  await assert.rejects(
    sendViaGokachat({ apiKey: 'k' }, '0812111', 'x', async () => resp(422, { error: { message: 'device offline' } })),
    /422: device offline/,
  );
  await assert.rejects(
    sendViaGokachat({ apiKey: 'k' }, '0812111', 'x', async () => ({ ok: false, status: 500, json: async () => { throw new Error('x'); } })),
    /error 500$/,
  );

  console.log('gokachat: ok');
}

main().catch((e) => { console.error(e); process.exit(1); });
