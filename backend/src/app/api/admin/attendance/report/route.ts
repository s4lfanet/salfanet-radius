import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { toDateOnlyString, wibDateString, parseDateOnly } from '@/server/services/kepegawaian.service';
import { isMonth, monthRange } from '@/server/services/payroll.service';

/**
 * Monthly attendance recap per employee. Read only. "Unrecorded" counts rostered days up to today
 * that have no attendance row at all; it is not treated as absent.
 */
export async function GET(req: NextRequest) {
  const authCheck = await requirePermission('attendance.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const sp = req.nextUrl.searchParams;
    const month = sp.get('month') || wibDateString(new Date()).slice(0, 7);
    if (!isMonth(month)) return NextResponse.json({ error: 'Bulan tidak valid (YYYY-MM)' }, { status: 400 });
    const type = sp.get('type') || undefined;
    const { from, to } = monthRange(month);

    const employees = await prisma.employee.findMany({
      where: type ? { employeeType: type } : {},
      select: { id: true, employeeType: true, technicianId: true, adminUserId: true, employeeCode: true },
    });
    const ids = employees.map((e) => e.id);
    const [techs, admins, rows, roster] = await Promise.all([
      prisma.technician.findMany({ where: { id: { in: employees.flatMap((e) => (e.technicianId ? [e.technicianId] : [])) } }, select: { id: true, name: true } }),
      prisma.adminUser.findMany({ where: { id: { in: employees.flatMap((e) => (e.adminUserId ? [e.adminUserId] : [])) } }, select: { id: true, name: true } }),
      prisma.attendance.findMany({ where: { employeeId: { in: ids }, workDate: { gte: from, lte: to } } }),
      prisma.shiftRoster.findMany({ where: { employeeId: { in: ids }, workDate: { gte: from, lte: to } }, select: { employeeId: true, workDate: true } }),
    ]);

    const today = parseDateOnly(wibDateString(new Date()))!;
    const result = employees.map((e) => {
      const mine = rows.filter((r) => r.employeeId === e.id);
      const have = new Set(mine.map((r) => toDateOnlyString(r.workDate)));
      const rostered = roster.filter((r) => r.employeeId === e.id);
      const count = (s: string) => mine.filter((r) => r.status === s).length;
      return {
        employeeId: e.id,
        employeeCode: e.employeeCode,
        employeeName: techs.find((t) => t.id === e.technicianId)?.name || admins.find((a) => a.id === e.adminUserId)?.name || '(akun dihapus)',
        employeeType: e.employeeType,
        scheduledDays: rostered.length,
        present: count('PRESENT') + count('LATE'),
        late: count('LATE'),
        lateMinutes: mine.reduce((n, r) => n + (r.lateMinutes || 0), 0),
        leave: count('LEAVE'),
        sick: count('SICK'),
        absent: count('ABSENT'),
        unrecorded: rostered.filter((r) => r.workDate <= today && !have.has(toDateOnlyString(r.workDate))).length,
        workMinutes: mine.reduce((n, r) => n + (r.workMinutes || 0), 0),
        flagged: mine.filter((r) => Array.isArray(r.flags) && r.flags.length > 0).length,
      };
    }).filter((r) => r.scheduledDays > 0 || r.present > 0 || r.leave > 0 || r.sick > 0 || r.absent > 0)
      .sort((a, b) => a.employeeName.localeCompare(b.employeeName));

    return NextResponse.json({ month, rows: result });
  } catch (error) {
    console.error('Attendance report error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
