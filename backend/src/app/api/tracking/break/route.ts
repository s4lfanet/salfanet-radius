import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { employeeFromRequest } from '@/server/services/attendance.service';

export const dynamic = 'force-dynamic';

/** Start or end a rest break in an open shift: { action: 'start' | 'end' }. Tracking is paused during a break. */
export async function POST(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat' }, { status: 404 });
    const body = await req.json().catch(() => ({}));
    const open = await prisma.attendance.findFirst({
      where: { employeeId: employee.id, checkInAt: { not: null }, checkOutAt: null, status: { in: ['PRESENT', 'LATE'] } },
      orderBy: { workDate: 'desc' },
      select: { id: true },
    });
    if (!open) return NextResponse.json({ success: false, error: 'Belum ada absen masuk yang terbuka' }, { status: 409 });
    const current = await prisma.attendanceBreak.findFirst({ where: { attendanceId: open.id, endedAt: null } });

    if (body.action === 'start') {
      if (current) return NextResponse.json({ success: false, error: 'Istirahat sudah berjalan' }, { status: 409 });
      await prisma.attendanceBreak.create({ data: { attendanceId: open.id, employeeId: employee.id, startedAt: new Date() } });
      return NextResponse.json({ success: true, onBreak: true });
    }
    if (body.action === 'end') {
      if (!current) return NextResponse.json({ success: false, error: 'Tidak ada istirahat yang berjalan' }, { status: 409 });
      await prisma.attendanceBreak.update({ where: { id: current.id }, data: { endedAt: new Date() } });
      return NextResponse.json({ success: true, onBreak: false });
    }
    return NextResponse.json({ success: false, error: 'Aksi tidak dikenal' }, { status: 400 });
  } catch (error) {
    console.error('Tracking break error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
