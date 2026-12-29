import { NextRequest, NextResponse } from 'next/server'
import { requirePermission } from '@/server/middleware/api-auth'
import { prisma } from '@/server/db/client'
import { randomBytes } from 'crypto'
import { sendInvoiceReminder, loadInvoiceReminderContext, renderInvoiceReminderMessage } from '@/server/services/notifications/whatsapp-templates.service'
import { WhatsAppService } from '@/server/services/notifications/whatsapp.service'
import { buildPaidInvoiceMessage } from '@/server/services/notifications/invoice-paid-message'
import { settleWaEntity } from '@/server/services/notifications/wa-outbox.service'
import { EmailService } from '@/server/services/notifications/email.service'

type ChannelResult = { success: boolean; error?: string }

/** With channel 'both', `errors` stays empty, so the reasons come from the results. */
function failureReason(results: { whatsapp?: ChannelResult; email?: ChannelResult }): string {
  const parts = [
    results.whatsapp?.error && `WhatsApp: ${results.whatsapp.error}`,
    results.email?.error && `Email: ${results.email.error}`,
  ].filter(Boolean)
  return parts.length > 0 ? `Tagihan tidak terkirim. ${parts.join('. ')}` : 'Tagihan tidak terkirim.'
}

/**
 * POST /api/invoices/send-reminder - Send invoice reminder via WhatsApp and/or Email
 * 
 * Body parameters:
 * - invoiceId: string (required)
 * - channel: 'whatsapp' | 'email' | 'both' | 'manual' (optional, defaults to 'both')
 *   'manual' sends nothing; it returns { phone, message } for the admin's own WhatsApp.
 */
export async function POST(request: NextRequest) {
  try {
    const authCheck = await requirePermission('invoices.edit')
    if (!authCheck.authorized) return authCheck.response
    const body = await request.json()
    const { invoiceId, channel = 'both' } = body

    if (!invoiceId) {
      return NextResponse.json({
        success: false,
        error: 'Invoice ID is required'
      }, { status: 400 })
    }

    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        user: {
          include: {
            profile: true,
            area: true
          }
        }
      }
    })

    if (!invoice) {
      return NextResponse.json({
        success: false,
        error: 'Invoice not found'
      }, { status: 404 })
    }

    const company = await prisma.company.findFirst()

    if (!company) {
      return NextResponse.json({
        success: false,
        error: 'Company information not found. Please configure company settings.'
      }, { status: 500 })
    }

    // Tagihan lunas: yang dikirim bukti bayarnya, bukan pengingat.
    if (invoice.status === 'PAID' && channel !== 'email') {
      const phone = invoice.customerPhone || invoice.user?.phone
      if (!phone) {
        return NextResponse.json({ success: false, error: 'Pelanggan ini belum punya nomor WhatsApp.' }, { status: 400 })
      }
      const message = buildPaidInvoiceMessage({
        customerName: invoice.user?.name || invoice.customerName || '-',
        customerId: invoice.user?.customerId,
        invoiceNumber: invoice.invoiceNumber,
        paidAt: invoice.paidAt,
        amount: invoice.amount,
        paymentMethod: invoice.paymentMethod,
        companyName: company.name,
        companyPhone: company.phone || '',
      })
      if (channel === 'manual') {
        return NextResponse.json({ success: true, phone, message })
      }
      try {
        await WhatsAppService.sendMessage({ phone, message })
      } catch (error) {
        return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Gagal mengirim WhatsApp' }, { status: 502 })
      }
      await settleWaEntity('invoice_paid', invoice.invoiceNumber).catch((e) => console.error('[Send Receipt] Gagal menutup antrean:', e))
      return NextResponse.json({ success: true, message: 'Bukti bayar terkirim lewat WhatsApp', results: { whatsapp: { success: true } } })
    }

    // Safely convert dueDate to Date object
    let dueDate: Date;
    if (invoice.dueDate instanceof Date) {
      dueDate = invoice.dueDate;
    } else if (typeof invoice.dueDate === 'string') {
      dueDate = new Date(invoice.dueDate);
    } else {
      dueDate = new Date();
    }

    // Auto-detect if invoice is overdue based on status or due date
    const now = new Date()
    const isOverdue = invoice.status === 'OVERDUE' || dueDate < now

    let daysOverdue = 0
    if (isOverdue) {
      const diffTime = now.getTime() - dueDate.getTime()
      daysOverdue = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    }

    // Auto-generate paymentLink if missing (for invoices created without one)
    let paymentLink = invoice.paymentLink || '';
    if (!paymentLink) {
      const baseUrl = company.baseUrl || 'http://localhost:3000';
      const paymentToken = randomBytes(32).toString('hex');
      paymentLink = `${baseUrl}/pay/${paymentToken}`;
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { paymentToken, paymentLink },
      });
    }

    // Prepare common data
    const reminderData = {
      customerName: invoice.customerName || invoice.customerUsername || 'Customer',
      customerId: (invoice.user as any)?.customerId || undefined,
      customerUsername: invoice.customerUsername || invoice.user?.username,
      address: invoice.user?.address || undefined,
      invoiceNumber: invoice.invoiceNumber,
      amount: invoice.amount,
      dueDate: dueDate,
      paymentLink,
      companyName: company.name,
      companyPhone: company.phone || '',
      isOverdue,
      daysOverdue,
      profileName: invoice.user?.profile?.name,
      area: invoice.user?.area?.name
    }

    if (channel === 'manual') {
      const phone = invoice.customerPhone || invoice.user?.phone
      const message = phone && renderInvoiceReminderMessage(await loadInvoiceReminderContext(), reminderData)
      if (!message) {
        return NextResponse.json({
          success: false,
          error: phone ? 'Template pengingat tagihan belum ada. Buat di menu WhatsApp.' : 'Pelanggan belum punya nomor WhatsApp.'
        }, { status: 400 })
      }
      return NextResponse.json({ success: true, phone, message })
    }

    const results: { whatsapp?: { success: boolean; error?: string }; email?: { success: boolean; error?: string } } = {}
    let hasSuccess = false
    const errors: string[] = []

    if (channel === 'whatsapp' || channel === 'both') {
      if (invoice.customerPhone) {
        try {
          const activeProviders = await prisma.whatsapp_providers.findMany({
            where: { isActive: true },
          })

          if (activeProviders.length > 0) {
            await sendInvoiceReminder({
              phone: invoice.customerPhone,
              ...reminderData
            })
            results.whatsapp = { success: true }
            hasSuccess = true
          } else {
            results.whatsapp = { success: false, error: 'Belum ada provider WhatsApp aktif. Aktifkan di menu WhatsApp.' }
            if (channel === 'whatsapp') {
              errors.push('Belum ada provider WhatsApp aktif. Aktifkan di menu WhatsApp.')
            }
          }
        } catch (waError: any) {
          console.error('[Send Reminder] WhatsApp error:', waError)
          results.whatsapp = { success: false, error: waError.message || 'Failed to send WhatsApp' }
          if (channel === 'whatsapp') {
            errors.push(waError.message || 'Failed to send WhatsApp')
          }
        }
      } else {
        results.whatsapp = { success: false, error: 'Pelanggan belum punya nomor WhatsApp.' }
        if (channel === 'whatsapp') {
          errors.push('Pelanggan belum punya nomor WhatsApp.')
        }
      }
    }

    if (channel === 'email' || channel === 'both') {
      const customerEmail = invoice.customerEmail || invoice.user?.email

      if (customerEmail) {
        try {
          const emailResult = await EmailService.sendInvoiceReminder({
            email: customerEmail,
            ...reminderData
          })

          if (emailResult.success) {
            results.email = { success: true }
            hasSuccess = true
          } else {
            results.email = { success: false, error: emailResult.error || 'Failed to send email' }
            if (channel === 'email') {
              errors.push(emailResult.error || 'Failed to send email')
            }
          }
        } catch (emailError: any) {
          console.error('[Send Reminder] Email error:', emailError)
          results.email = { success: false, error: emailError.message || 'Failed to send email' }
          if (channel === 'email') {
            errors.push(emailError.message || 'Failed to send email')
          }
        }
      } else {
        results.email = { success: false, error: 'Pelanggan belum punya alamat email.' }
        if (channel === 'email') {
          errors.push('Pelanggan belum punya alamat email.')
        }
      }
    }

    // Determine response
    if (hasSuccess) {
      const successMessages: string[] = []
      if (results.whatsapp?.success) successMessages.push('WhatsApp')
      if (results.email?.success) successMessages.push('Email')

      return NextResponse.json({
        success: true,
        message: `Reminder sent successfully via ${successMessages.join(' and ')}`,
        results
      })
    } else {
      return NextResponse.json({
        success: false,
        error: errors.length > 0 ? errors.join('. ') : failureReason(results),
        results
      }, { status: 500 })
    }

  } catch (error: any) {
    console.error('Send reminder error:', error)

    let errorMessage = 'Failed to send reminder';

    if (error.message?.includes('No active WhatsApp providers')) {
      errorMessage = 'No active WhatsApp provider configured. Please configure WhatsApp settings.';
    } else if (error.message?.includes('All WhatsApp providers failed')) {
      errorMessage = 'WhatsApp service unavailable. Please check provider settings.';
    } else if (error.message?.includes('session not ready')) {
      errorMessage = 'WhatsApp session not connected. Please scan QR code to connect.';
    } else if (error.message) {
      errorMessage = error.message;
    }

    return NextResponse.json({
      success: false,
      error: errorMessage
    }, { status: 500 })
  }
}
