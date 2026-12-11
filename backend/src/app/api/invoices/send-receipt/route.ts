import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/server/middleware/api-auth'
import { prisma } from '@/server/db/client'
import { WhatsAppService } from '@/server/services/notifications/whatsapp.service'
import { buildPaidInvoiceMessage } from '@/server/services/notifications/invoice-paid-message'

/**
 * POST /api/invoices/send-receipt - Kirim bukti pembayaran lunas ke pelanggan via WhatsApp.
 * Isi pesan sama dengan bukti lunas yang dikirim kolektor.
 *
 * Body: { invoiceId: string }
 */
export async function POST(request: NextRequest) {
  try {
    const authCheck = await requirePermission('invoices.edit')
    if (!authCheck.authorized) return authCheck.response

    const { invoiceId } = await request.json()
    if (!invoiceId) {
      return NextResponse.json({ success: false, error: 'Invoice ID is required' }, { status: 400 })
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { user: { select: { name: true, phone: true, customerId: true } } },
    })
    if (!invoice) {
      return NextResponse.json({ success: false, error: 'Invoice tidak ditemukan' }, { status: 404 })
    }
    if (invoice.status !== 'PAID') {
      return NextResponse.json({ success: false, error: 'Invoice belum lunas' }, { status: 400 })
    }

    const phone = invoice.user?.phone || invoice.customerPhone
    if (!phone) {
      return NextResponse.json({ success: false, error: 'Nomor telepon pelanggan tidak ditemukan' }, { status: 400 })
    }

    const activeProviders = await prisma.whatsapp_providers.findMany({ where: { isActive: true } })
    if (activeProviders.length === 0) {
      return NextResponse.json({ success: false, error: 'Layanan WhatsApp belum dikonfigurasi. Atur di menu WhatsApp.' }, { status: 400 })
    }

    const company = await prisma.company.findFirst()
    const message = buildPaidInvoiceMessage({
      customerName: invoice.user?.name || invoice.customerName || '-',
      customerId: invoice.user?.customerId,
      invoiceNumber: invoice.invoiceNumber,
      paidAt: invoice.paidAt,
      amount: invoice.amount,
      paymentMethod: invoice.paymentMethod,
      companyName: company?.name || 'SALFANET RADIUS',
      companyPhone: company?.phone,
    })

    await WhatsAppService.sendMessage({ phone, message })

    return NextResponse.json({ success: true, message: `Bukti pembayaran lunas terkirim ke ${phone} via WhatsApp` })
  } catch (error: any) {
    console.error('Send receipt error:', error)
    return NextResponse.json({ success: false, error: error.message || 'Gagal mengirim bukti pembayaran' }, { status: 500 })
  }
}
