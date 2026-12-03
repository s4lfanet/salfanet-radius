import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';

/** DRAFT -> APPROVED. The status guard sits in the update itself, so two clicks cannot both apply it. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.approve');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const period = await prisma.payrollPeriod.findUnique({ where: { id }, include: { _count: { select: { payslips: true } } } });
    if (!period) return NextResponse.json({ error: 'Periode tidak ditemukan' }, { status: 404 });
    if (period._count.payslips === 0) return NextResponse.json({ error: 'Periode belum berisi slip. Hitung gaji dulu' }, { status: 409 });
    const user = authCheck.session.user as { username?: string } | undefined;
    const now = new Date();
    const res = await prisma.payrollPeriod.updateMany({
      where: { id, status: 'DRAFT' },
      data: 'APPROVED' === 'APPROVED'
        ? { status: 'APPROVED', approvedBy: user?.username || authCheck.userId, approvedAt: now }
        : { status: 'PAID', paidAt: now },
    });
    if (res.count === 0) return NextResponse.json({ error: 'Status periode sudah berubah. Muat ulang halaman' }, { status: 409 });
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: `Periode gaji ${period.month} menjadi APPROVED`, metadata: { periodId: id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Payroll approve error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
