import { NextRequest, NextResponse } from 'next/server';
import { companyDate, endOfCompanyDay } from '@/server/services/billing/invoice-schedule';
import { prisma } from '@/server/db/client';
import { requireAnyPermission } from '@/server/middleware/api-auth';
import { quoteSignup, estimateFirstPostpaidBill, formatYMD, MIN_FIRST_PERIOD_DAYS } from '@/server/services/billing/first-period-quote';

/**
 * What a new customer's first invoice would be, without creating anything. The forms that sign a
 * customer up call this so they show the same figure the server will bill, not a second copy of
 * the formula.
 */
export async function POST(request: NextRequest) {
  const authCheck = await requireAnyPermission(['customers.create', 'registrations.approve']);
  if (!authCheck.authorized) return authCheck.response;

  try {
    const body = await request.json();
    const subscriptionType = body.subscriptionType === 'PREPAID' ? 'PREPAID' : 'POSTPAID';

    const profile = typeof body.profileId === 'string'
      ? await prisma.pppoeProfile.findUnique({ where: { id: body.profileId } })
      : null;
    if (!profile) {
      return NextResponse.json({ error: 'Paket tidak ditemukan' }, { status: 404 });
    }

    // A date, or nothing for today.
    const dateText = typeof body.activationDate === 'string' ? body.activationDate.slice(0, 10) : '';
    const parsed = /^\d{4}-\d{2}-\d{2}$/.test(dateText) ? new Date(`${dateText}T12:00:00+07:00`) : null;
    const activation = parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date();

    const quote = quoteSignup({
      subscriptionType,
      prorate: body.prorate === true,
      activation,
      billingDay: Number(body.billingDay) || 1,
      price: profile.price,
      discount: Number(body.discount) || 0,
      validity: profile,
      ppnRate: profile.ppnActive ? Number(profile.ppnRate) : null,
      installationFee: Number(body.installationFee) || 0,
      deferService: true,
    });

    const firstBill = subscriptionType === 'POSTPAID' && quote.prorated
      ? estimateFirstPostpaidBill({ from: endOfCompanyDay(quote.activationDate), billingDay: Number(body.billingDay) || 1, monthlyPrice: quote.monthlyPrice })
      : null;
    const tax = (amount: number) => (quote.taxRate ? Math.round((amount * quote.taxRate) / 100) : 0);

    return NextResponse.json({
      firstBill: firstBill && { amount: firstBill.amount + tax(firstBill.amount), dueDate: formatYMD(companyDate(firstBill.dueDate)) },
      prorated: quote.prorated,
      unavailableReason: quote.unavailableReason,
      activationDate: formatYMD(quote.activationDate),
      periodEndDate: formatYMD(quote.periodEndDate),
      expiredAt: quote.expiredAt.toISOString(),
      days: quote.days,
      cycleDays: quote.cycleDays,
      bundledNextCycle: quote.bundledNextCycle,
      minDays: MIN_FIRST_PERIOD_DAYS,
      monthlyPrice: quote.monthlyPrice,
      proratedAmount: quote.proratedAmount,
      serviceAmount: quote.serviceAmount,
      installationFee: quote.installationFee,
      baseAmount: quote.baseAmount,
      taxRate: quote.taxRate,
      taxAmount: quote.taxAmount,
      totalAmount: quote.totalAmount,
      serviceDeferred: quote.serviceDeferred,
    });
  } catch (error) {
    console.error('First invoice preview error:', error);
    return NextResponse.json({ error: 'Gagal menghitung tagihan pertama' }, { status: 500 });
  }
}
