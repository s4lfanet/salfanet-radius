import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';
import { isMonth } from '@/server/services/payroll.service';

export async function GET() {
  const authCheck = await requirePermission('payroll.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const periods = await prisma.payrollPeriod.findMany({
      orderBy: { month: 'desc' },
      include: { _count: { select: { payslips: true } } },
    });
    const sums = await prisma.payslip.groupBy({ by: ['periodId'], _sum: { netAmount: true } });
    return NextResponse.json({
      periods: periods.map((p) => ({
        id: p.id, month: p.month, status: p.status, note: p.note, approvedBy: p.approvedBy, approvedAt: p.approvedAt, paidAt: p.paidAt,
        payslipCount: p._count.payslips,
        totalNet: sums.find((s) => s.periodId === p.id)?._sum.netAmount ?? 0,
      })),
    });
  } catch (error) {
    console.error('List payroll periods error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const body = await req.json();
    if (!isMonth(body.month)) return NextResponse.json({ error: 'Bulan harus berformat YYYY-MM' }, { status: 400 });
    try {
      const user = authCheck.session.user as { username?: string } | undefined;
      const period = await prisma.payrollPeriod.create({ data: { month: body.month, createdBy: user?.username || authCheck.userId } });
      await auditKepegawaian({ authCheck, req, action: 'CREATE', description: `Buat periode gaji ${body.month}`, metadata: { periodId: period.id } });
      return NextResponse.json({ success: true, id: period.id });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') return NextResponse.json({ error: 'Periode bulan itu sudah ada' }, { status: 409 });
      throw err;
    }
  } catch (error) {
    console.error('Create payroll period error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
