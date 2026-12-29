import { describe, it, expect, vi } from 'vitest';
vi.mock('@/server/db/client', () => ({ prisma: {} }));
vi.mock('@/server/services/mikrotik/rate-limit', () => ({ changePPPoERateLimit: vi.fn() }));
import { usageDelta } from '../src/server/services/radius/fup.service';

describe('usageDelta', () => {
  const n = (v: number) => BigInt(v);
  it('menghitung selisih, bukan total sesi', () => {
    expect(usageDelta(n(500), n(300), false)).toBe(n(200));
    expect(usageDelta(n(500), null, true)).toBe(n(500));
    expect(usageDelta(n(500), null, false)).toBe(n(0));
    expect(usageDelta(n(100), n(300), false)).toBe(n(100));
  });
});
