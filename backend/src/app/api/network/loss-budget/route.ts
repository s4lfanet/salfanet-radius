import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { buildLossBudget } from '@/server/services/network/loss-budget.service';

/**
 * GET /api/network/loss-budget?customerId=… — expected vs measured RX along the customer's path.
 * GET /api/network/loss-budget?search=… — customers on an ODP port matching a name or username.
 */
export async function GET(request: NextRequest) {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const customerId = request.nextUrl.searchParams.get('customerId');
    if (customerId) {
      const data = await buildLossBudget(customerId);
      if (!data) return NextResponse.json({ success: false, error: 'Pelanggan belum ditempatkan di port ODP' }, { status: 404 });
      return NextResponse.json({ success: true, data });
    }
    const q = (request.nextUrl.searchParams.get('search') || '').trim();
    if (q.length < 2) return NextResponse.json({ success: true, data: [] });
    const rows = await prisma.odpCustomerAssignment.findMany({
      where: { customer: { OR: [{ name: { contains: q } }, { username: { contains: q } }] } },
      select: { portNumber: true, odp: { select: { name: true } }, customer: { select: { id: true, name: true, username: true } } },
      take: 10,
    });
    return NextResponse.json({ success: true, data: rows.map((r) => ({ ...r.customer, odpName: r.odp.name, portNumber: r.portNumber })) });
  } catch (error) {
    console.error('Loss budget error:', error);
    return NextResponse.json({ success: false, error: 'Gagal menghitung anggaran redaman' }, { status: 500 });
  }
}
