import 'server-only';
import { prisma } from '@/server/db/client';
import { notifyAdmins } from '@/server/services/notifications/event-notices.service';
import { sendFcmToTechnician } from '@/server/services/fcm-push.service';

/** Open incident not accepted after this long goes to the admins. */
export const ACK_ESCALATE_MINUTES = 10;
/** Target time to repair; an active incident past it gets one reminder. */
export const TTR_HOURS = 3;

export const ACTIVE_STATUSES = ['open', 'acknowledged', 'en_route', 'on_site'] as const;
export type IncidentStatus = (typeof ACTIVE_STATUSES)[number] | 'resolved';
const ORDER: IncidentStatus[] = ['open', 'acknowledged', 'en_route', 'on_site', 'resolved'];

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  open: 'Baru',
  acknowledged: 'Diterima',
  en_route: 'Menuju lokasi',
  on_site: 'Di lokasi',
  resolved: 'Selesai',
};

export interface Actor { id: string | null; name: string; kind: 'admin' | 'technician' | 'system' }

const NODE_LABEL: Record<string, string> = { OLT: 'OLT', OTB: 'OTB', JOINT_CLOSURE: 'JC', ODC: 'ODC', ODP: 'ODP' };
export const nodeLabel = (t: string) => NODE_LABEL[t] ?? t;

export async function addLog(incidentId: string, action: string, actor: Actor | null, note?: string, status?: string) {
  await prisma.networkIncidentLog.create({
    data: { incidentId, action, note: note?.slice(0, 1000) || null, status: status || null, actorName: actor?.name || null },
  });
}

/** Technicians who cover at least one of the affected areas. */
export async function techniciansForAreas(areaIds: string[]): Promise<string[]> {
  if (areaIds.length === 0) return [];
  const rows = await prisma.technicianArea.findMany({ where: { areaId: { in: areaIds } }, select: { technicianId: true } });
  return [...new Set(rows.map((r) => r.technicianId))];
}

export function areaIdsOf(incident: { affectedAreaIds: unknown }): string[] {
  return Array.isArray(incident.affectedAreaIds) ? (incident.affectedAreaIds as unknown[]).filter((x): x is string => typeof x === 'string') : [];
}

/** Moves an incident forward (or resolves it). Returns null when the transition is not allowed. */
export async function changeStatus(id: string, next: IncidentStatus, actor: Actor, note?: string) {
  const inc = await prisma.networkIncident.findUnique({ where: { id } });
  if (!inc) return { error: 'Insiden tidak ditemukan' as const };
  if (inc.status === 'resolved') return { error: 'Insiden sudah selesai' as const };
  if (!ORDER.includes(next)) return { error: 'Status tidak valid' as const };
  if (next !== 'resolved' && ORDER.indexOf(next) <= ORDER.indexOf(inc.status as IncidentStatus)) {
    return { error: 'Status tidak boleh mundur' as const };
  }

  const now = new Date();
  const data: Record<string, unknown> = { status: next };
  if (next === 'resolved') {
    data.resolvedAt = now;
    data.resolvedBy = actor.name;
  } else {
    if (!inc.acknowledgedAt) data.acknowledgedAt = now;
    // The technician who takes it owns it; an admin moving it on leaves the owner alone.
    if (actor.kind === 'technician' && !inc.assigneeId) {
      data.assigneeId = actor.id;
      data.assigneeName = actor.name;
    }
  }
  const updated = await prisma.networkIncident.update({ where: { id }, data });
  await addLog(id, next === 'resolved' ? 'resolved' : 'status', actor, note, next);

  if (next === 'resolved') {
    await notifyAdmins({
      type: 'network_incident',
      title: `Gangguan selesai: ${inc.nodeName}`,
      message: `${nodeLabel(inc.nodeType)} ${inc.nodeName} dinyatakan selesai oleh ${actor.name}.`,
      link: `/admin/network/incidents?id=${id}`,
    });
  }
  return { incident: updated };
}

/** Admin gives the incident to a technician. */
export async function assignIncident(id: string, technicianId: string, technicianName: string, actor: Actor) {
  const inc = await prisma.networkIncident.findUnique({ where: { id }, select: { status: true, nodeName: true, nodeType: true } });
  if (!inc || inc.status === 'resolved') return false;
  await prisma.networkIncident.update({ where: { id }, data: { assigneeId: technicianId, assigneeName: technicianName } });
  await addLog(id, 'assigned', actor, `Ditugaskan ke ${technicianName}`);
  await sendFcmToTechnician(technicianId, {
    title: `Gangguan ditugaskan: ${inc.nodeName}`,
    body: `${nodeLabel(inc.nodeType)} ${inc.nodeName}. Buka untuk menerima.`,
    data: { type: 'network_incident', incidentId: id },
  });
  return true;
}

/**
 * Run from the incident cron: an open incident nobody accepted goes to the
 * admins, and an active one past the repair target gets one reminder.
 */
export async function runIncidentEscalation(): Promise<{ escalated: number; reminded: number }> {
  const now = Date.now();
  let escalated = 0;
  let reminded = 0;

  const unaccepted = await prisma.networkIncident.findMany({
    where: { status: 'open', escalatedAt: null, createdAt: { lte: new Date(now - ACK_ESCALATE_MINUTES * 60_000) } },
  });
  for (const inc of unaccepted) {
    await prisma.networkIncident.update({ where: { id: inc.id }, data: { escalatedAt: new Date() } });
    await addLog(inc.id, 'escalated', null, `Belum diterima teknisi setelah ${ACK_ESCALATE_MINUTES} menit`);
    await notifyAdmins({
      type: 'network_incident',
      title: `Gangguan belum diterima: ${inc.nodeName}`,
      message: `${nodeLabel(inc.nodeType)} ${inc.nodeName} (${inc.downCount} ONU mati) belum diterima teknisi selama ${ACK_ESCALATE_MINUTES} menit.`,
      link: `/admin/network/incidents?id=${inc.id}`,
    });
    escalated++;
  }

  const overdue = await prisma.networkIncident.findMany({
    where: { status: { in: [...ACTIVE_STATUSES] }, ttrRemindedAt: null, createdAt: { lte: new Date(now - TTR_HOURS * 3_600_000) } },
  });
  for (const inc of overdue) {
    await prisma.networkIncident.update({ where: { id: inc.id }, data: { ttrRemindedAt: new Date() } });
    await addLog(inc.id, 'ttr_reminder', null, `Melewati target perbaikan ${TTR_HOURS} jam`);
    const text = { title: `Gangguan melewati ${TTR_HOURS} jam: ${inc.nodeName}`, body: `${nodeLabel(inc.nodeType)} ${inc.nodeName} masih ${STATUS_LABEL[inc.status as IncidentStatus].toLowerCase()}.` };
    await notifyAdmins({ type: 'network_incident', title: text.title, message: text.body, link: `/admin/network/incidents?id=${inc.id}` });
    if (inc.assigneeId) await sendFcmToTechnician(inc.assigneeId, { ...text, data: { type: 'network_incident', incidentId: inc.id } });
    reminded++;
  }
  return { escalated, reminded };
}

/** FCM to the technicians covering the customer's area behind one ONU (no area, nobody covers it, or no customer: nothing is sent). */
export async function notifyOnuAreaTechnicians(onuStatusId: string, title: string, body: string): Promise<void> {
  try {
    const onu = await prisma.oltOnuStatus.findUnique({ where: { id: onuStatusId }, select: { customer: { select: { areaId: true } } } });
    const areaId = onu?.customer?.areaId;
    if (!areaId) return;
    for (const techId of await techniciansForAreas([areaId])) {
      await sendFcmToTechnician(techId, { title, body, data: { type: 'network_incident' } });
    }
  } catch (error) {
    console.error('[ONU alert] technician push failed:', error instanceof Error ? error.message : error);
  }
}
