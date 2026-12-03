import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian, parseDateOnly, toDateOnlyString } from '@/server/services/kepegawaian.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_DAYS = 62;
const MAX_ROWS = 2000;

// GET ?from=YYYY-MM-DD&to=YYYY-MM-DD[&employeeId=] - the roster in a range (max 62 days).
export async function GET(req: NextRequest) {
  const authCheck = await requirePermission('attendance.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const sp = req.nextUrl.searchParams;
    const from = parseDateOnly(sp.get('from'));
    const to = parseDateOnly(sp.get('to'));
    if (!from || !to || to < from) return NextResponse.json({ error: 'Rentang tanggal tidak valid' }, { status: 400 });
    if ((to.getTime() - from.getTime()) / DAY_MS + 1 > MAX_RANGE_DAYS) {
      return NextResponse.json({ error: `Rentang maksimal ${MAX_RANGE_DAYS} hari` }, { status: 400 });
    }
    const employeeId = sp.get('employeeId');

    const rows = await prisma.shiftRoster.findMany({
      where: { workDate: { gte: from, lte: to }, ...(employeeId ? { employeeId } : {}) },
      orderBy: [{ workDate: 'asc' }],
      select: { id: true, employeeId: true, shiftId: true, workDate: true },
    });
    return NextResponse.json({
      roster: rows.map((r) => ({ id: r.id, employeeId: r.employeeId, shiftId: r.shiftId, workDate: toDateOnlyString(r.workDate) })),
    });
  } catch (error) {
    console.error('List roster error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST { employeeIds, from, to, shiftId | null, weekdays? }
// Sets the shift for each chosen day. shiftId null clears those days.
// weekdays = 0 (Sunday) .. 6 (Saturday); empty or missing = every day.
export async function POST(req: NextRequest) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const body = await req.json();
    const from = parseDateOnly(body.from);
    const to = parseDateOnly(body.to);
    if (!from || !to || to < from) return NextResponse.json({ error: 'Rentang tanggal tidak valid' }, { status: 400 });
    if ((to.getTime() - from.getTime()) / DAY_MS + 1 > MAX_RANGE_DAYS) {
      return NextResponse.json({ error: `Rentang maksimal ${MAX_RANGE_DAYS} hari` }, { status: 400 });
    }

    const employeeIds: string[] = Array.isArray(body.employeeIds)
      ? Array.from(new Set(body.employeeIds.filter((v: unknown): v is string => typeof v === 'string' && v !== '')))
      : [];
    if (employeeIds.length === 0) return NextResponse.json({ error: 'Pilih minimal satu karyawan' }, { status: 400 });

    const weekdays: number[] = Array.isArray(body.weekdays)
      ? body.weekdays.filter((d: unknown): d is number => Number.isInteger(d) && (d as number) >= 0 && (d as number) <= 6)
      : [];

    const found = await prisma.employee.count({ where: { id: { in: employeeIds }, isActive: true } });
    if (found !== employeeIds.length) return NextResponse.json({ error: 'Ada karyawan yang tidak ditemukan atau nonaktif' }, { status: 400 });

    const dates: Date[] = [];
    for (let t = from.getTime(); t <= to.getTime(); t += DAY_MS) {
      const d = new Date(t);
      if (weekdays.length === 0 || weekdays.includes(d.getUTCDay())) dates.push(d);
    }
    if (dates.length === 0) return NextResponse.json({ error: 'Tidak ada tanggal yang cocok' }, { status: 400 });
    if (dates.length * employeeIds.length > MAX_ROWS) {
      return NextResponse.json({ error: `Terlalu banyak baris (maksimal ${MAX_ROWS}). Kecilkan rentang atau jumlah karyawan.` }, { status: 400 });
    }

    if (body.shiftId === null || body.shiftId === undefined || body.shiftId === '') {
      const res = await prisma.shiftRoster.deleteMany({
        where: { employeeId: { in: employeeIds }, workDate: { in: dates } },
      });
      await auditKepegawaian({
        authCheck, req, action: 'CLEAR_ROSTER',
        description: `Menghapus ${res.count} jadwal shift`, metadata: { employeeIds, from: body.from, to: body.to },
      });
      return NextResponse.json({ success: true, cleared: res.count });
    }

    const shift = await prisma.workShift.findUnique({ where: { id: String(body.shiftId) }, select: { id: true, name: true, isActive: true } });
    if (!shift || !shift.isActive) return NextResponse.json({ error: 'Shift tidak ditemukan atau nonaktif' }, { status: 400 });

    const ops = [];
    for (const employeeId of employeeIds) {
      for (const workDate of dates) {
        ops.push(
          prisma.shiftRoster.upsert({
            where: { employeeId_workDate: { employeeId, workDate } },
            update: { shiftId: shift.id },
            create: { employeeId, workDate, shiftId: shift.id },
          })
        );
      }
    }
    await prisma.$transaction(ops);

    await auditKepegawaian({
      authCheck, req, action: 'SET_ROSTER',
      description: `Mengatur ${ops.length} jadwal shift: ${shift.name}`, metadata: { employeeIds, shiftId: shift.id, from: body.from, to: body.to },
    });
    return NextResponse.json({ success: true, set: ops.length });
  } catch (error) {
    console.error('Set roster error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
