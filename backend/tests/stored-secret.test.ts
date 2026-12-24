/** Run with: npx tsx tests/stored-secret.test.ts */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { decryptStoredSecret, encryptStoredSecret } from '../src/lib/stored-secret';
import { normalizeAcsHost } from '../src/lib/genieacs/host';

const prod = { NODE_ENV: 'production' };

// Produksi tanpa ENCRYPTION_KEY: dulu gagal, kini memakai NEXTAUTH_SECRET.
const a = { ...prod, NEXTAUTH_SECRET: 'rahasia-sesi-server' };
const stored = encryptStoredSecret('sandi-nbi', a);
assert.match(stored, /^[0-9a-f]{32}:[0-9a-f]+$/);
assert.equal(decryptStoredSecret(stored, a), 'sandi-nbi');
assert.equal(decryptStoredSecret(stored, { ...prod, NEXTAUTH_SECRET: 'lain' }), null);

// Tanpa kunci sama sekali di produksi: galat yang jelas, bukan crash kripto.
assert.throws(() => encryptStoredSecret('x', prod), /ENCRYPTION_KEY atau NEXTAUTH_SECRET/);

// ENCRYPTION_KEY pendek tidak lagi membuat createCipheriv gagal.
const short = { ...prod, ENCRYPTION_KEY: 'pendek' };
assert.equal(decryptStoredSecret(encryptStoredSecret('abc', short), short), 'abc');

// Kompatibel dengan data lama: ENCRYPTION_KEY 32 karakter (format installer) dan kunci bawaan lama.
function legacy(text: string, keyText: string): string {
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv('aes-256-cbc', Buffer.from(keyText.slice(0, 32)), iv);
  return `${iv.toString('hex')}:${c.update(text, 'utf8', 'hex')}${c.final('hex')}`;
}
const hex32 = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
assert.equal(decryptStoredSecret(legacy('lama', hex32), { ...prod, ENCRYPTION_KEY: hex32 }), 'lama');
assert.equal(encryptStoredSecret('x', { ENCRYPTION_KEY: hex32 }).length > 33, true);
assert.equal(decryptStoredSecret(legacy('bawaan', 'default-encryption-key-change-this-32'), a), 'bawaan');

// Teks biasa (data sangat lama) tidak dianggap terenkripsi.
assert.equal(decryptStoredSecret('kata-sandi-biasa', a), null);
assert.equal(decryptStoredSecret('abc:def', a), null);

// Muat di kolom VARCHAR(191): kata sandi NBI Native ACS 64 karakter dulu menjadi 193.
for (const n of [1, 15, 16, 63, 64, 65, 80, 111]) {
  const plain = 'k'.repeat(n);
  const s = encryptStoredSecret(plain, a);
  assert.ok(s.length <= 191, `${n} -> ${s.length}`);
  assert.equal(s.startsWith('v2:'), n >= 64); // yang pendek tetap format lama
  assert.equal(decryptStoredSecret(s, a), plain);
}
assert.throws(() => encryptStoredSecret('k'.repeat(112), a), /terlalu panjang/);
assert.equal(decryptStoredSecret(encryptStoredSecret('k'.repeat(64), a), { ...prod, NEXTAUTH_SECRET: 'lain' }), null);
assert.equal(decryptStoredSecret('v2:bukan-terenkripsi', a), null);

// Alamat server.
const ok = (i: string, p: 'genieacs' | 'native') => normalizeAcsHost(i, p) as { host: string; note?: string };
assert.equal(ok('http://10.0.0.1:7557/', 'genieacs').host, 'http://10.0.0.1:7557');
assert.equal(ok('  https://rustacs.contoh.id ', 'native').host, 'https://rustacs.contoh.id/nbi');
assert.ok(ok('https://rustacs.contoh.id/', 'native').note);
assert.equal(ok('https://rustacs.contoh.id/nbi/', 'native').host, 'https://rustacs.contoh.id/nbi');
assert.equal(ok('http://nms:5000/api/v1/acs/nbi', 'native').host, 'http://nms:5000/api/v1/acs/nbi');
assert.equal(ok('http://10.0.0.1:7557?x=1#y', 'genieacs').host, 'http://10.0.0.1:7557');
assert.equal(ok('https://acs.contoh.id', 'genieacs').host, 'https://acs.contoh.id');
assert.ok('error' in normalizeAcsHost('bukan url', 'native'));
assert.ok('error' in normalizeAcsHost('javascript:alert(1)', 'genieacs'));
assert.ok('error' in normalizeAcsHost('ftp://x', 'genieacs'));

console.log('stored-secret + host: ok');
