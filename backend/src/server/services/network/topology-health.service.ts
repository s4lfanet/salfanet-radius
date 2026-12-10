import 'server-only';
import { prisma } from '@/server/db/client';

/**
 * Read-only analysis of the FTTH tables (OLT, OTB, JC, ODC, ODP, customer
 * assignments): "who loses service if this node fails" and "which records
 * look wrong". Nothing here writes data or talks to a device.
 */

export type ImpactNodeType = 'OLT' | 'OTB' | 'JOINT_CLOSURE' | 'ODC' | 'ODP';
export type Ref = { type: ImpactNodeType; id: string };

const MAX_DEPTH = 25;
export const key = (t: string, id: string) => `${t}:${id}`;

export interface Topology {
  names: Map<string, string>;
  /** child key -> parent ref (first match by precedence) */
  parentOf: Map<string, Ref>;
  /** parent key -> child refs */
  children: Map<string, Ref[]>;
  customersByOdp: Map<string, Array<{
    portNumber: number; distance: number | null;
    customer: { id: string; username: string; name: string; phone: string; status: string; expiredAt: Date | null; latitude: number | null; longitude: number | null; areaId: string | null };
  }>>;
  onuByCustomer: Map<string, { status: string; rxPower: number | null; lastOfflineAt: Date | null }>;
  raw: {
    odps: Array<{ id: string; name: string; latitude: number; longitude: number; portCount: number; incomingCoreId: string | null }>;
    odcs: Array<{ id: string; name: string; latitude: number; longitude: number; portCount: number; incomingCoreId: string | null }>;
    otbs: Array<{ id: string; name: string; latitude: number; longitude: number }>;
    jcs: Array<{ id: string; name: string; latitude: number; longitude: number }>;
    olts: Array<{ id: string; name: string; latitude: number; longitude: number }>;
  };
}

export async function loadTopology(): Promise<Topology> {
  const [olts, otbs, jcs, odcs, odps, assignments, onus] = await Promise.all([
    prisma.networkOLT.findMany({ select: { id: true, name: true, latitude: true, longitude: true } }),
    prisma.network_otbs.findMany({ select: { id: true, name: true, oltId: true, latitude: true, longitude: true } }),
    prisma.network_joint_closures.findMany({ select: { id: true, name: true, latitude: true, longitude: true } }),
    prisma.networkODC.findMany({ select: { id: true, name: true, oltId: true, otbId: true, portCount: true, incomingCoreId: true, latitude: true, longitude: true } }),
    prisma.networkODP.findMany({
      select: {
        id: true, name: true, oltId: true, odcId: true, parentOdpId: true, upstreamType: true, upstreamId: true,
        portCount: true, incomingCoreId: true, latitude: true, longitude: true,
      },
    }),
    prisma.odpCustomerAssignment.findMany({
      select: {
        odpId: true, portNumber: true, distance: true,
        customer: { select: { id: true, username: true, name: true, phone: true, status: true, expiredAt: true, latitude: true, longitude: true, areaId: true } },
      },
    }),
    prisma.oltOnuStatus.findMany({
      where: { customerId: { not: null } },
      select: { customerId: true, status: true, rxPower: true, lastOfflineAt: true },
    }),
  ]);

  const names = new Map<string, string>();
  const parentOf = new Map<string, Ref>();
  const children = new Map<string, Ref[]>();
  const link = (child: Ref, parent: Ref | null) => {
    if (!parent) return;
    parentOf.set(key(child.type, child.id), parent);
    const k = key(parent.type, parent.id);
    const arr = children.get(k) ?? [];
    arr.push(child);
    children.set(k, arr);
  };

  olts.forEach((o) => names.set(key('OLT', o.id), o.name));
  otbs.forEach((o) => { names.set(key('OTB', o.id), o.name); link({ type: 'OTB', id: o.id }, o.oltId ? { type: 'OLT', id: o.oltId } : null); });
  jcs.forEach((j) => names.set(key('JOINT_CLOSURE', j.id), j.name));
  odcs.forEach((o) => {
    names.set(key('ODC', o.id), o.name);
    link({ type: 'ODC', id: o.id }, o.otbId ? { type: 'OTB', id: o.otbId } : o.oltId ? { type: 'OLT', id: o.oltId } : null);
  });
  odps.forEach((o) => {
    names.set(key('ODP', o.id), o.name);
    let parent: Ref | null = null;
    if (o.parentOdpId) parent = { type: 'ODP', id: o.parentOdpId };
    else if (o.odcId) parent = { type: 'ODC', id: o.odcId };
    else if (o.upstreamId && o.upstreamType) {
      const map: Record<string, ImpactNodeType> = { OLT: 'OLT', OTB: 'OTB', JC: 'JOINT_CLOSURE', ODC: 'ODC', ODP_PARENT: 'ODP', ODP_SUB_PARENT: 'ODP' };
      const t = map[o.upstreamType];
      if (t) parent = { type: t, id: o.upstreamId };
    } else if (o.oltId) parent = { type: 'OLT', id: o.oltId };
    link({ type: 'ODP', id: o.id }, parent);
  });

  const customersByOdp: Topology['customersByOdp'] = new Map();
  for (const a of assignments) {
    const arr = customersByOdp.get(a.odpId) ?? [];
    arr.push({ portNumber: a.portNumber, distance: a.distance, customer: a.customer });
    customersByOdp.set(a.odpId, arr);
  }
  const onuByCustomer: Topology['onuByCustomer'] = new Map();
  for (const o of onus) if (o.customerId) onuByCustomer.set(o.customerId, { status: o.status, rxPower: o.rxPower, lastOfflineAt: o.lastOfflineAt });

  return {
    names, parentOf, children, customersByOdp, onuByCustomer,
    raw: {
      odps: odps.map((o) => ({ id: o.id, name: o.name, latitude: o.latitude, longitude: o.longitude, portCount: o.portCount, incomingCoreId: o.incomingCoreId })),
      odcs: odcs.map((o) => ({ id: o.id, name: o.name, latitude: o.latitude, longitude: o.longitude, portCount: o.portCount, incomingCoreId: o.incomingCoreId })),
      otbs: otbs.map((o) => ({ id: o.id, name: o.name, latitude: o.latitude, longitude: o.longitude })),
      jcs: jcs.map((j) => ({ id: j.id, name: j.name, latitude: j.latitude, longitude: j.longitude })),
      olts: olts.map((o) => ({ id: o.id, name: o.name, latitude: o.latitude, longitude: o.longitude })),
    },
  };
}

export interface ImpactResult {
  node: { type: ImpactNodeType; id: string; name: string };
  odps: Array<{ id: string; name: string }>;
  odcs: Array<{ id: string; name: string }>;
  customers: Array<{
    id: string; username: string; name: string; phone: string; status: string;
    odpId: string; odpName: string; portNumber: number;
    onuStatus: string | null; rxPower: number | null;
  }>;
  summary: { total: number; active: number; isolated: number; other: number; onuOffline: number };
}

/** Everything downstream of a node: ODCs, ODPs and the customers on their ports. */
export async function computeImpact(type: ImpactNodeType, id: string): Promise<ImpactResult | null> {
  const topo = await loadTopology();
  const rootName = topo.names.get(key(type, id));
  if (!rootName) return null;

  const seen = new Set<string>([key(type, id)]);
  const queue: Array<{ ref: Ref; depth: number }> = [{ ref: { type, id }, depth: 0 }];
  const odps: ImpactResult['odps'] = [];
  const odcs: ImpactResult['odcs'] = [];
  const customers: ImpactResult['customers'] = [];

  const collectCustomers = (odpId: string, odpName: string) => {
    for (const a of topo.customersByOdp.get(odpId) ?? []) {
      const onu = topo.onuByCustomer.get(a.customer.id);
      customers.push({
        id: a.customer.id, username: a.customer.username, name: a.customer.name, phone: a.customer.phone,
        status: a.customer.status, odpId, odpName, portNumber: a.portNumber,
        onuStatus: onu?.status ?? null, rxPower: onu?.rxPower ?? null,
      });
    }
  };

  if (type === 'ODP') collectCustomers(id, rootName);
  while (queue.length) {
    const { ref, depth } = queue.shift()!;
    if (depth >= MAX_DEPTH) continue;
    for (const child of topo.children.get(key(ref.type, ref.id)) ?? []) {
      const k = key(child.type, child.id);
      if (seen.has(k)) continue;
      seen.add(k);
      const name = topo.names.get(k) ?? child.id;
      if (child.type === 'ODP') { odps.push({ id: child.id, name }); collectCustomers(child.id, name); }
      if (child.type === 'ODC') odcs.push({ id: child.id, name });
      queue.push({ ref: child, depth: depth + 1 });
    }
  }

  const active = customers.filter((c) => c.status === 'active').length;
  const isolated = customers.filter((c) => c.status === 'isolated').length;
  return {
    node: { type, id, name: rootName },
    odps, odcs,
    customers: customers.sort((a, b) => a.odpName.localeCompare(b.odpName) || a.portNumber - b.portNumber),
    summary: {
      total: customers.length, active, isolated, other: customers.length - active - isolated,
      onuOffline: customers.filter((c) => c.onuStatus && c.onuStatus !== 'online').length,
    },
  };
}

export type IssueSeverity = 'error' | 'warning' | 'info';
export interface QualityIssue {
  severity: IssueSeverity;
  code: string;
  nodeType: ImpactNodeType | 'CUSTOMER';
  nodeId: string;
  nodeName: string;
  message: string;
}

const noCoord = (lat: number, lng: number) => !Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0);

/** Data quality report for the FTTH records (read-only). */
export async function buildQualityReport(): Promise<{ issues: QualityIssue[]; counts: Record<IssueSeverity, number>; totals: Record<string, number> }> {
  const topo = await loadTopology();
  const issues: QualityIssue[] = [];
  const add = (i: QualityIssue) => issues.push(i);

  // 1. ODP without any upstream, and ODP chains that loop back on themselves.
  for (const o of topo.raw.odps) {
    if (!topo.parentOf.has(key('ODP', o.id))) {
      add({ severity: 'error', code: 'odp_no_upstream', nodeType: 'ODP', nodeId: o.id, nodeName: o.name, message: 'ODP belum terhubung ke ODC, OTB, JC, ODP induk, atau OLT.' });
      continue;
    }
    const seen = new Set<string>([key('ODP', o.id)]);
    let cur = topo.parentOf.get(key('ODP', o.id));
    let depth = 0;
    while (cur && depth++ < MAX_DEPTH) {
      const k = key(cur.type, cur.id);
      if (seen.has(k)) {
        add({ severity: 'error', code: 'odp_loop', nodeType: 'ODP', nodeId: o.id, nodeName: o.name, message: 'Jalur hulu ODP berputar (ODP induk menunjuk kembali ke dirinya).' });
        break;
      }
      seen.add(k);
      cur = topo.parentOf.get(k);
    }
  }

  // 2. A fiber core feeding two nodes.
  const coreUsers = new Map<string, Array<{ type: ImpactNodeType; id: string; name: string }>>();
  for (const o of topo.raw.odcs) if (o.incomingCoreId) coreUsers.set(o.incomingCoreId, [...(coreUsers.get(o.incomingCoreId) ?? []), { type: 'ODC', id: o.id, name: o.name }]);
  for (const o of topo.raw.odps) if (o.incomingCoreId) coreUsers.set(o.incomingCoreId, [...(coreUsers.get(o.incomingCoreId) ?? []), { type: 'ODP', id: o.id, name: o.name }]);
  for (const users of coreUsers.values()) {
    if (users.length < 2) continue;
    const names = users.map((u) => `${u.type} ${u.name}`).join(', ');
    for (const u of users) add({ severity: 'error', code: 'core_shared', nodeType: u.type, nodeId: u.id, nodeName: u.name, message: `Core yang sama dipakai lebih dari satu node: ${names}.` });
  }

  // 3. Ports: duplicate port numbers, numbers beyond the splitter, over capacity.
  for (const o of topo.raw.odps) {
    const list = topo.customersByOdp.get(o.id) ?? [];
    const byPort = new Map<number, number>();
    for (const a of list) byPort.set(a.portNumber, (byPort.get(a.portNumber) ?? 0) + 1);
    for (const [port, n] of byPort) {
      if (n > 1) add({ severity: 'error', code: 'port_duplicate', nodeType: 'ODP', nodeId: o.id, nodeName: o.name, message: `Port ${port} dipakai ${n} pelanggan.` });
      if (o.portCount > 0 && port > o.portCount) add({ severity: 'error', code: 'port_out_of_range', nodeType: 'ODP', nodeId: o.id, nodeName: o.name, message: `Port ${port} melebihi jumlah port ODP (${o.portCount}).` });
    }
    if (o.portCount > 0 && list.length >= o.portCount) add({ severity: 'info', code: 'odp_full', nodeType: 'ODP', nodeId: o.id, nodeName: o.name, message: `Port penuh (${list.length}/${o.portCount}); pelanggan baru perlu ODP lain.` });
  }

  // 4. ODC with more ODPs than ports.
  for (const o of topo.raw.odcs) {
    const odpCount = (topo.children.get(key('ODC', o.id)) ?? []).filter((c) => c.type === 'ODP').length;
    if (o.portCount > 0 && odpCount > o.portCount) add({ severity: 'warning', code: 'odc_over_ports', nodeType: 'ODC', nodeId: o.id, nodeName: o.name, message: `${odpCount} ODP terhubung, padahal ODC hanya ${o.portCount} port.` });
  }

  // 5. Coordinates.
  const coordSets: Array<[ImpactNodeType, Array<{ id: string; name: string; latitude: number; longitude: number }>]> = [
    ['OLT', topo.raw.olts], ['OTB', topo.raw.otbs], ['JOINT_CLOSURE', topo.raw.jcs], ['ODC', topo.raw.odcs], ['ODP', topo.raw.odps],
  ];
  for (const [type, list] of coordSets) {
    for (const n of list) if (noCoord(n.latitude, n.longitude)) add({ severity: 'warning', code: 'no_coordinates', nodeType: type, nodeId: n.id, nodeName: n.name, message: 'Koordinat belum diisi atau 0,0.' });
  }

  // 6. Customers on a port without GPS.
  for (const list of topo.customersByOdp.values()) {
    for (const a of list) {
      const c = a.customer;
      if (c.latitude == null || c.longitude == null) add({ severity: 'info', code: 'customer_no_gps', nodeType: 'CUSTOMER', nodeId: c.id, nodeName: c.name || c.username, message: 'Pelanggan di ODP belum punya koordinat GPS.' });
    }
  }

  const order: Record<IssueSeverity, number> = { error: 0, warning: 1, info: 2 };
  issues.sort((a, b) => order[a.severity] - order[b.severity] || a.code.localeCompare(b.code) || a.nodeName.localeCompare(b.nodeName));
  const counts = { error: 0, warning: 0, info: 0 } as Record<IssueSeverity, number>;
  issues.forEach((i) => { counts[i.severity]++; });
  return {
    issues, counts,
    totals: {
      olt: topo.raw.olts.length, otb: topo.raw.otbs.length, jc: topo.raw.jcs.length, odc: topo.raw.odcs.length, odp: topo.raw.odps.length,
      customers: [...topo.customersByOdp.values()].reduce((s, l) => s + l.length, 0),
    },
  };
}
