import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian, parseShiftBody } from '@/server/services/kepegawaian.service';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const { id } = await params;
    const body = await req.json();
    const existing = await prisma.workShift.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Shift tidak ditemukan' }, { status: 404 });

    // Only isActive changes: skip re-validating the rest.
    const keys = Object.keys(body);
    if (keys.length === 1 && keys[0] === 'isActive') {
      await prisma.workShift.update({ where: { id }, data: { isActive: !!body.isActive } });
      await auditKepegawaian({
        authCheck, req, action: 'UPDATE_SHIFT',
        description: `${body.isActive ? 'Mengaktifkan' : 'Menonaktifkan'} shift: ${existing.name}`, metadata: { shiftId: id },
      });
      return NextResponse.json({ success: true });
    }

    const merged = {
      name: existing.name,
      startTime: existing.startTime,
      endTime: existing.endTime,
      isOnCall: existing.isOnCall,
      lateGraceMinutes: existing.lateGraceMinutes,
      earlyGraceMinutes: existing.earlyGraceMinutes,
      checkInOpenMinutes: existing.checkInOpenMinutes,
      requirePhoto: existing.requirePhoto,
      requireGeofence: existing.requireGeofence,
      workLocationId: existing.workLocationId,
      ...body,
    };
    const parsed = parseShiftBody(merged);
    if ('error' in parsed) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const { data } = parsed;

    if (data.workLocationId) {
      const loc = await prisma.workLocation.findUnique({ where: { id: data.workLocationId }, select: { id: true } });
      if (!loc) return NextResponse.json({ error: 'Lokasi kerja tidak ditemukan' }, { status: 400 });
    }
    if (data.requireGeofence && !data.workLocationId) {
      return NextResponse.json({ error: 'Geofence butuh lokasi kerja' }, { status: 400 });
    }

    await prisma.workShift.update({
      where: { id },
      data: { ...data, ...(body.isActive !== undefined ? { isActive: !!body.isActive } : {}) },
    });
    await auditKepegawaian({
      authCheck, req, action: 'UPDATE_SHIFT',
      description: `Mengubah shift: ${data.name} (${data.startTime}-${data.endTime})`, metadata: { shiftId: id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update shift error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - only a shift nobody uses; otherwise deactivate it.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const { id } = await params;
    const existing = await prisma.workShift.findUnique({
      where: { id },
      include: { _count: { select: { defaultEmployees: true, roster: true } } },
    });
    if (!existing) return NextResponse.json({ error: 'Shift tidak ditemukan' }, { status: 404 });
    if (existing._count.defaultEmployees > 0 || existing._count.roster > 0) {
      return NextResponse.json({ error: 'Shift sudah dipakai karyawan atau jadwal. Nonaktifkan saja, jangan dihapus.' }, { status: 409 });
    }
    await prisma.workShift.delete({ where: { id } });
    await auditKepegawaian({
      authCheck, req, action: 'DELETE_SHIFT',
      description: `Menghapus shift: ${existing.name}`, metadata: { shiftId: id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete shift error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
