import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { inventoryFailure, InventoryError, text } from '@/server/services/inventory.service';

const fail = (error: unknown) => {
  const f = inventoryFailure(error);
  return NextResponse.json({ error: f.message }, { status: f.status });
};

/** Kategori dan supplier barang. */
export async function GET() {
  const auth = await requirePermission('inventory.view');
  if (!auth.authorized) return auth.response;
  try {
    const [categories, suppliers] = await Promise.all([
      prisma.inventoryCategory.findMany({ orderBy: { name: 'asc' } }),
      prisma.inventorySupplier.findMany({ orderBy: { name: 'asc' } }),
    ]);
    return NextResponse.json({ categories, suppliers });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('inventory.manage');
  if (!auth.authorized) return auth.response;
  try {
    const body = await request.json();
    const name = text(body.name);
    if (!name) throw new InventoryError('Nama wajib diisi');
    if (body.type === 'supplier') await prisma.inventorySupplier.create({ data: { name, phone: text(body.phone) } });
    else await prisma.inventoryCategory.create({ data: { name } });
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}

/** Barang yang memakainya tetap ada, hanya kolomnya yang dikosongkan. */
export async function DELETE(request: NextRequest) {
  const auth = await requirePermission('inventory.manage');
  if (!auth.authorized) return auth.response;
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id') ?? '';
    if (searchParams.get('type') === 'supplier') await prisma.inventorySupplier.delete({ where: { id } });
    else await prisma.inventoryCategory.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return fail(error);
  }
}
