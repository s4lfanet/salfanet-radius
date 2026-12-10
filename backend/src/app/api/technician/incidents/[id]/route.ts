import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { verifyTechnician } from '@/server/auth/technician-auth';
import { computeImpact, type ImpactNodeType } from '@/server/services/network/topology-health.service';
import { addLog, changeStatus, type IncidentStatus } from '@/server/services/network/incident.service';

const TECH_STATUSES: IncidentStatus[] = ['acknowledged', 'en_route', 'on_site', 'resolved'];

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const incident = await prisma.networkIncident.findUnique({ where: { id }, include: { logs: { orderBy: { createdAt: 'desc' }, take: 50 } } });
  if (!incident) return NextResponse.json({ error: 'Insiden tidak ditemukan' }, { status: 404 });
  const impact = await computeImpact(incident.nodeType as ImpactNodeType, incident.nodeId).catch(() => null);
  return NextResponse.json({
    incident: { ...incident, assignedToMe: incident.assigneeId === tech.id },
    customers: (impact?.customers ?? [])
      .filter((c) => c.onuStatus && c.onuStatus !== 'online')
      .map((c) => ({ id: c.id, name: c.name, username: c.username, phone: c.phone, odpName: c.odpName, portNumber: c.portNumber, onuStatus: c.onuStatus })),
  });
}

/** POST { status?, note? } — the technician moves the incident along or adds a note. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  const actor = { id: tech.id, name: tech.name, kind: 'technician' as const };

  if (typeof body.status === 'string') {
    if (!TECH_STATUSES.includes(body.status as IncidentStatus)) return NextResponse.json({ error: 'Status tidak valid' }, { status: 400 });
    const r = await changeStatus(id, body.status as IncidentStatus, actor, note);
    if ('error' in r) return NextResponse.json({ error: r.error }, { status: 400 });
    return NextResponse.json({ success: true });
  }
  if (!note) return NextResponse.json({ error: 'Isi catatan atau pilih status' }, { status: 400 });
  await addLog(id, 'note', actor, note);
  return NextResponse.json({ success: true });
}
