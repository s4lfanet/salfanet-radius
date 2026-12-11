import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { verifyCollector } from '@/server/auth/collector-auth';
import { getCollectorScope, inScope } from '@/server/auth/collector-scope';
import { WhatsAppService } from '@/server/services/notifications/whatsapp.service';
import { randomBytes } from 'crypto';
import { sendInvoiceReminder } from '@/server/services/notifications/whatsapp-templates.service';
import { buildPaidInvoiceMessage } from '@/server/services/notifications/invoice-paid-message';

/**
 * POST /api/collector/send-invoice
 * Kirim status tagihan ke pelanggan via WhatsApp: bukti lunas bila PAID, pengingat tagihan bila belum.
 *
 * Body: { invoiceId: string }
 */
export async function POST(req: NextRequest) {
  const collector = await verifyCollector(req);
  if (!collector) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { invoiceId } = await req.json();
    if (!invoiceId) {
      return NextResponse.json({ error: 'Invoice ID is required' }, { status: 400 });
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            username: true,
            customerId: true,
            areaId: true,
            routerId: true,
            address: true,
            area: { select: { name: true } },
            profile: { select: { name: true } },
          },
        },
      },
    });

    if (!invoice) {
      return NextResponse.json({ error: 'Invoice tidak ditemukan' }, { status: 404 });
    }

    if (!inScope(await getCollectorScope(collector.id), invoice.user)) {
      return NextResponse.json({ error: 'Pelanggan ini bukan di area atau router Anda' }, { status: 403 });
    }

    const customerPhone = invoice.user?.phone || invoice.customerPhone;
    if (!customerPhone) {
      return NextResponse.json({ error: 'Nomor telepon pelanggan tidak ditemukan' }, { status: 400 });
    }

    const company = await prisma.company.findFirst();
    const companyName = company?.name || 'SALFANET RADIUS';
    const companyPhone = company?.phone || '';

    const activeProviders = await prisma.whatsapp_providers.findMany({
      where: { isActive: true },
    });

    if (activeProviders.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'Layanan WhatsApp belum dikonfigurasi. Hubungi admin.',
      }, { status: 400 });
    }

    if (invoice.status !== 'PAID') {
      // Belum lunas: kirim pengingat dengan template yang sama seperti web admin.
      let paymentLink = invoice.paymentLink || '';
      if (!paymentLink) {
        const paymentToken = randomBytes(32).toString('hex');
        paymentLink = `${company?.baseUrl || 'http://localhost:3000'}/pay/${paymentToken}`;
        await prisma.invoice.update({ where: { id: invoice.id }, data: { paymentToken, paymentLink } });
      }
      const dueDate = new Date(invoice.dueDate);
      const isOverdue = invoice.status === 'OVERDUE' || dueDate < new Date();
      const sent = await sendInvoiceReminder({
        phone: customerPhone,
        customerName: invoice.user?.name || invoice.customerName || 'Customer',
        customerId: invoice.user?.customerId || undefined,
        customerUsername: invoice.user?.username || invoice.customerUsername || undefined,
        address: invoice.user?.address || undefined,
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.amount,
        dueDate,
        paymentLink,
        companyName,
        companyPhone,
        isOverdue,
        daysOverdue: isOverdue ? Math.ceil((Date.now() - dueDate.getTime()) / 86400000) : 0,
        profileName: invoice.user?.profile?.name,
        area: invoice.user?.area?.name,
      });
      if (!sent) {
        return NextResponse.json({ success: false, error: 'Template pengingat tagihan belum aktif. Hubungi admin.' }, { status: 400 });
      }
      return NextResponse.json({
        success: true,
        message: `Pengingat tagihan terkirim ke ${customerPhone} via WhatsApp`,
      });
    }

    const message = buildPaidInvoiceMessage({
      customerName: invoice.user?.name || invoice.customerName || '-',
      customerId: invoice.user?.customerId,
      invoiceNumber: invoice.invoiceNumber,
      paidAt: invoice.paidAt,
      amount: invoice.amount,
      paymentMethod: invoice.paymentMethod,
      receivedBy: collector.name,
      companyName,
      companyPhone,
    });

    await WhatsAppService.sendMessage({
      phone: customerPhone,
      message,
    });

    return NextResponse.json({
      success: true,
      message: `Bukti pembayaran lunas terkirim ke ${customerPhone} via WhatsApp`,
    });
  } catch (error: any) {
    console.error('Collector send-invoice error:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Gagal mengirim invoice',
    }, { status: 500 });
  }
}
