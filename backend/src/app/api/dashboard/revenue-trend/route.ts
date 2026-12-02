import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { nowWIB, WIB_TIMEZONE } from '@/lib/timezone';
import { formatInTimeZone } from 'date-fns-tz';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAY_MS = 86_400_000;

/**
 * GET /api/dashboard/revenue-trend?days=7|30|90
 *
 * Read-only. Daily income and expense from the Keuangan ledger (transaction
 * table, same source as the dashboard's monthly income/expense chart), bucketed
 * by calendar day in the company timezone, plus the totals of the period before
 * it so the dashboard can show a real change instead of a made-up one.
 */
export async function GET(request: NextRequest) {
  const authCheck = await requirePermission('dashboard.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const raw = Number(new URL(request.url).searchParams.get('days') || 30);
    const days = [7, 30, 90].includes(raw) ? raw : 30;

    const now = nowWIB();
    const dayKey = (d: Date) => formatInTimeZone(d, WIB_TIMEZONE, 'yyyy-MM-dd');
    // Day buckets, oldest first, ending today.
    const keys: string[] = [];
    for (let i = days - 1; i >= 0; i--) keys.push(dayKey(new Date(now.getTime() - i * DAY_MS)));

    // Fetch a little wider than needed and bucket by company-timezone day.
    const from = new Date(now.getTime() - (2 * days + 1) * DAY_MS);
    const rows = await prisma.transaction.findMany({
      where: { date: { gte: from, lte: now } },
      select: { type: true, amount: true, date: true },
    });

    const income = new Map<string, number>();
    const expense = new Map<string, number>();
    for (const r of rows) {
      const k = dayKey(r.date);
      const m = r.type === 'INCOME' ? income : expense;
      m.set(k, (m.get(k) || 0) + Number(r.amount || 0));
    }

    const series = keys.map((k) => {
      const [, mm, dd] = k.split('-').map(Number);
      return { date: k, label: `${dd} ${MONTHS[mm - 1]}`, income: income.get(k) || 0, expense: expense.get(k) || 0 };
    });

    const prevKeys = new Set<string>();
    for (let i = 2 * days - 1; i >= days; i--) prevKeys.add(dayKey(new Date(now.getTime() - i * DAY_MS)));
    let prevIncome = 0;
    for (const [k, v] of income) if (prevKeys.has(k)) prevIncome += v;

    const totalIncome = series.reduce((s, d) => s + d.income, 0);
    const totalExpense = series.reduce((s, d) => s + d.expense, 0);

    return NextResponse.json({
      success: true,
      days,
      series,
      totals: { income: totalIncome, expense: totalExpense, previousIncome: prevIncome },
    });
  } catch (error) {
    console.error('[revenue-trend] error:', error);
    return NextResponse.json({ success: false, error: 'Gagal memuat tren pendapatan' }, { status: 500 });
  }
}
