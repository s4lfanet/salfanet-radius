import { describe, it, expect, vi, beforeEach } from 'vitest';

const item = { id: 'i1', isActive: true, unit: 'pcs', currentStock: 5 };
const tx = {
  inventoryItem: { findUnique: vi.fn(), updateMany: vi.fn() },
  inventoryMovement: { create: vi.fn(async ({ data }: any) => data) },
};
vi.mock('server-only', () => ({}));
vi.mock('@/server/db/client', () => ({ prisma: { $transaction: (fn: any) => fn(tx) } }));

import { recordMovement, toCount } from '../src/server/services/inventory.service';

beforeEach(() => {
  vi.clearAllMocks();
  tx.inventoryItem.findUnique.mockResolvedValue({ ...item });
  tx.inventoryItem.updateMany.mockResolvedValue({ count: 1 });
});

describe('recordMovement', () => {
  it('menambah, mengurangi, dan menyesuaikan stok', async () => {
    expect(await recordMovement({ itemId: 'i1', type: 'IN', quantity: 3 })).toMatchObject({ previousStock: 5, newStock: 8, quantity: 3 });
    expect(await recordMovement({ itemId: 'i1', type: 'OUT', quantity: 5 })).toMatchObject({ newStock: 0 });
    expect(await recordMovement({ itemId: 'i1', type: 'ADJUSTMENT', quantity: 2 })).toMatchObject({ newStock: 2, quantity: 3 });
  });

  it('menolak stok keluar melebihi sisa', async () => {
    await expect(recordMovement({ itemId: 'i1', type: 'OUT', quantity: 6 })).rejects.toThrow('Stok tidak cukup');
    expect(tx.inventoryMovement.create).not.toHaveBeenCalled();
  });

  it('menolak bila stok berubah di tengah jalan', async () => {
    tx.inventoryItem.updateMany.mockResolvedValue({ count: 0 });
    await expect(recordMovement({ itemId: 'i1', type: 'IN', quantity: 1 })).rejects.toThrow('baru saja berubah');
  });

  it('menolak jumlah negatif atau pecahan', () => {
    expect(() => toCount(-1, 'Jumlah')).toThrow();
    expect(() => toCount('1.5', 'Jumlah')).toThrow();
  });
});
