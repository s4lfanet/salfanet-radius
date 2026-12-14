/**
 * Logger bersama: penyamaran data sensitif, serialisasi error, dan level.
 * Run with: npx tsx tests/logger.test.ts
 */
import assert from 'node:assert/strict';
import { createLogger, sanitize, serializeError } from '../src/lib/logger';

// Kunci sensitif disamarkan di semua kedalaman.
const s = sanitize({ user: 'tian', password: 'rahasia', nested: { apiKey: 'k', Authorization: 'Bearer x', ok: 1 } }) as Record<string, any>;
assert.equal(s.user, 'tian');
assert.equal(s.password, '[disamarkan]');
assert.equal(s.nested.apiKey, '[disamarkan]');
assert.equal(s.nested.Authorization, '[disamarkan]');
assert.equal(s.nested.ok, 1);

// String panjang dan struktur dalam dibatasi.
assert.ok(String(sanitize('x'.repeat(2000))).length < 600);
assert.equal((sanitize({ a: { b: { c: { d: 1 } } } }) as any).a.b.c, '[terlalu dalam]');

// Error diserialisasi dengan nama, pesan, dan stack.
const e = serializeError(Object.assign(new Error('gagal'), { code: 'P2002' }));
assert.equal(e.message, 'gagal');
assert.equal(e.code, 'P2002');
assert.ok(typeof e.stack === 'string');
assert.equal(serializeError('teks').message, 'teks');

// Keluaran produksi: satu baris JSON, error ke stderr, debug disaring pada level info.
const out: string[] = [];
const errs: string[] = [];
const origLog = console.log;
const origErr = console.error;
console.log = (l: string) => out.push(l);
console.error = (l: string) => errs.push(l);
const env = process.env as Record<string, string | undefined>;
const prev = { n: env.NODE_ENV, l: env.LOG_LEVEL };
env.NODE_ENV = 'production';
env.LOG_LEVEL = 'info';
try {
  const log = createLogger('pembayaran', { requestId: 'abc123' });
  log.debug('tidak muncul');
  log.info('masuk', { invoice: 'INV-1', token: 'rahasia' });
  log.error('gagal bayar', new Error('timeout'));
} finally {
  console.log = origLog;
  console.error = origErr;
  env.NODE_ENV = prev.n;
  env.LOG_LEVEL = prev.l;
}
assert.equal(out.length, 1);
assert.equal(errs.length, 1);
const info = JSON.parse(out[0]);
assert.equal(info.scope, 'pembayaran');
assert.equal(info.requestId, 'abc123');
assert.equal(info.invoice, 'INV-1');
assert.equal(info.token, '[disamarkan]');
const err = JSON.parse(errs[0]);
assert.equal(err.level, 'error');
assert.equal(err.err.message, 'timeout');

console.log('logger.test.ts: semua lolos');
