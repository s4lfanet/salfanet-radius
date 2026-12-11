import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { buildInvoicePrintData, findInvoiceForPrint } from '@/server/services/invoice-print-data';
import { requirePermission } from '@/server/middleware/api-auth';
import { verifyCollector } from '@/server/auth/collector-auth';
import { getCollectorScope, inScope } from '@/server/auth/collector-scope';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  // Accept admin (NextAuth), customer (Bearer token), or collector (cookie) auth
  const authCheck = await requirePermission('invoices.view');
  let customerId: string | null = null;
  let collectorId: string | null = null;

  if (!authCheck.authorized) {
    // Try collector cookie auth
    const collector = await verifyCollector(req);
    if (collector) {
      collectorId = collector.id;
    } else {
      // Try customer Bearer token as fallback
      const bearerToken = req.headers.get('authorization')?.replace('Bearer ', '');
      if (bearerToken) {
        const { prisma: db } = await import('@/server/db/client');
        const customerSession = await db.customerSession.findFirst({
          where: { token: bearerToken, verified: true, expiresAt: { gte: new Date() } },
          select: { userId: true },
        });
        if (!customerSession) {
          return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
        }
        customerId = customerSession.userId;
      } else {
        return authCheck.response;
      }
    }
  }

  try {
    const { id } = await params;
    
    const invoice = await findInvoiceForPrint({ id });

    if (!invoice) {
      return NextResponse.json({ success: false, error: 'Invoice not found' }, { status: 404 });
    }

    // If authenticated as a customer, verify the invoice belongs to them
    if (customerId && invoice.userId !== customerId) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    // If authenticated as a collector, the customer must be in their area / routers
    if (collectorId && !inScope(await getCollectorScope(collectorId), invoice.user)) {
      return NextResponse.json({ success: false, error: 'Pelanggan ini bukan di area atau router Anda' }, { status: 403 });
    }

    const invoiceData = await buildInvoicePrintData(invoice, req.nextUrl.origin);

    return NextResponse.json({ success: true, data: invoiceData });

  } catch (error) {
    console.error('Invoice PDF error:', error);
    return NextResponse.json({ error: 'Failed to get invoice data' }, { status: 500 });
  }
}
