import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian, intInRange } from '@/server/services/kepegawaian.service';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const { id } = await params;
    const body = await req.json();
    const existing = await prisma.workLocation.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return NextResponse.json({ error: 'Lokasi tidak ditemukan' }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (body.name !== undefined) {
      const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
      if (!name) return NextResponse.json({ error: 'Nama lokasi wajib diisi' }, { status: 400 });
      data.name = name;
    }
    if (body.latitude !== undefined || body.longitude !== undefined) {
      const la = Number(body.latitude);
      const lo = Number(body.longitude);
      if (!Number.isFinite(la) || !Number.isFinite(lo) || la < -90 || la > 90 || lo < -180 || lo > 180) {
        return NextResponse.json({ error: 'Koordinat tidak valid' }, { status: 400 });
      }
      data.latitude = la;
      data.longitude = lo;
    }
    if (body.radiusMeters !== undefined) {
      const radius = intInRange(body.radiusMeters, 10, 5000);
      if (radius === null) return NextResponse.json({ error: 'Radius harus 10 sampai 5000 meter' }, { status: 400 });
      data.radiusMeters = radius;
    }
    if (body.isActive !== undefined) data.isActive = !!body.isActive;
    if (Object.keys(data).length === 0) return NextResponse.json({ error: 'Tidak ada perubahan' }, { status: 400 });

    await prisma.workLocation.update({ where: { id }, data });
    await auditKepegawaian({
      authCheck, req, action: 'UPDATE_WORK_LOCATION',
      description: `Mengubah lokasi kerja ${id}: ${Object.keys(data).join(', ')}`, metadata: { workLocationId: id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update work location error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// DELETE - only a location no shift uses; otherwise deactivate it.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const { id } = await params;
    const existing = await prisma.workLocation.findUnique({
      where: { id },
      include: { _count: { select: { shifts: true } } },
    });
    if (!existing) return NextResponse.json({ error: 'Lokasi tidak ditemukan' }, { status: 404 });
    if (existing._count.shifts > 0) {
      return NextResponse.json({ error: 'Lokasi dipakai shift. Nonaktifkan saja, jangan dihapus.' }, { status: 409 });
    }
    await prisma.workLocation.delete({ where: { id } });
    await auditKepegawaian({
      authCheck, req, action: 'DELETE_WORK_LOCATION',
      description: `Menghapus lokasi kerja: ${existing.name}`, metadata: { workLocationId: id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete work location error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
