import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { buildInvoicePrintData, findInvoiceForPrint } from '@/server/services/invoice-print-data';

// GET - Get invoice by payment token
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;

    if (!token) {
      return NextResponse.json(
        { error: 'Payment token is required' },
        { status: 400 }
      );
    }

    const invoice = await prisma.invoice.findUnique({
      where: {
        paymentToken: token,
      },
      include: {
        user: {
          select: {
            name: true,
            phone: true,
            email: true,
            username: true,
            address: true,
            customerId: true,
            subscriptionType: true,
            status: true,
            profile: {
              select: {
                name: true,
                price: true,
                downloadSpeed: true,
                uploadSpeed: true,
              },
            },
            area: {
              select: {
                name: true,
              },
            },
            router: {
              select: {
                shortname: true,
              },
            },
          },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json(
        { error: 'Invoice not found or invalid payment link' },
        { status: 404 }
      );
    }

    const paymentGateways = await prisma.paymentGateway.findMany({
      where: {
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        provider: true,
        isActive: true,
      },
    });

    const company = await prisma.company.findFirst({
      select: {
        name: true,
        address: true,
        phone: true,
        email: true,
        qrisEnabled: true,
        qrisMerchantName: true,
      },
    });

    // Tagihan lunas: sertakan data bukti pembayaran lengkap (logo, rincian, total) untuk dilihat dan dicetak.
    let receipt = null;
    if (invoice.status === 'PAID') {
      try {
        const full = await findInvoiceForPrint({ paymentToken: token });
        if (full) receipt = await buildInvoicePrintData(full, request.nextUrl.origin);
      } catch (e) {
        console.error('Build receipt by token error:', e);
      }
    }

    return NextResponse.json({
      receipt,
      invoice: {
        ...invoice,
        // Use snapshot if user is deleted
        customerName: invoice.user?.name || invoice.customerName,
        customerPhone: invoice.user?.phone || invoice.customerPhone,
      },
      paymentGateways,
      company,
    });
  } catch (error) {
    console.error('Get invoice by token error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch invoice' },
      { status: 500 }
    );
  }
}
