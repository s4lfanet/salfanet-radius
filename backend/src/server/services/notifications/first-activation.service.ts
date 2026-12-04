import { prisma } from '@/server/db/client';
import { isInitialInvoice } from '@/server/services/billing/first-period';

/**
 * A new customer hears from us only once the service is on: the first bill is for the admin and is
 * not sent to the customer. This sends the account info (username, password, package) to the customer
 * by WhatsApp and email.
 */
export async function sendAccountInfoToCustomer(userId: string): Promise<void> {
  try {
    const user = await prisma.pppoeUser.findUnique({
      where: { id: userId },
      select: {
        customerId: true, username: true, password: true, name: true, phone: true, email: true,
        address: true, expiredAt: true,
        profile: { select: { name: true } },
        area: { select: { name: true } },
      },
    });
    if (!user) return;
    const company = await prisma.company.findFirst({ select: { name: true, phone: true } });

    if (user.phone && user.phone !== '-') {
      const { sendAdminCreateUser } = await import('@/server/services/notifications/whatsapp-templates.service');
      await sendAdminCreateUser({
        customerName: user.name,
        customerPhone: user.phone,
        customerId: user.customerId || undefined,
        username: user.username,
        password: user.password,
        profileName: user.profile?.name || '-',
        area: user.area?.name,
        address: user.address || undefined,
        expiredAt: user.expiredAt ?? undefined,
      });
    }
    if (user.email) {
      const { EmailService } = await import('@/server/services/notifications/email.service');
      await EmailService.sendAdminCreateUser({
        email: user.email,
        customerName: user.name,
        username: user.username,
        password: user.password,
        profileName: user.profile?.name || '-',
        area: user.area?.name,
        address: user.address || undefined,
        companyName: company?.name || '',
        companyPhone: company?.phone || '',
      });
    }
  } catch (error) {
    console.error('[FirstActivation] Failed to send account info:', error instanceof Error ? error.message : error);
  }
}

/**
 * Call after an invoice is paid. When it is the customer's first bill (raised with the account) and
 * nothing else has been paid, the service is now on, so the customer gets their account info.
 * Best effort: never throws.
 */
export async function notifyFirstActivation(invoiceId: string): Promise<void> {
  try {
    const invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      select: { id: true, status: true, invoiceType: true, createdAt: true, userId: true, user: { select: { createdAt: true } } },
    });
    if (!invoice || invoice.status !== 'PAID' || !invoice.userId) return;
    if (!isInitialInvoice(invoice, invoice.user)) return;
    const otherPaid = await prisma.invoice.count({
      where: { userId: invoice.userId, status: 'PAID', id: { not: invoice.id } },
    });
    if (otherPaid > 0) return;
    await sendAccountInfoToCustomer(invoice.userId);
  } catch (error) {
    console.error('[FirstActivation] Check failed:', error instanceof Error ? error.message : error);
  }
}
