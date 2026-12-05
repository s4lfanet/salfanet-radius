import 'server-only';
import { prisma } from '@/server/db/client';
import { WhatsAppService } from '@/server/services/notifications/whatsapp.service';
import { EmailService } from '@/server/services/notifications/email.service';
import { sendPushToUser } from '@/server/services/notifications/push-templates.service';
import { buildIsolationVars, pickIsolationTemplate, renderIsolationTemplate } from '@/server/services/notifications/isolation-template.service';

type ChannelResult = 'sent' | 'failed' | 'skipped';

/**
 * Tells a customer their connection was isolated: WhatsApp and email from
 * the isolation templates (Settings > Isolir > Template), each behind its
 * own toggle in the isolation settings, plus a push to the customer app.
 * Used by the auto-isolir cron and by every manual isolation path, so a
 * customer isolated by staff is told the same way. Never throws.
 */
export async function sendIsolationNotice(userId: string): Promise<{ whatsapp: ChannelResult; email: ChannelResult }> {
  const result = { whatsapp: 'skipped' as ChannelResult, email: 'skipped' as ChannelResult };
  try {
    const [user, company] = await Promise.all([
      prisma.pppoeUser.findUnique({
        where: { id: userId },
        select: {
          id: true, username: true, name: true, phone: true, email: true, address: true,
          customerId: true, expiredAt: true,
          profile: { select: { name: true } },
          area: { select: { name: true } },
        },
      }),
      prisma.company.findFirst({
        select: {
          name: true, phone: true, email: true, baseUrl: true,
          isolationRateLimit: true, isolationNotifyWhatsapp: true, isolationNotifyEmail: true,
          isolationWhatsappTemplateId: true, isolationEmailTemplateId: true,
        },
      }),
    ]);
    if (!user) return result;

    await sendPushToUser(user.id, 'isolation-notice', {
      customerName: user.name || user.username,
      username: user.username,
      companyName: company?.name || '',
      companyPhone: company?.phone || '',
    }).catch((e) => console.error(`[ISOLATION_NOTICE] Push failed for ${user.username}:`, e?.message || e));

    const unpaid = await prisma.invoice.findMany({
      where: { userId: user.id, status: { in: ['PENDING', 'OVERDUE'] } },
      orderBy: { dueDate: 'desc' },
      select: { paymentLink: true, amount: true },
    });
    const latestInvoice = unpaid[0];
    const baseUrl = (company?.baseUrl || '').replace(/\/+$/, '');
    const paymentLink = latestInvoice?.paymentLink || `${baseUrl}/customer`;
    const vars = buildIsolationVars({
      user: { ...user, profileName: user.profile?.name, areaName: user.area?.name },
      company: company ?? null,
      paymentLink,
      totalUnpaid: unpaid.reduce((sum, i) => sum + Number(i.amount || 0), 0),
    });
    const render = (tpl: string, escape: boolean) => renderIsolationTemplate(tpl, vars, escape);

    if (company?.isolationNotifyWhatsapp && user.phone) {
      const tpl = await pickIsolationTemplate('whatsapp', company.isolationWhatsappTemplateId);
      if (tpl) {
        try {
          await WhatsAppService.sendMessage({ phone: user.phone, message: render(tpl.message, false) });
          result.whatsapp = 'sent';
        } catch (e: any) {
          result.whatsapp = 'failed';
          console.error(`[ISOLATION_NOTICE] WhatsApp failed for ${user.username}:`, e?.message || e);
        }
      } else {
        console.warn('[ISOLATION_NOTICE] No active WhatsApp isolation template; notice not sent');
      }
    }

    if (company?.isolationNotifyEmail && user.email) {
      const tpl = await pickIsolationTemplate('email', company.isolationEmailTemplateId);
      const settings = await EmailService.getSettings();
      if (tpl && settings?.enabled) {
        const sent = await EmailService.send({
          to: user.email,
          toName: user.name || user.username,
          subject: render(tpl.subject || 'Layanan internet Anda diisolir', false),
          html: render(tpl.message, true),
        });
        result.email = sent.success ? 'sent' : 'failed';
      } else {
        console.warn(`[ISOLATION_NOTICE] Email not sent: ${!tpl ? 'no active email isolation template' : 'email settings disabled'}`);
      }
    }
  } catch (e: any) {
    console.error(`[ISOLATION_NOTICE] Failed for user ${userId}:`, e?.message || e);
  }
  return result;
}
