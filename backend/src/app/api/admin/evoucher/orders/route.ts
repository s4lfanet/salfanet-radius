import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { getWaDeliveries } from '@/server/services/notifications/wa-outbox.service';

export async function GET() {
  try {
    const authCheck = await requirePermission('invoices.view');
    if (!authCheck.authorized) return authCheck.response;
    const _session = authCheck.session;

    const orders = await prisma.voucherOrder.findMany({
      include: {
        profile: {
          select: {
            name: true,
            speed: true,
            validityValue: true,
            validityUnit: true,
          },
        },
        vouchers: {
          select: {
            id: true,
            code: true,
            status: true,
          },
        },
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    const deliveries = await getWaDeliveries('voucher_order', orders.filter((o) => o.status === 'PAID').map((o) => o.id));

    return NextResponse.json({
      success: true,
      orders: orders.map((o) => ({ ...o, whatsapp: deliveries.get(o.id) ?? null })),
    });
  } catch (error: any) {
    console.error('Get orders error:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}
