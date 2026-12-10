import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { prisma } from '@/server/db/client';
import { computeImpact, type ImpactNodeType } from '@/server/services/network/topology-health.service';
import { addLog, assignIncident, changeStatus, type IncidentStatus } from '@/server/services/network/incident.service';

const STATUSES: IncidentStatus[] = ['open', 'acknowledged', 'en_route', 'on_site', 'resolved'];

/** GET /api/network/incidents/:id — incident, its timeline, affected customers and technicians to assign. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const incident = await prisma.networkIncident.findUnique({ where: { id }, include: { logs: { orderBy: { createdAt: 'desc' } } } });
    if (!incident) return NextResponse.json({ success: false, error: 'Insiden tidak ditemukan' }, { status: 404 });
    const [impact, technicians] = await Promise.all([
      computeImpact(incident.nodeType as ImpactNodeType, incident.nodeId).catch(() => null),
      prisma.technician.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: 'asc' } }),
    ]);
    return NextResponse.json({
      success: true,
      data: { incident, customers: impact?.customers.filter((c) => c.onuStatus && c.onuStatus !== 'online') ?? [], technicians },
    });
  } catch (error) {
    console.error('Incident detail error:', error);
    return NextResponse.json({ success: false, error: 'Gagal memuat insiden' }, { status: 500 });
  }
}

/** PATCH /api/network/incidents/:id — { status?, note?, assigneeId? } */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('network.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const actor = { id: authCheck.userId, name: authCheck.session.user?.name || 'Admin', kind: 'admin' as const };
    const note = typeof body.note === 'string' ? body.note.trim() : '';

    if (typeof body.assigneeId === 'string' && body.assigneeId) {
      const tech = await prisma.technician.findFirst({ where: { id: body.assigneeId, isActive: true }, select: { id: true, name: true } });
      if (!tech) return NextResponse.json({ success: false, error: 'Teknisi tidak ditemukan' }, { status: 404 });
      if (!(await assignIncident(id, tech.id, tech.name, actor))) {
        return NextResponse.json({ success: false, error: 'Insiden tidak ditemukan atau sudah selesai' }, { status: 404 });
      }
    }
    if (typeof body.status === 'string') {
      if (!STATUSES.includes(body.status as IncidentStatus)) return NextResponse.json({ success: false, error: 'Status tidak valid' }, { status: 400 });
      const r = await changeStatus(id, body.status as IncidentStatus, actor, note);
      if ('error' in r) return NextResponse.json({ success: false, error: r.error }, { status: 400 });
    } else if (note) {
      await addLog(id, 'note', actor, note);
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Incident update error:', error);
    return NextResponse.json({ success: false, error: 'Gagal memperbarui insiden' }, { status: 500 });
  }
}
