import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian, intInRange } from '@/server/services/kepegawaian.service';

function validCoords(lat: unknown, lng: unknown): { latitude: number; longitude: number } | null {
  const la = typeof lat === 'string' && lat.trim() !== '' ? Number(lat) : lat;
  const lo = typeof lng === 'string' && lng.trim() !== '' ? Number(lng) : lng;
  if (typeof la !== 'number' || typeof lo !== 'number') return null;
  if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
  if (la < -90 || la > 90 || lo < -180 || lo > 180) return null;
  return { latitude: la, longitude: lo };
}

export async function GET() {
  const authCheck = await requirePermission('attendance.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const locations = await prisma.workLocation.findMany({
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
      include: { _count: { select: { shifts: true } } },
    });
    return NextResponse.json({
      locations: locations.map((l) => ({
        id: l.id,
        name: l.name,
        latitude: l.latitude,
        longitude: l.longitude,
        radiusMeters: l.radiusMeters,
        isActive: l.isActive,
        shiftCount: l._count.shifts,
      })),
    });
  } catch (error) {
    console.error('List work locations error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const body = await req.json();
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
    if (!name) return NextResponse.json({ error: 'Nama lokasi wajib diisi' }, { status: 400 });
    const coords = validCoords(body.latitude, body.longitude);
    if (!coords) return NextResponse.json({ error: 'Koordinat tidak valid' }, { status: 400 });
    const radius = body.radiusMeters === undefined ? 100 : intInRange(body.radiusMeters, 10, 5000);
    if (radius === null) return NextResponse.json({ error: 'Radius harus 10 sampai 5000 meter' }, { status: 400 });

    const created = await prisma.workLocation.create({
      data: { name, ...coords, radiusMeters: radius },
      select: { id: true },
    });
    await auditKepegawaian({
      authCheck, req, action: 'CREATE_WORK_LOCATION',
      description: `Membuat lokasi kerja: ${name}`, metadata: { workLocationId: created.id },
    });
    return NextResponse.json({ success: true, id: created.id });
  } catch (error) {
    console.error('Create work location error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
