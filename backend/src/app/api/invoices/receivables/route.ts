import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { getCurrentTimezone } from '@/lib/timezone';
import { summarizeReceivables } from '@/server/services/billing/receivables';

/** wa_history keeps the number as the gateway got it, so 08… and 628… are the same customer. */
const waKey = (phone: string) => {
  const d = phone.replace(/\D/g, '');
  return d.startsWith('0') ? '62' + d.slice(1) : d;
};

export async function GET() {
  const auth = await requirePermission('invoices.view');
  if (!auth.authorized) return auth.response;

  try {
    const invoices = await prisma.invoice.findMany({
      where: { status: { in: ['PENDING', 'OVERDUE'] } },
      select: {
        id: true,
        invoiceNumber: true,
        amount: true,
        dueDate: true,
        userId: true,
        customerName: true,
        customerUsername: true,
        customerPhone: true,
        user: {
          select: {
            name: true,
            username: true,
            phone: true,
            status: true,
            area: { select: { name: true } },
            router: { select: { name: true } },
          },
        },
      },
    });

    const { debtors, totals } = summarizeReceivables(invoices, new Date(), getCurrentTimezone());

    const variants = new Set<string>();
    for (const d of debtors) {
      if (!d.phone) continue;
      const key = waKey(d.phone);
      variants.add(d.phone).add(key).add(`+${key}`);
      if (key.startsWith('62')) variants.add('0' + key.slice(2));
    }
    const sent = variants.size
      ? await prisma.whatsapp_history.groupBy({
          by: ['phone'],
          where: { phone: { in: [...variants] }, status: 'sent' },
          _max: { sentAt: true },
        })
      : [];
    const lastWa = new Map<string, Date>();
    for (const row of sent) {
      const key = waKey(row.phone);
      const at = row._max.sentAt;
      if (at && (!lastWa.has(key) || at > lastWa.get(key)!)) lastWa.set(key, at);
    }

    return NextResponse.json({
      success: true,
      totals,
      debtors: debtors.map((d) => ({ ...d, lastWaAt: d.phone ? lastWa.get(waKey(d.phone))?.toISOString() ?? null : null })),
    });
  } catch (error) {
    console.error('[Receivables]', error);
    return NextResponse.json({ success: false, error: 'Data tunggakan tidak bisa dimuat.' }, { status: 500 });
  }
}
