import { describe, it, expect, vi } from 'vitest';
import { mikrotikRate, swapPairs } from '../src/server/services/mikrotik/speed-order';
import { migrateProfileLimits } from '../src/server/services/mikrotik/limit-migration';

const fake = (pppoe: any[], hotspot: any[], restricted: boolean) => ({
  pppoeProfile: { findMany: vi.fn(async () => pppoe), update: vi.fn() },
  hotspotProfile: { findMany: vi.fn(async () => hotspot), update: vi.fn() },
  radgroupcheck: { findFirst: vi.fn(async () => (restricted ? { id: 1 } : null)) },
  radgroupreply: { updateMany: vi.fn() },
});

describe('urutan upload/download', () => {
  it('menulis upload dulu dan menukar semua pasangan', () => {
    expect(mikrotikRate(20, 5)).toBe('5M/20M');
    expect(swapPairs('20M/5M 40M/10M 15M/4M 8 8 2M/1M')).toBe('5M/20M 10M/40M 4M/15M 8 8 1M/2M');
  });

  it('memperbaiki paket lama tanpa mengubah batas perangkat', async () => {
    const db = fake(
      [{ id: 'a', name: 'A', groupName: 'a', downloadSpeed: 20, uploadSpeed: 5, rateLimit: '20M/5M', sharedUser: true }],
      [{ id: 'h', name: 'H', speed: '10M/2M' }],
      true,
    );
    await migrateProfileLimits(db as any, () => {});
    expect(db.pppoeProfile.update).toHaveBeenCalledWith({ where: { id: 'a' }, data: { limitVersion: 1, sharedUser: false, rateLimit: '5M/20M' } });
    expect(db.hotspotProfile.update).toHaveBeenCalledWith({ where: { id: 'h' }, data: { speed: '2M/10M', speedOrder: 1 } });
  });

  it('tidak menukar paket yang sudah benar', async () => {
    const db = fake([{ id: 'b', name: 'B', groupName: 'b', downloadSpeed: 20, uploadSpeed: 5, rateLimit: '5M/20M' }], [], false);
    await migrateProfileLimits(db as any, () => {});
    expect(db.pppoeProfile.update).toHaveBeenCalledWith({ where: { id: 'b' }, data: { limitVersion: 1, sharedUser: true } });
  });
});
