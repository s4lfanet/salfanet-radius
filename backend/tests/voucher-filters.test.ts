/** Run with: npx tsx tests/voucher-filters.test.ts */
import assert from 'node:assert/strict';
import { buildVoucherWhere } from '../src/server/services/voucher-filters';

const f = { agentId: 'A', batchCode: 'B1', profileId: 'P1', routerId: 'R1', status: 'ACTIVE', search: ' ab ' };

assert.deepEqual(buildVoucherWhere(f), {
  agentId: 'A', batchCode: 'B1', profileId: 'P1', routerId: 'R1', status: 'ACTIVE', code: { contains: 'ab' },
});

// Pilihan dropdown dihitung dari filter lain, tanpa filternya sendiri.
assert.equal('agentId' in buildVoucherWhere(f, 'agentId'), false);
assert.equal(buildVoucherWhere(f, 'agentId').batchCode, 'B1');
assert.equal('batchCode' in buildVoucherWhere(f, 'batchCode'), false);
assert.equal(buildVoucherWhere(f, 'batchCode').agentId, 'A', 'batch hanya milik agen terpilih');
assert.equal('status' in buildVoucherWhere(f, 'status'), false);

// Nilai kosong, "all", dan status tidak dikenal diabaikan; pencarian tetap berlaku di semua pilihan.
assert.deepEqual(buildVoucherWhere({ agentId: 'all', batchCode: '', profileId: null, status: 'HACK' }), {});
assert.deepEqual(buildVoucherWhere({ search: 'x' }, 'agentId'), { code: { contains: 'x' } });
console.log('voucher-filters.test.ts: semua lolos');
