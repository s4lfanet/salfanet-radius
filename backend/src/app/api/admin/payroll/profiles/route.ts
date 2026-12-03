import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';

/** Active employees with their salary components (zeros when none set). */
export async function GET() {
  const authCheck = await requirePermission('payroll.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const employees = await prisma.employee.findMany({
      where: { isActive: true },
      select: { id: true, employeeType: true, employeeCode: true, position: true, technicianId: true, adminUserId: true },
    });
    const [techs, admins, profiles] = await Promise.all([
      prisma.technician.findMany({ where: { id: { in: employees.flatMap((e) => (e.technicianId ? [e.technicianId] : [])) } }, select: { id: true, name: true } }),
      prisma.adminUser.findMany({ where: { id: { in: employees.flatMap((e) => (e.adminUserId ? [e.adminUserId] : [])) } }, select: { id: true, name: true } }),
      prisma.salaryProfile.findMany({ where: { employeeId: { in: employees.map((e) => e.id) } } }),
    ]);
    const rows = employees.map((e) => {
      const p = profiles.find((x) => x.employeeId === e.id);
      return {
        employeeId: e.id,
        name: techs.find((t) => t.id === e.technicianId)?.name || admins.find((a) => a.id === e.adminUserId)?.name || '(akun dihapus)',
        employeeType: e.employeeType,
        employeeCode: e.employeeCode,
        position: e.position,
        configured: !!p,
        baseSalary: p?.baseSalary ?? 0,
        mealPerDay: p?.mealPerDay ?? 0,
        transportPerDay: p?.transportPerDay ?? 0,
        fixedAllowance: p?.fixedAllowance ?? 0,
        absentDeductionPerDay: p?.absentDeductionPerDay ?? 0,
        lateDeductionPerMinute: p?.lateDeductionPerMinute ?? 0,
        note: p?.note ?? null,
      };
    });
    rows.sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ profiles: rows });
  } catch (error) {
    console.error('List salary profiles error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
