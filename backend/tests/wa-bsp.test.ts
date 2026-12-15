/** Run with: npx tsx tests/wa-bsp.test.ts */
import assert from 'node:assert/strict';
import { dialogBaseUrl, sendVia360dialog, sendViaTwilio, twilioAddress } from '../src/server/services/notifications/wa-bsp';

const resp = (status: number, json: any) => ({ ok: status < 300, status, json: async () => json });

async function main() {
  assert.equal(dialogBaseUrl('https://evil.example.com'), 'https://waba-v2.360dialog.io');
  assert.equal(twilioAddress('whatsapp:+1 415-523-8886'), 'whatsapp:+14155238886');

  // 360dialog: teks berhasil
  let calls: any[] = [];
  let r = await sendVia360dialog({ apiKey: 'K' }, '0812-111', 'Halo', async (u, i) => {
    calls.push({ u, i });
    return resp(200, { messages: [{ id: 'm1' }] });
  });
  assert.equal(r.mode, 'text');
  assert.equal(calls[0].u, 'https://waba-v2.360dialog.io/messages');
  assert.equal(calls[0].i.headers['D360-API-KEY'], 'K');
  assert.equal(JSON.parse(calls[0].i.body).to, '62812111');

  // 360dialog: fallback template
  calls = [];
  r = await sendVia360dialog({ apiKey: 'K', templateName: 'tpl' }, '0812111', 'a\nb', async (_u, i) => {
    calls.push(JSON.parse(i.body));
    return calls.length === 1 ? resp(400, { error: { code: 131047, message: 'x' } }) : resp(200, { messages: [{ id: 'm2' }] });
  });
  assert.equal(r.mode, 'template');
  assert.equal(calls[1].template.components[0].parameters[0].text, 'a | b');

  // 360dialog: tanpa template -> galat jelas; key salah
  await assert.rejects(sendVia360dialog({ apiKey: 'K' }, '0812111', 'x', async () => resp(400, { error: { code: 131047 } })), /template/);
  await assert.rejects(sendVia360dialog({ apiKey: 'K' }, '0812111', 'x', async () => resp(401, {})), /API key/);
  await assert.rejects(sendVia360dialog({ apiKey: ' ' }, '0812111', 'x'), /API key/);

  // Twilio
  const sid = 'AC' + 'a'.repeat(32);
  calls = [];
  r = await sendViaTwilio({ apiKey: `${sid}:tok`, senderNumber: '+14155238886' }, '0812111', 'Halo', async (u, i) => {
    calls.push({ u, i });
    return resp(201, { sid: 'SM1' });
  });
  assert.equal(r.messageId, 'SM1');
  assert.ok(calls[0].u.startsWith('https://api.twilio.com/2010-04-01/Accounts/AC'));
  assert.ok(calls[0].i.headers.Authorization.startsWith('Basic '));
  const f = new URLSearchParams(calls[0].i.body);
  assert.equal(f.get('From'), 'whatsapp:+14155238886');
  assert.equal(f.get('To'), 'whatsapp:+62812111');

  calls = [];
  r = await sendViaTwilio({ apiKey: `${sid}:tok`, senderNumber: '+14155238886', templateName: 'HX123' }, '0812111', 'a\nb', async (_u, i) => {
    calls.push(new URLSearchParams(i.body));
    return calls.length === 1 ? resp(400, { code: 63016, message: 'x' }) : resp(201, { sid: 'SM2' });
  });
  assert.equal(r.mode, 'template');
  assert.equal(calls[1].get('ContentSid'), 'HX123');
  assert.equal(JSON.parse(calls[1].get('ContentVariables')!)['1'], 'a | b');

  await assert.rejects(sendViaTwilio({ apiKey: 'salah', senderNumber: '+1' }, '0812111', 'x'), /AccountSid:AuthToken/);
  await assert.rejects(sendViaTwilio({ apiKey: `${sid}:t` }, '0812111', 'x'), /nomor pengirim/);
  await assert.rejects(sendViaTwilio({ apiKey: `${sid}:t`, senderNumber: '+1415' }, '0812111', 'x', async () => resp(400, { code: 63016 })), /Content SID/);
  console.log('wa-bsp.test.ts: semua lolos');
}
main().catch((e) => { console.error(e); process.exit(1); });
