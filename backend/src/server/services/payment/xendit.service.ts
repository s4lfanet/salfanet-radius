import 'server-only'
import { prisma } from '@/server/db/client'
import { createLogger } from '@/lib/logger';
import { createXenditSession } from '@/lib/xendit-session'

const log = createLogger('service.payment.xendit.service');

/**
 * Membuat tautan bayar Xendit lewat Payment Session (mode PAYMENT_LINK).
 * Nama fungsi dan bentuk hasil (`id`, `invoiceUrl`) dipertahankan dari versi Invoice API
 * yang sudah legacy, sehingga pemanggil tidak perlu berubah.
 * `payerEmail` dan `customerPhone` tidak dikirim: Xendit memvalidasi formatnya dan tidak
 * mengirim notifikasi dari session ini.
 */
export async function createXenditInvoice(params: {
  externalId: string
  amount: number
  payerEmail?: string
  description: string
  customerName: string
  customerPhone: string
  invoiceToken: string
  baseUrl?: string
}) {
  // Get company base URL — prefer explicitly passed baseUrl, then DB (with localhost check)
  let baseUrl = params.baseUrl
  if (!baseUrl) {
    const company = await prisma.company.findFirst()
    baseUrl = (company?.baseUrl && !company.baseUrl.includes('localhost'))
      ? company.baseUrl
      : process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'
  }

  const config = await prisma.paymentGateway.findUnique({
    where: { provider: 'xendit' }
  })

  if (!config || !config.isActive) {
    throw new Error('Xendit is not configured or inactive')
  }

  if (!config.xenditApiKey) {
    throw new Error('Xendit API key is not configured')
  }

  try {
    // Webhook Payment Session memakai satu URL tingkat akun yang diatur di Dashboard Xendit
    // (Settings → Webhooks) dan menuju /api/payment/webhook, diverifikasi lewat x-callback-token.
    return await createXenditSession(config.xenditApiKey, {
      referenceId: params.externalId,
      amount: params.amount,
      description: params.description,
      customerName: params.customerName,
      successUrl: `${baseUrl}/payment/success?token=${params.invoiceToken}`,
      cancelUrl: `${baseUrl}/payment/failed?token=${params.invoiceToken}`,
    })
  } catch (error) {
    log.error('[Xendit] Error creating payment session', error)
    throw error
  }
}
