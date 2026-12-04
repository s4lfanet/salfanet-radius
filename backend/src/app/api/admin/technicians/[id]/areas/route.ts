import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { logActivity } from '@/server/services/activity-log.service';
import { areasByTechnician, setTechnicianAreas } from '@/server/services/technician-area.service';

/** GET - area tugas teknisi ini. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('users.view');
  if (!authCheck.authorized) return authCheck.response;
  const { id } = await params;
  const areas = (await areasByTechnician([id])).get(id) || [];
  return NextResponse.json({ areas });
}

/** PUT { areaIds: string[] } - ganti seluruh area tugas teknisi. */
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('users.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const { areaIds } = await req.json();
    if (!Array.isArray(areaIds)) return NextResponse.json({ error: 'areaIds harus berupa daftar' }, { status: 400 });

    const tech = await prisma.technician.findUnique({ where: { id }, select: { id: true, name: true } });
    if (!tech) return NextResponse.json({ error: 'Teknisi tidak ditemukan' }, { status: 404 });

    const saved = await setTechnicianAreas(id, areaIds);
    await logActivity({
      userId: authCheck.userId,
      username: (authCheck.session.user as { username?: string })?.username || 'Admin',
      userRole: (authCheck.session.user as { role?: string })?.role,
      action: 'UPDATE_TECHNICIAN_AREAS',
      description: `Mengatur area tugas teknisi ${tech.name}: ${saved.length} area`,
      module: 'user',
      status: 'success',
      request: req,
      metadata: { technicianId: id, areaIds: saved },
    });
    const areas = (await areasByTechnician([id])).get(id) || [];
    return NextResponse.json({ success: true, areas });
  } catch (error) {
    console.error('Set technician areas error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
