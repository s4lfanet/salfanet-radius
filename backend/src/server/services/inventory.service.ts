import 'server-only';
import { prisma } from '@/server/db/client';

export type MovementType = 'IN' | 'OUT' | 'ADJUSTMENT';

export class InventoryError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

/** Bilangan bulat tidak negatif; kosong dianggap 0. */
export function toCount(value: unknown, label: string): number {
  if (value === undefined || value === null || value === '') return 0;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 2_000_000_000) throw new InventoryError(`${label} harus angka bulat, minimal 0`);
  return n;
}

export function text(value: unknown): string | null {
  const s = typeof value === 'string' ? value.trim() : '';
  return s || null;
}

export function inventoryFailure(error: unknown) {
  if (error instanceof InventoryError) return { message: error.message, status: error.status };
  if ((error as { code?: string })?.code === 'P2002') return { message: 'Kode atau nama sudah dipakai. Gunakan yang lain.', status: 409 };
  console.error('[inventory]', error);
  return { message: 'Gagal memproses stok barang. Coba lagi.', status: 500 };
}

/**
 * Catat barang masuk, keluar, atau penyesuaian. Untuk ADJUSTMENT, quantity adalah
 * jumlah stok hasil hitung fisik. Stok dan riwayat ditulis dalam satu transaksi,
 * dan stok hanya diubah kalau belum berubah sejak dibaca.
 */
export async function recordMovement(input: {
  itemId: string;
  type: MovementType;
  quantity: number;
  referenceNo?: string | null;
  notes?: string | null;
  userId?: string | null;
  userName?: string | null;
}) {
  if (!['IN', 'OUT', 'ADJUSTMENT'].includes(input.type)) throw new InventoryError('Jenis transaksi tidak dikenal');
  if (input.type !== 'ADJUSTMENT' && input.quantity < 1) throw new InventoryError('Jumlah minimal 1');

  return prisma.$transaction(async (tx) => {
    const item = await tx.inventoryItem.findUnique({ where: { id: input.itemId } });
    if (!item || !item.isActive) throw new InventoryError('Barang tidak ditemukan', 404);

    const previous = item.currentStock;
    const next = input.type === 'IN' ? previous + input.quantity : input.type === 'OUT' ? previous - input.quantity : input.quantity;
    if (next < 0) throw new InventoryError(`Stok tidak cukup. Tersisa ${previous} ${item.unit}.`);

    const updated = await tx.inventoryItem.updateMany({
      where: { id: item.id, currentStock: previous },
      data: { currentStock: next },
    });
    // MySQL melaporkan 0 baris kalau nilainya tidak berubah (penyesuaian ke angka yang sama).
    if (updated.count !== 1 && next !== previous) throw new InventoryError('Stok baru saja berubah. Muat ulang lalu coba lagi.', 409);

    return tx.inventoryMovement.create({
      data: {
        itemId: item.id,
        movementType: input.type,
        quantity: input.type === 'ADJUSTMENT' ? Math.abs(next - previous) : input.quantity,
        previousStock: previous,
        newStock: next,
        referenceNo: input.referenceNo ?? null,
        notes: input.notes ?? null,
        userId: input.userId ?? null,
        userName: input.userName ?? null,
      },
    });
  });
}
