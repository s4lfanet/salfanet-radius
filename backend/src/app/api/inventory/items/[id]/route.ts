import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { inventoryFailure } from '@/server/services/inventory.service';
import { itemData } from '@/server/services/inventory-input';

const fail = (error: unknown) => {
  const f = inventoryFailure(error);
  return NextResponse.json({ error: f.message }, { status: f.status });
};

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('inventory.manage');
  if (!auth.authorized) return auth.response;
  try {
    const { id } = await params;
    // Jumlah stok tidak bisa diubah di sini, hanya lewat transaksi.
    const item = await prisma.inventoryItem.update({ where: { id }, data: itemData(await request.json()) });
    return NextResponse.json({ item });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requirePermission('inventory.manage');
  if (!auth.authorized) return auth.response;
  try {
    const { id } = await params;
    // Dinonaktifkan, bukan dihapus, supaya riwayatnya tetap ada.
    await prisma.inventoryItem.update({ where: { id }, data: { isActive: false } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
