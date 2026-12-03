import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';
import { calcPayslip, monthRange, planKasbon, totals } from '@/server/services/payroll.service';

/**
 * (Re)calculate slips of a DRAFT period for every active employee who has a salary profile.
 * Lines added by hand (MANUAL) are kept; all other lines are rebuilt from attendance and the profile.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const period = await prisma.payrollPeriod.findUnique({ where: { id } });
    if (!period) return NextResponse.json({ error: 'Periode tidak ditemukan' }, { status: 404 });
    if (period.status !== 'DRAFT') return NextResponse.json({ error: 'Periode sudah disetujui dan terkunci' }, { status: 409 });

    const { from, to } = monthRange(period.month);
    const profiles = await prisma.salaryProfile.findMany();
    const employees = await prisma.employee.findMany({
      where: { isActive: true, id: { in: profiles.map((p) => p.employeeId) } },
      select: { id: true, technicianId: true, adminUserId: true },
    });
    const [techs, admins, attendance, roster] = await Promise.all([
      prisma.technician.findMany({ where: { id: { in: employees.flatMap((e) => (e.technicianId ? [e.technicianId] : [])) } }, select: { id: true, name: true } }),
      prisma.adminUser.findMany({ where: { id: { in: employees.flatMap((e) => (e.adminUserId ? [e.adminUserId] : [])) } }, select: { id: true, name: true } }),
      prisma.attendance.findMany({ where: { employeeId: { in: employees.map((e) => e.id) }, workDate: { gte: from, lte: to } }, select: { employeeId: true, status: true, lateMinutes: true } }),
      prisma.shiftRoster.groupBy({ by: ['employeeId'], where: { employeeId: { in: employees.map((e) => e.id) }, workDate: { gte: from, lte: to } }, _count: { _all: true } }),
    ]);

    let count = 0;
    await prisma.$transaction(async (tx) => {
      for (const e of employees) {
        const profile = profiles.find((p) => p.employeeId === e.id)!;
        const name = techs.find((t) => t.id === e.technicianId)?.name || admins.find((a) => a.id === e.adminUserId)?.name || '(akun dihapus)';
        const scheduled = roster.find((r) => r.employeeId === e.id)?._count._all ?? 0;
        const calc = calcPayslip(profile, attendance.filter((a) => a.employeeId === e.id), scheduled);

        const slip = await tx.payslip.upsert({
          where: { periodId_employeeId: { periodId: id, employeeId: e.id } },
          create: { periodId: id, employeeId: e.id, employeeName: name },
          update: { employeeName: name },
        });
        await tx.payslipLine.deleteMany({ where: { payslipId: slip.id, code: { not: 'MANUAL' } } });
        if (calc.lines.length) await tx.payslipLine.createMany({ data: calc.lines.map((l) => ({ ...l, payslipId: slip.id })) });
        type L = { kind: 'EARNING' | 'DEDUCTION'; amount: number };
        const before = await tx.payslipLine.findMany({ where: { payslipId: slip.id }, select: { kind: true, amount: true } });
        // Kasbon installments come last and never push the slip below zero.
        const advances = await tx.cashAdvance.findMany({
          where: { employeeId: e.id, status: 'DISBURSED' },
          orderBy: { disbursedAt: 'asc' },
          select: { id: true, amount: true, repaidAmount: true, monthlyInstallment: true },
        });
        const plan = planKasbon(advances, totals(before as L[]).netAmount);
        if (plan.length) {
          await tx.payslipLine.createMany({
            data: plan.map((k) => ({ payslipId: slip.id, kind: 'DEDUCTION', code: 'KASBON', label: 'Cicilan kasbon', amount: k.amount, refId: k.advanceId })),
          });
        }
        const all = await tx.payslipLine.findMany({ where: { payslipId: slip.id }, select: { kind: true, amount: true } });
        await tx.payslip.update({
          where: { id: slip.id },
          data: {
            scheduledDays: calc.scheduledDays, presentDays: calc.presentDays, lateMinutes: calc.lateMinutes,
            leaveDays: calc.leaveDays, absentDays: calc.absentDays, unrecordedDays: calc.unrecordedDays,
            ...totals(all as L[]),
          },
        });
        count += 1;
      }
    }, { timeout: 60000 });

    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: `Hitung gaji ${period.month}`, metadata: { periodId: id, payslips: count } });
    return NextResponse.json({ success: true, payslips: count });
  } catch (error) {
    console.error('Generate payroll error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
