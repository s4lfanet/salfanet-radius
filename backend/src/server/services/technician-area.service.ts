import { prisma } from '@/server/db/client';

/** technicianId -> [{ id, name }] for the given technicians. */
export async function areasByTechnician(technicianIds: string[]): Promise<Map<string, { id: string; name: string }[]>> {
  const map = new Map<string, { id: string; name: string }[]>();
  if (technicianIds.length === 0) return map;
  const rows = await prisma.technicianArea.findMany({
    where: { technicianId: { in: technicianIds } },
    select: { technicianId: true, area: { select: { id: true, name: true } } },
    orderBy: { area: { name: 'asc' } },
  });
  for (const r of rows) {
    const list = map.get(r.technicianId) || [];
    list.push(r.area);
    map.set(r.technicianId, list);
  }
  return map;
}

/** Replaces a technician's service areas with exactly the given (existing) area ids. */
export async function setTechnicianAreas(technicianId: string, areaIds: string[]): Promise<string[]> {
  const unique = Array.from(new Set(areaIds.filter((x) => typeof x === 'string' && x)));
  const valid = (await prisma.pppoeArea.findMany({ where: { id: { in: unique } }, select: { id: true } })).map((a) => a.id);
  await prisma.$transaction([
    prisma.technicianArea.deleteMany({ where: { technicianId, ...(valid.length ? { areaId: { notIn: valid } } : {}) } }),
    ...valid.map((areaId) =>
      prisma.technicianArea.upsert({
        where: { technicianId_areaId: { technicianId, areaId } },
        update: {},
        create: { technicianId, areaId },
      }),
    ),
  ]);
  return valid;
}

/** Whether a technician may see an unassigned ticket (null target list = everyone). */
export function ticketTargetsTechnician(targetTechnicianIds: string | null | undefined, technicianId: string): boolean {
  if (!targetTechnicianIds) return true;
  try {
    const ids = JSON.parse(targetTechnicianIds);
    return Array.isArray(ids) ? ids.includes(technicianId) : true;
  } catch {
    return true;
  }
}
