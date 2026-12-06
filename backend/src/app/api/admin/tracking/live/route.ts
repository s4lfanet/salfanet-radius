import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { STALE_MINUTES } from '@/server/services/tracking.service';

/** Last known position of everyone who is on an open, tracked shift. */
export async function GET() {
  const authCheck = await requirePermission('tracking.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const open = await prisma.attendance.findMany({
      where: { checkInAt: { not: null }, checkOutAt: null, status: { in: ['PRESENT', 'LATE'] } },
      select: { id: true, employeeId: true, shiftName: true, checkInAt: true },
    });
    const empIds = Array.from(new Set(open.map((a) => a.employeeId)));
    const employees = await prisma.employee.findMany({
      where: { id: { in: empIds }, trackingEnabled: true },
      select: { id: true, employeeType: true, technicianId: true, adminUserId: true },
    });
    const [techs, admins, breaks] = await Promise.all([
      prisma.technician.findMany({ where: { id: { in: employees.flatMap((e) => (e.technicianId ? [e.technicianId] : [])) } }, select: { id: true, name: true, phoneNumber: true } }),
      prisma.adminUser.findMany({ where: { id: { in: employees.flatMap((e) => (e.adminUserId ? [e.adminUserId] : [])) } }, select: { id: true, name: true, phone: true } }),
      prisma.attendanceBreak.findMany({ where: { attendanceId: { in: open.map((a) => a.id) }, endedAt: null }, select: { attendanceId: true } }),
    ]);
    const onBreak = new Set(breaks.map((b) => b.attendanceId));

    const now = Date.now();
    const people = [];
    for (const e of employees) {
      const att = open.find((a) => a.employeeId === e.id)!;
      const last = await prisma.locationPing.findFirst({
        where: { employeeId: e.id, attendanceId: att.id },
        orderBy: { recordedAt: 'desc' },
      });
      const tech = techs.find((t) => t.id === e.technicianId);
      const admin = admins.find((a) => a.id === e.adminUserId);
      const acct = tech ? { name: tech.name, phone: tech.phoneNumber } : admin ? { name: admin.name, phone: admin.phone } : null;
      const ageMin = last ? Math.floor((now - last.recordedAt.getTime()) / 60000) : null;
      people.push({
        employeeId: e.id,
        name: acct?.name || '(akun dihapus)',
        phone: acct?.phone || null,
        employeeType: e.employeeType,
        attendanceId: att.id,
        shiftName: att.shiftName,
        checkInAt: att.checkInAt,
        onBreak: onBreak.has(att.id),
        status: onBreak.has(att.id) ? 'BREAK' : last === null || (ageMin ?? 0) > STALE_MINUTES ? 'OFFLINE' : 'ONLINE',
        lastSeenMinutes: ageMin,
        position: last
          ? { lat: last.latitude, lng: last.longitude, accuracy: last.accuracy, battery: last.battery, flag: last.flag, recordedAt: last.recordedAt }
          : null,
      });
    }
    people.sort((a, b) => a.name.localeCompare(b.name));
    return NextResponse.json({ people, staleMinutes: STALE_MINUTES });
  } catch (error) {
    console.error('Tracking live error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
