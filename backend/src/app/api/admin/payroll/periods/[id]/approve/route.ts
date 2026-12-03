import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';

class Stale extends Error {}

/**
 * DRAFT -> APPROVED. In one transaction: the period is locked (the status guard sits in the update, so two clicks
 * cannot both apply it) and every KASBON line is booked as a repayment. If a kasbon changed since the slip was
 * calculated (already repaid elsewhere, or no longer open), nothing is applied and the admin recalculates.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.approve');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const period = await prisma.payrollPeriod.findUnique({
      where: { id },
      include: { payslips: { include: { lines: { where: { code: 'KASBON' } } } } },
    });
    if (!period) return NextResponse.json({ error: 'Periode tidak ditemukan' }, { status: 404 });
    if (period.payslips.length === 0) return NextResponse.json({ error: 'Periode belum berisi slip. Hitung gaji dulu' }, { status: 409 });

    const user = authCheck.session.user as { username?: string } | undefined;
    const by = user?.username || authCheck.userId;
    const now = new Date();
    try {
      await prisma.$transaction(async (tx) => {
        const res = await tx.payrollPeriod.updateMany({ where: { id, status: 'DRAFT' }, data: { status: 'APPROVED', approvedBy: by, approvedAt: now } });
        if (res.count === 0) throw new Error('STATUS');
        for (const slip of period.payslips) {
          for (const line of slip.lines) {
            const adv = line.refId ? await tx.cashAdvance.findUnique({ where: { id: line.refId } }) : null;
            if (!adv || adv.status !== 'DISBURSED' || adv.amount - adv.repaidAmount < line.amount) throw new Stale(slip.employeeName);
            const newRepaid = adv.repaidAmount + line.amount;
            const upd = await tx.cashAdvance.updateMany({
              where: { id: adv.id, status: 'DISBURSED', repaidAmount: adv.repaidAmount },
              data: { repaidAmount: newRepaid, ...(newRepaid >= adv.amount ? { status: 'SETTLED', settledAt: now } : {}) },
            });
            if (upd.count === 0) throw new Stale(slip.employeeName);
            await tx.cashAdvanceRepayment.create({ data: { advanceId: adv.id, payslipId: slip.id, amount: line.amount, source: 'PAYROLL', createdBy: by } });
          }
        }
      }, { timeout: 60000 });
    } catch (err) {
      if (err instanceof Stale) return NextResponse.json({ error: `Kasbon ${err.message} berubah sejak gaji dihitung. Klik Hitung ulang lalu setujui lagi` }, { status: 409 });
      if (err instanceof Error && err.message === 'STATUS') return NextResponse.json({ error: 'Status periode sudah berubah. Muat ulang halaman' }, { status: 409 });
      throw err;
    }
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: `Periode gaji ${period.month} menjadi APPROVED`, metadata: { periodId: id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Payroll approve error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
