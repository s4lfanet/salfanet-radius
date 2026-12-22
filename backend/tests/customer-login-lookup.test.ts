/**
 * Pencarian pelanggan saat login: nomor kosong atau pengganti tidak boleh membuka akun.
 *
 * Run with: npx tsx tests/customer-login-lookup.test.ts
 */
import { customerLoginConditions } from '../src/lib/customer-login-lookup';

let passed = 0;
let failed = 0;

function eq(actual: unknown, expected: unknown, message: string) {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a === e) {
    console.log(`  PASS: ${message}`);
    passed++;
  } else {
    console.error(`  FAIL: ${message} (expected ${e}, got ${a})`);
    failed++;
  }
}

const withId = { customerId: true };
eq(customerLoginConditions('abc', '', withId), [{ customerId: 'abc' }], 'teks tanpa angka hanya dicari sebagai ID pelanggan');
eq(customerLoginConditions('abc', ''), [], 'login khusus nomor HP: teks tanpa angka tidak mencari apa pun');
eq(customerLoginConditions('   ', '', withId), [], 'spasi tidak mencari apa pun');
eq(customerLoginConditions('0', '62', withId), [{ customerId: '0' }], '"0" bukan nomor HP');
eq(customerLoginConditions('-', ''), [], '"-" bukan nomor HP');
eq(
  customerLoginConditions('0812-3456-7890', '6281234567890', withId),
  [{ phone: '0812-3456-7890' }, { phone: '6281234567890' }, { phone: '081234567890' }, { customerId: '0812-3456-7890' }],
  'nomor HP dicari dalam semua bentuk',
);
eq(
  customerLoginConditions('12345678', '12345678', withId).at(-1),
  { customerId: '12345678' },
  'ID pelanggan 8 angka tetap dicari',
);

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
