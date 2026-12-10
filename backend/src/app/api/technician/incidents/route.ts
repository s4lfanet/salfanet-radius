import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { verifyTechnician } from '@/server/auth/technician-auth';
import { ACTIVE_STATUSES, areaIdsOf } from '@/server/services/network/incident.service';

/** Active FTTH incidents in the technician's areas (all of them when no area is set) plus the ones assigned to them. */
export async function GET(req: NextRequest) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const [areas, incidents] = await Promise.all([
    prisma.technicianArea.findMany({ where: { technicianId: tech.id }, select: { areaId: true } }),
    prisma.networkIncident.findMany({ where: { status: { in: [...ACTIVE_STATUSES] } }, orderBy: { createdAt: 'desc' }, take: 100 }),
  ]);
  const mine = new Set(areas.map((a) => a.areaId));
  const visible = incidents.filter((i) => mine.size === 0 || i.assigneeId === tech.id || areaIdsOf(i).some((a) => mine.has(a)));

  return NextResponse.json({
    incidents: visible.map((i) => ({
      id: i.id, nodeType: i.nodeType, nodeName: i.nodeName, title: i.title, status: i.status,
      downCount: i.downCount, totalCount: i.totalCount, assigneeName: i.assigneeName,
      assignedToMe: i.assigneeId === tech.id, createdAt: i.createdAt,
    })),
  });
}
