import 'server-only';
import { prisma } from '@/server/db/client';
import { notifyAdmins } from '@/server/services/notifications/event-notices.service';
import { sendFcmToTechnician } from '@/server/services/fcm-push.service';
import { loadTopology, key, type ImpactNodeType, type Ref } from './topology-health.service';
import { addLog, nodeLabel, techniciansForAreas, ACTIVE_STATUSES } from './incident.service';

/** ONUs down under one node before it counts as a fault of that node. */
const MIN_DOWN = 3;
/** Share of the node's ONUs that must be down (higher nodes); an ODP only needs half. */
const RATIO_NODE = 0.6;
const RATIO_ODP = 0.5;
/** An open incident closes once the share falls below this (keeps a flapping node from reopening). */
const RATIO_CLEAR = 0.3;
const MAX_DEPTH = 25;
const DOWN_STATUSES = new Set(['offline', 'los', 'dying_gasp']);
const INCIDENT_TYPES: ImpactNodeType[] = ['OTB', 'JOINT_CLOSURE', 'ODC', 'ODP'];

interface NodeCount { ref: Ref; down: number; total: number; areaIds: Set<string> }

/**
 * Groups ONUs that are down by the FTTH node above them, so a cut feeder or a
 * dead ODC raises one incident instead of dozens of ONU alerts. Reads the FTTH
 * tables and the last OLT poll only; nothing here talks to a device.
 */
export async function runOutageCorrelation(): Promise<{ opened: number; resolved: number; active: number }> {
  const topo = await loadTopology();
  const counts = new Map<string, NodeCount>();

  const bump = (ref: Ref, down: boolean, areaId: string | null) => {
    const k = key(ref.type, ref.id);
    let c = counts.get(k);
    if (!c) { c = { ref, down: 0, total: 0, areaIds: new Set() }; counts.set(k, c); }
    c.total++;
    if (down) { c.down++; if (areaId) c.areaIds.add(areaId); }
  };

  for (const [odpId, list] of topo.customersByOdp) {
    for (const a of list) {
      const onu = topo.onuByCustomer.get(a.customer.id);
      if (!onu) continue;
      const down = DOWN_STATUSES.has(onu.status);
      let ref: Ref | undefined = { type: 'ODP', id: odpId };
      for (let depth = 0; ref && depth < MAX_DEPTH; depth++) {
        bump(ref, down, a.customer.areaId);
        ref = topo.parentOf.get(key(ref.type, ref.id));
      }
    }
  }

  const faulty = (c: NodeCount, ratioNeeded: number) =>
    INCIDENT_TYPES.includes(c.ref.type) &&
    (c.down >= MIN_DOWN || (c.down === c.total && c.total >= 2)) &&
    c.down / c.total >= ratioNeeded;
  const needed = (c: NodeCount) => (c.ref.type === 'ODP' ? RATIO_ODP : RATIO_NODE);

  const qualifying = new Map<string, NodeCount>();
  for (const [k, c] of counts) if (faulty(c, needed(c))) qualifying.set(k, c);

  // Report the highest node only: an ODP below a faulty ODC is part of that fault.
  const top = new Map<string, NodeCount>();
  for (const [k, c] of qualifying) {
    let up = topo.parentOf.get(k);
    let covered = false;
    for (let depth = 0; up && depth < MAX_DEPTH; depth++) {
      if (qualifying.has(key(up.type, up.id))) { covered = true; break; }
      up = topo.parentOf.get(key(up.type, up.id));
    }
    if (!covered) top.set(k, c);
  }

  const active = await prisma.networkIncident.findMany({ where: { status: { in: [...ACTIVE_STATUSES] } } });
  const activeByNode = new Map(active.map((i) => [key(i.nodeType, i.nodeId), i]));

  let opened = 0;
  for (const [k, c] of top) {
    const existing = activeByNode.get(k);
    if (existing) {
      if (existing.downCount !== c.down || existing.totalCount !== c.total) {
        await prisma.networkIncident.update({ where: { id: existing.id }, data: { downCount: c.down, totalCount: c.total, affectedAreaIds: [...c.areaIds] } });
      }
      continue;
    }
    const name = topo.names.get(k) ?? c.ref.id;
    const title = `${nodeLabel(c.ref.type)} ${name}: ${c.down} dari ${c.total} ONU mati`;
    const created = await prisma.networkIncident.create({
      data: { nodeType: c.ref.type, nodeId: c.ref.id, nodeName: name, title, downCount: c.down, totalCount: c.total, affectedAreaIds: [...c.areaIds] },
    });
    await addLog(created.id, 'opened', null, title);
    opened++;

    await notifyAdmins({ type: 'network_incident', title: 'Gangguan jaringan', message: title, link: `/admin/network/incidents?id=${created.id}` });
    // Technicians covering the affected areas; when none is set up, only the admins hear it.
    for (const techId of await techniciansForAreas([...c.areaIds])) {
      await sendFcmToTechnician(techId, { title: 'Gangguan jaringan', body: title, data: { type: 'network_incident', incidentId: created.id } });
    }
  }

  let resolved = 0;
  for (const inc of active) {
    const k = key(inc.nodeType, inc.nodeId);
    if (top.has(k)) continue;
    const c = counts.get(k);
    const merged = qualifying.has(k);
    const stillBad = !!c && c.down >= 2 && c.down / c.total >= RATIO_CLEAR;
    if (stillBad && !merged) continue;
    await prisma.networkIncident.update({ where: { id: inc.id }, data: { status: 'resolved', resolvedAt: new Date(), resolvedBy: 'Sistem', autoResolved: true } });
    await addLog(inc.id, 'auto_resolved', null, merged ? 'Digabung ke gangguan node di atasnya' : c ? 'ONU kembali online' : 'Node tidak ditemukan lagi', 'resolved');
    if (merged) continue;
    await notifyAdmins({
      type: 'network_incident',
      title: `Gangguan pulih: ${inc.nodeName}`,
      message: `${nodeLabel(inc.nodeType)} ${inc.nodeName}: ONU kembali online.`,
      link: `/admin/network/incidents?id=${inc.id}`,
    });
    if (inc.assigneeId) {
      await sendFcmToTechnician(inc.assigneeId, { title: 'Gangguan pulih', body: `${nodeLabel(inc.nodeType)} ${inc.nodeName}: ONU kembali online.`, data: { type: 'network_incident', incidentId: inc.id } });
    }
    resolved++;
  }

  return { opened, resolved, active: top.size };
}
