import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { parseDateOnly } from '@/server/services/kepegawaian.service';

/** Route of one person for one shift (attendanceId) or one work date (employeeId + date). Capped at 5000 points. */
export async function GET(req: NextRequest) {
  const authCheck = await requirePermission('tracking.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const sp = req.nextUrl.searchParams;
    let attendanceId = sp.get('attendanceId');
    const employeeId = sp.get('employeeId');
    if (!attendanceId) {
      const date = parseDateOnly(sp.get('date'));
      if (!employeeId || !date) return NextResponse.json({ error: 'attendanceId atau employeeId dan date wajib diisi' }, { status: 400 });
      const att = await prisma.attendance.findUnique({ where: { employeeId_workDate: { employeeId, workDate: date } }, select: { id: true } });
      if (!att) return NextResponse.json({ points: [], breaks: [] });
      attendanceId = att.id;
    }
    const [points, breaks] = await Promise.all([
      prisma.locationPing.findMany({
        where: { attendanceId },
        orderBy: { recordedAt: 'asc' },
        take: 5000,
        select: { latitude: true, longitude: true, accuracy: true, battery: true, flag: true, recordedAt: true },
      }),
      prisma.attendanceBreak.findMany({ where: { attendanceId }, orderBy: { startedAt: 'asc' }, select: { startedAt: true, endedAt: true } }),
    ]);
    return NextResponse.json({
      points: points.map((p) => ({ lat: p.latitude, lng: p.longitude, accuracy: p.accuracy, battery: p.battery, flag: p.flag, recordedAt: p.recordedAt })),
      breaks,
    });
  } catch (error) {
    console.error('Tracking trail error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
