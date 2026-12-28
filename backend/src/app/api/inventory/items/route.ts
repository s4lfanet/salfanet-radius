import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { inventoryFailure, recordMovement, toCount } from '@/server/services/inventory.service';
import { itemData } from '@/server/services/inventory-input';

const fail = (error: unknown) => {
  const f = inventoryFailure(error);
  return NextResponse.json({ error: f.message }, { status: f.status });
};

export async function GET() {
  const auth = await requirePermission('inventory.view');
  if (!auth.authorized) return auth.response;
  try {
    const items = await prisma.inventoryItem.findMany({
      where: { isActive: true },
      include: { category: { select: { name: true } }, supplier: { select: { name: true } } },
      orderBy: { name: 'asc' },
    });
    return NextResponse.json({ items });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('inventory.manage');
  if (!auth.authorized) return auth.response;
  try {
    const body = await request.json();
    const data = itemData(body);
    const initial = toCount(body.initialStock, 'Stok awal');
    // Kode barang yang pernah dinonaktifkan dipakai lagi oleh barang yang sama.
    const old = await prisma.inventoryItem.findUnique({ where: { sku: data.sku } });
    const item = old && !old.isActive
      ? await prisma.inventoryItem.update({ where: { id: old.id }, data: { ...data, isActive: true } })
      : await prisma.inventoryItem.create({ data });
    if (initial > 0) {
      await recordMovement({
        itemId: item.id,
        type: 'ADJUSTMENT',
        quantity: initial,
        notes: 'Stok awal',
        userId: auth.userId,
        userName: auth.session.user?.name,
      });
    }
    return NextResponse.json({ item }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
