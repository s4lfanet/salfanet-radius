import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';
import { rupiah } from '@/server/services/payroll.service';

const FIELDS = ['baseSalary', 'mealPerDay', 'transportPerDay', 'fixedAllowance', 'absentDeductionPerDay', 'lateDeductionPerMinute'] as const;

/** Set the salary components of one employee. Affects only payslips generated afterwards. */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ employeeId: string }> }) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { employeeId } = await params;
    const body = await req.json();
    const data: Record<string, number> = {};
    for (const f of FIELDS) {
      const v = rupiah(body[f] ?? 0);
      if (v === null) return NextResponse.json({ error: `Nilai ${f} harus bilangan bulat rupiah 0 sampai 1.000.000.000` }, { status: 400 });
      data[f] = v;
    }
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 255) : null;
    const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true } });
    if (!employee) return NextResponse.json({ error: 'Karyawan tidak ditemukan' }, { status: 404 });

    const before = await prisma.salaryProfile.findUnique({ where: { employeeId } });
    const user = authCheck.session.user as { username?: string } | undefined;
    await prisma.salaryProfile.upsert({
      where: { employeeId },
      create: { employeeId, ...data, note, updatedBy: user?.username || authCheck.userId },
      update: { ...data, note, updatedBy: user?.username || authCheck.userId },
    });
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: 'Ubah komponen gaji karyawan', metadata: { employeeId, before: before ? Object.fromEntries(FIELDS.map((f) => [f, before[f]])) : null, after: data } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Save salary profile error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
