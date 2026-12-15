/**
 * WhatsApp Cloud API Meta: payload, fallback template, dan pesan galat.
 * Run with: npx tsx tests/meta-cloud.test.ts
 */
import assert from 'node:assert/strict';
import {
  buildTemplatePayload,
  buildTextPayload,
  flattenForTemplate,
  friendlyMetaError,
  metaBaseUrl,
  parseMetaError,
  sendViaMetaCloud,
  toMetaPhone,
} from '../src/server/services/notifications/meta-cloud';

async function main() {
  // Nomor dan URL
  assert.equal(toMetaPhone('0812-3456-7890'), '6281234567890');
  assert.equal(toMetaPhone('+62 812 3456 7890'), '6281234567890');
  assert.equal(toMetaPhone('812345'), '62812345');
  assert.equal(metaBaseUrl(''), 'https://graph.facebook.com/v22.0');
  assert.equal(metaBaseUrl('https://graph.facebook.com/v21.0/'), 'https://graph.facebook.com/v21.0');
  assert.equal(metaBaseUrl('https://evil.example.com'), 'https://graph.facebook.com/v22.0', 'host lain ditolak (token tidak bocor)');

  // Parameter template: tanpa baris baru, tab, atau spasi berlebih; dibatasi panjangnya.
  const flat = flattenForTemplate('Halo\r\nTagihan\tRp 100.000\n\n   Jatuh tempo   besok');
  assert.equal(flat, 'Halo | Tagihan Rp 100.000 | Jatuh tempo besok');
  assert.ok(!/[\n\t]/.test(flat));
  assert.ok(flattenForTemplate('x'.repeat(3000)).length <= 1000);

  // Payload
  assert.equal(buildTextPayload('62812', 'hai').type, 'text');
  const t = buildTemplatePayload('62812', 'salfanet_notifikasi', 'id', 'a\nb') as any;
  assert.equal(t.template.name, 'salfanet_notifikasi');
  assert.equal(t.template.language.code, 'id');
  assert.equal(t.template.components[0].parameters[0].text, 'a | b');

  // Galat
  const e = parseMetaError({ error: { code: 190, message: 'Invalid OAuth', fbtrace_id: 'AbC' } }, 401);
  assert.equal(e.code, 190);
  assert.match(friendlyMetaError(e), /token/i);
  assert.match(friendlyMetaError(e), /trace AbC/);

  // Pengiriman teks berhasil
  const calls: any[] = [];
  const ok = async (url: string, init: any) => {
    calls.push({ url, body: JSON.parse(init.body), auth: init.headers.Authorization });
    return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'wamid.X' }], contacts: [{ wa_id: '6281' }] }) };
  };
  const base = { apiKey: 'TOKEN', senderNumber: '1234567890' };
  const r1 = await sendViaMetaCloud(base, '0812345', 'hai', ok);
  assert.equal(r1.mode, 'text');
  assert.equal(r1.messageId, 'wamid.X');
  assert.equal(calls[0].url, 'https://graph.facebook.com/v22.0/1234567890/messages');
  assert.equal(calls[0].auth, 'Bearer TOKEN');
  assert.equal(calls[0].body.to, '62812345');

  // Di luar jendela 24 jam: teks ditolak 131047, lalu template terkirim
  const seq: any[] = [];
  const windowThenOk = async (_u: string, init: any) => {
    const body = JSON.parse(init.body);
    seq.push(body.type);
    if (body.type === 'text') return { ok: false, status: 400, json: async () => ({ error: { code: 131047, message: 'Re-engagement message' } }) };
    return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'wamid.T' }] }) };
  };
  const r2 = await sendViaMetaCloud({ ...base, templateName: 'salfanet_notifikasi', templateLang: 'id' }, '0812345', 'Tagihan\nRp 1', windowThenOk);
  assert.deepEqual(seq, ['text', 'template']);
  assert.equal(r2.mode, 'template');

  // Tanpa template: galat jelas, tidak mencoba template
  seq.length = 0;
  await assert.rejects(() => sendViaMetaCloud(base, '0812345', 'hai', windowThenOk), /131047.*template/s);
  assert.deepEqual(seq, ['text']);

  // Token salah, Phone Number ID salah
  const bad = async () => ({ ok: false, status: 401, json: async () => ({ error: { code: 190, message: 'x' } }) });
  await assert.rejects(() => sendViaMetaCloud(base, '0812345', 'hai', bad), /token/i);
  await assert.rejects(() => sendViaMetaCloud({ apiKey: 'T', senderNumber: '0812345' }, '0812', 'hai', ok), /Phone Number ID/);
  await assert.rejects(() => sendViaMetaCloud({ apiKey: '', senderNumber: '1234567890' }, '0812', 'hai', ok), /token/i);

  console.log('meta-cloud.test.ts: semua lolos');
}
main().catch((e) => { console.error(e); process.exit(1); });
