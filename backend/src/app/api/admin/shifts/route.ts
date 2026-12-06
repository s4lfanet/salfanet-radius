import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian, parseShiftBody } from '@/server/services/kepegawaian.service';

export async function GET() {
  const authCheck = await requirePermission('attendance.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const shifts = await prisma.workShift.findMany({
      orderBy: [{ isActive: 'desc' }, { startTime: 'asc' }, { name: 'asc' }],
      include: {
        workLocation: { select: { id: true, name: true, radiusMeters: true } },
        _count: { select: { defaultEmployees: true, roster: true } },
      },
    });
    return NextResponse.json({
      shifts: shifts.map((s) => ({
        id: s.id,
        name: s.name,
        startTime: s.startTime,
        endTime: s.endTime,
        crossesMidnight: s.crossesMidnight,
        isOnCall: s.isOnCall,
        lateGraceMinutes: s.lateGraceMinutes,
        earlyGraceMinutes: s.earlyGraceMinutes,
        checkInOpenMinutes: s.checkInOpenMinutes,
        requirePhoto: s.requirePhoto,
        requireGeofence: s.requireGeofence,
        workLocationId: s.workLocationId,
        workLocationName: s.workLocation?.name || null,
        workLocationRadius: s.workLocation?.radiusMeters ?? null,
        isActive: s.isActive,
        employeeCount: s._count.defaultEmployees,
        rosterCount: s._count.roster,
      })),
    });
  } catch (error) {
    console.error('List shifts error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const parsed = parseShiftBody(await req.json());
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { data } = parsed;

    if (data.workLocationId) {
      const loc = await prisma.workLocation.findUnique({ where: { id: data.workLocationId }, select: { id: true } });
      if (!loc) return NextResponse.json({ error: 'Lokasi kerja tidak ditemukan' }, { status: 400 });
    }
    if (data.requireGeofence && !data.workLocationId) {
      return NextResponse.json({ error: 'Geofence butuh lokasi kerja' }, { status: 400 });
    }

    const created = await prisma.workShift.create({ data, select: { id: true } });
    await auditKepegawaian({
      authCheck, req, action: 'CREATE_SHIFT',
      description: `Membuat shift: ${data.name} (${data.startTime}-${data.endTime})`, metadata: { shiftId: created.id },
    });
    return NextResponse.json({ success: true, id: created.id });
  } catch (error) {
    console.error('Create shift error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
