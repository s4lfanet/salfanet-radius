import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { inventoryFailure, recordMovement, text, toCount, type MovementType } from '@/server/services/inventory.service';

const fail = (error: unknown) => {
  const f = inventoryFailure(error);
  return NextResponse.json({ error: f.message }, { status: f.status });
};

export async function GET() {
  const auth = await requirePermission('inventory.view');
  if (!auth.authorized) return auth.response;
  try {
    const movements = await prisma.inventoryMovement.findMany({
      include: { item: { select: { name: true, sku: true, unit: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return NextResponse.json({ movements });
  } catch (error) {
    return fail(error);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('inventory.manage');
  if (!auth.authorized) return auth.response;
  try {
    const body = await request.json();
    const movement = await recordMovement({
      itemId: String(body.itemId ?? ''),
      type: body.type as MovementType,
      quantity: toCount(body.quantity, 'Jumlah'),
      referenceNo: text(body.referenceNo),
      notes: text(body.notes),
      userId: auth.userId,
      userName: auth.session.user?.name,
    });
    return NextResponse.json({ movement }, { status: 201 });
  } catch (error) {
    return fail(error);
  }
}
