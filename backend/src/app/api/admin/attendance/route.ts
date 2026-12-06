import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import {
  ATTENDANCE_STATUSES,
  auditKepegawaian,
  parseDateOnly,
  toDateOnlyString,
  wibDateString,
} from '@/server/services/kepegawaian.service';

const MAX_DAYS = 62;

/** Attendance rows for a date range, plus rostered people with no attendance yet (past or today). */
export async function GET(req: NextRequest) {
  const authCheck = await requirePermission('attendance.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const sp = req.nextUrl.searchParams;
    const todayStr = wibDateString(new Date());
    const from = parseDateOnly(sp.get('from') || todayStr);
    const to = parseDateOnly(sp.get('to') || sp.get('from') || todayStr);
    if (!from || !to || to < from) return NextResponse.json({ error: 'Rentang tanggal tidak valid' }, { status: 400 });
    if ((to.getTime() - from.getTime()) / 86400000 + 1 > MAX_DAYS) {
      return NextResponse.json({ error: `Rentang maksimal ${MAX_DAYS} hari` }, { status: 400 });
    }
    const employeeId = sp.get('employeeId') || undefined;
    const type = sp.get('type') || undefined;
    const empWhere = { ...(employeeId ? { id: employeeId } : {}), ...(type ? { employeeType: type } : {}) };

    const employees = await prisma.employee.findMany({
      where: empWhere,
      select: { id: true, employeeType: true, technicianId: true, adminUserId: true, employeeCode: true, faceRefPhoto: true },
    });
    const ids = employees.map((e) => e.id);
    const [techs, admins] = await Promise.all([
      prisma.technician.findMany({ where: { id: { in: employees.flatMap((e) => (e.technicianId ? [e.technicianId] : [])) } }, select: { id: true, name: true } }),
      prisma.adminUser.findMany({ where: { id: { in: employees.flatMap((e) => (e.adminUserId ? [e.adminUserId] : [])) } }, select: { id: true, name: true } }),
    ]);
    const nameOf = new Map<string, string>();
    for (const e of employees) {
      nameOf.set(e.id, techs.find((t) => t.id === e.technicianId)?.name || admins.find((a) => a.id === e.adminUserId)?.name || '(akun dihapus)');
    }
    const typeOf = new Map(employees.map((e) => [e.id, e.employeeType]));
    const faceOf = new Map(employees.map((e) => [e.id, e.faceRefPhoto]));

    const [rows, roster] = await Promise.all([
      prisma.attendance.findMany({
        where: { employeeId: { in: ids }, workDate: { gte: from, lte: to } },
        orderBy: [{ workDate: 'desc' }, { checkInAt: 'asc' }],
      }),
      prisma.shiftRoster.findMany({
        where: { employeeId: { in: ids }, workDate: { gte: from, lte: to } },
        include: { shift: { select: { name: true, startTime: true, endTime: true } } },
      }),
    ]);

    const have = new Set(rows.map((r) => `${r.employeeId}|${toDateOnlyString(r.workDate)}`));
    const todayDate = parseDateOnly(todayStr)!;
    const missing = roster
      .filter((r) => r.workDate <= todayDate && !have.has(`${r.employeeId}|${toDateOnlyString(r.workDate)}`))
      .map((r) => ({
        employeeId: r.employeeId,
        employeeName: nameOf.get(r.employeeId) || '',
        employeeType: typeOf.get(r.employeeId) || '',
        workDate: toDateOnlyString(r.workDate),
        shiftId: r.shiftId,
        shiftName: r.shift.name,
        shiftTime: `${r.shift.startTime}-${r.shift.endTime}`,
      }));

    const summary: Record<string, number> = { PRESENT: 0, LATE: 0, LEAVE: 0, SICK: 0, ABSENT: 0, OFF: 0, NO_RECORD: missing.length, FLAGGED: 0 };
    for (const r of rows) {
      summary[r.status] = (summary[r.status] || 0) + 1;
      if (Array.isArray(r.flags) && r.flags.length) summary.FLAGGED += 1;
    }

    return NextResponse.json({
      attendance: rows.map((r) => ({
        ...r,
        workDate: toDateOnlyString(r.workDate),
        employeeName: nameOf.get(r.employeeId) || '',
        employeeType: typeOf.get(r.employeeId) || '',
        employeeFacePhoto: faceOf.get(r.employeeId) || null,
      })),
      missing,
      summary,
    });
  } catch (error) {
    console.error('List attendance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Admin entry for a person and date: leave, sick, absent, or a manual presence. A note is required. */
export async function POST(req: NextRequest) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const body = await req.json();
    const workDate = parseDateOnly(body.workDate);
    const status = body.status;
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    if (typeof body.employeeId !== 'string' || !workDate) return NextResponse.json({ error: 'Karyawan dan tanggal wajib diisi' }, { status: 400 });
    if (!ATTENDANCE_STATUSES.includes(status)) return NextResponse.json({ error: 'Status tidak valid' }, { status: 400 });
    if (!note) return NextResponse.json({ error: 'Catatan wajib diisi' }, { status: 400 });

    const employee = await prisma.employee.findUnique({ where: { id: body.employeeId }, select: { id: true } });
    if (!employee) return NextResponse.json({ error: 'Karyawan tidak ditemukan' }, { status: 404 });

    const roster = await prisma.shiftRoster.findUnique({
      where: { employeeId_workDate: { employeeId: employee.id, workDate } },
      include: { shift: true },
    });
    const user = authCheck.session.user as { username?: string } | undefined;
    try {
      const created = await prisma.attendance.create({
        data: {
          employeeId: employee.id,
          workDate,
          shiftId: roster?.shiftId ?? null,
          shiftName: roster?.shift.name ?? null,
          status,
          source: 'ADMIN',
          note,
          correctedBy: user?.username || authCheck.userId,
          correctedAt: new Date(),
        },
      });
      await auditKepegawaian({ authCheck, req, action: 'CREATE', description: `Catat absensi ${status} untuk ${body.workDate}`, metadata: { attendanceId: created.id, employeeId: employee.id, status } });
      return NextResponse.json({ success: true, id: created.id });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        return NextResponse.json({ error: 'Absensi untuk tanggal itu sudah ada. Gunakan koreksi' }, { status: 409 });
      }
      throw err;
    }
  } catch (error) {
    console.error('Create attendance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
