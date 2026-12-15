/** Run with: npx tsx tests/jakarta-time.test.ts */
import assert from 'node:assert/strict';
import { formatJakartaDatetime } from '../src/lib/jakarta-time';

// 16:30 UTC = 23:30 WIB di hari yang sama; 17:30 UTC = 00:30 WIB hari berikutnya.
assert.equal(formatJakartaDatetime(new Date('2026-12-15T16:30:05Z')), '2026-12-15 23:30:05');
assert.equal(formatJakartaDatetime(new Date('2026-12-15T17:30:00Z')), '2026-12-16 00:30:00');
assert.equal(formatJakartaDatetime(new Date('2026-12-31T17:00:00Z')), '2027-01-01 00:00:00');
console.log('jakarta-time.test.ts: semua lolos');
