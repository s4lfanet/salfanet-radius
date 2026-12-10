import 'server-only';
import { prisma } from '@/server/db/client';
import { ATTENUATION_CONSTANTS, getSplitterLoss } from '@/lib/network/fiber-core-types';
import { pathLength } from './route-length';

export interface BudgetItem { kind: 'cable' | 'connector' | 'splitter'; label: string; db: number; assumed: boolean }
export interface LossBudget {
  customer: { id: string; name: string; username: string };
  odp: { id: string; name: string };
  items: BudgetItem[];
  totalDb: number;
  assumedCount: number;
  missing: string[];
  oltTxDbm: number;
  expectedRxDbm: number;
  measuredRxDbm: number | null;
  deltaDb: number | null;
  toleranceDb: number;
  verdict: 'ok' | 'worse' | 'better' | 'incomplete' | 'unknown';
}

const TOLERANCE_DB = 3;
const ROAD_FACTOR = 1.3;
const MAX_DEPTH = 25;
const FIBER_DB_PER_M = ATTENUATION_CONSTANTS.FIBER_LOSS_PER_KM / 1000;

const haversineMeters = (a: [number, number], b: [number, number]) => pathLength([a, b]);

interface Node { type: 'OLT' | 'OTB' | 'ODC' | 'ODP'; id: string; name: string; lat: number; lng: number; splitterDb: number | null; splitterLabel: string; splitterAssumed: boolean }

/**
 * Expected RX of one customer's ONU: OLT TX minus cable, connectors and splitters along
 * OLT → OTB → ODC → ODP → drop, compared with the RX the OLT last measured. Values the data does
 * not give (cable length, splitter) fall back to typical numbers and are marked assumed.
 * Read-only; nothing here talks to a device.
 */
export async function buildLossBudget(customerId: string): Promise<LossBudget | null> {
  const a = await prisma.odpCustomerAssignment.findUnique({
    where: { customerId },
    select: {
      distance: true,
      customer: { select: { id: true, name: true, username: true, latitude: true, longitude: true } },
      odp: true,
    },
  });
  if (!a) return null;

  const [onu, segments, routes] = await Promise.all([
    prisma.oltOnuStatus.findFirst({ where: { customerId }, select: { rxPower: true, status: true } }),
    prisma.cable_segments.findMany({ where: { status: 'ACTIVE' }, select: { fromDeviceId: true, toDeviceId: true, lengthMeters: true } }),
    prisma.networkRoutePath.findMany({ select: { fromId: true, toId: true, coordinates: true } }),
  ]);

  const odpNode = (o: { id: string; name: string; latitude: number; longitude: number; splitterRatio: string; fbtRatioType: string; fbtTapLoss: unknown; fbtThroughLoss: unknown }, through: boolean): Node => {
    const uneven = o.fbtRatioType === 'uneven';
    const stored = through ? o.fbtThroughLoss : o.fbtTapLoss;
    const fixed = uneven && stored != null ? Number(stored) : null;
    const typical = getSplitterLoss(o.splitterRatio);
    return {
      type: 'ODP', id: o.id, name: o.name, lat: o.latitude, lng: o.longitude,
      splitterDb: fixed ?? (typical || null),
      splitterLabel: o.splitterRatio,
      splitterAssumed: fixed == null,
    };
  };

  // Walk up: ODP → parent ODP … → ODC → OTB → OLT
  const chain: Node[] = [];
  let odp = a.odp;
  chain.unshift(odpNode(odp, false));
  for (let d = 0; d < MAX_DEPTH && odp.parentOdpId; d++) {
    const parent = await prisma.networkODP.findUnique({ where: { id: odp.parentOdpId } });
    if (!parent) break;
    chain.unshift(odpNode(parent, true)); // a cascade is passed through the parent's feeding port
    odp = parent;
  }
  const top = odp;
  let oltId = top.oltId;
  let otbId: string | null = null;
  if (top.odcId) {
    const odc = await prisma.networkODC.findUnique({ where: { id: top.odcId } });
    if (odc) {
      const cfg = (odc.splitterConfig ?? {}) as { ratio?: string; outputLoss?: number };
      const db = typeof cfg.outputLoss === 'number' ? cfg.outputLoss : cfg.ratio ? getSplitterLoss(cfg.ratio) || null : null;
      chain.unshift({ type: 'ODC', id: odc.id, name: odc.name, lat: odc.latitude, lng: odc.longitude, splitterDb: db, splitterLabel: cfg.ratio ?? '', splitterAssumed: typeof cfg.outputLoss !== 'number' });
      oltId = odc.oltId;
      otbId = odc.otbId;
    }
  }
  if (otbId) {
    const otb = await prisma.network_otbs.findUnique({ where: { id: otbId } });
    if (otb) {
      const db = otb.hasSplitter && otb.splitterRatio ? getSplitterLoss(otb.splitterRatio) || null : null;
      chain.unshift({ type: 'OTB', id: otb.id, name: otb.name, lat: otb.latitude, lng: otb.longitude, splitterDb: db, splitterLabel: otb.splitterRatio ?? '', splitterAssumed: true });
      oltId = oltId ?? otb.oltId;
    }
  }
  const olt = oltId ? await prisma.networkOLT.findUnique({ where: { id: oltId }, select: { id: true, name: true, latitude: true, longitude: true } }) : null;
  if (olt) chain.unshift({ type: 'OLT', id: olt.id, name: olt.name, lat: olt.latitude, lng: olt.longitude, splitterDb: null, splitterLabel: '', splitterAssumed: false });

  const items: BudgetItem[] = [];
  const missing: string[] = [];
  const add = (kind: BudgetItem['kind'], label: string, db: number, assumed = false) => items.push({ kind, label, db: Math.round(db * 100) / 100, assumed });

  if (chain[0]?.type !== 'OLT') missing.push('Jalur belum lengkap sampai OLT, total redaman hanya sebagian');
  add('connector', 'Konektor OLT/ODF', ATTENUATION_CONSTANTS.CONNECTOR_LOSS, true);

  const segMeters = new Map<string, number>();
  for (const s of segments) {
    const m = Number(s.lengthMeters) || 0;
    if (m > 0) { segMeters.set(`${s.fromDeviceId}|${s.toDeviceId}`, m); segMeters.set(`${s.toDeviceId}|${s.fromDeviceId}`, m); }
  }
  const routeMeters = new Map<string, number>();
  for (const r of routes) {
    if (Array.isArray(r.coordinates)) { const m = pathLength(r.coordinates as [number, number][]); routeMeters.set(`${r.fromId}|${r.toId}`, m); routeMeters.set(`${r.toId}|${r.fromId}`, m); }
  }

  for (let i = 1; i < chain.length; i++) {
    const p = chain[i - 1], n = chain[i];
    const key = `${p.id}|${n.id}`;
    const known = segMeters.get(key) ?? routeMeters.get(key);
    const meters = known ?? haversineMeters([p.lat, p.lng], [n.lat, n.lng]) * ROAD_FACTOR;
    add('cable', `Kabel ${p.name} ke ${n.name} (${Math.round(meters)} m)`, meters * FIBER_DB_PER_M, known == null);
    if (known == null) missing.push(`Panjang kabel ke ${n.name} diperkirakan dari jarak peta`);
    if (n.type === 'ODC' || n.type === 'ODP') add('connector', `Konektor ${n.name}`, ATTENUATION_CONSTANTS.CONNECTOR_LOSS, true);
    if (n.type !== 'OLT') {
      if (n.splitterDb != null) add('splitter', `Splitter ${n.name}${n.splitterLabel ? ` (${n.splitterLabel})` : ''}`, n.splitterDb, n.splitterAssumed);
      else if (n.type !== 'OTB') missing.push(`Splitter ${n.name} belum diisi`);
    }
  }

  const c = a.customer;
  let dropMeters = a.distance != null ? a.distance * 1000 : null;
  const dropAssumed = dropMeters == null;
  if (dropMeters == null && c.latitude != null && c.longitude != null) dropMeters = haversineMeters([a.odp.latitude, a.odp.longitude], [c.latitude, c.longitude]) * ROAD_FACTOR;
  if (dropMeters != null) add('cable', `Kabel drop ke pelanggan (${Math.round(dropMeters)} m)`, dropMeters * FIBER_DB_PER_M, dropAssumed);
  else missing.push('Jarak kabel drop pelanggan belum diisi');
  if (dropAssumed && dropMeters != null) missing.push('Jarak kabel drop diperkirakan dari koordinat pelanggan');
  add('connector', 'Konektor ONU', ATTENUATION_CONSTANTS.CONNECTOR_LOSS, true);

  const totalDb = Math.round(items.reduce((s, i) => s + i.db, 0) * 100) / 100;
  const oltTx = ATTENUATION_CONSTANTS.OLT_TX_POWER;
  const expected = Math.round((oltTx - totalDb) * 100) / 100;
  const online = onu?.status === 'online' && onu.rxPower != null;
  const measured = online ? onu!.rxPower : null;
  const unreliable = missing.some((m) => m.startsWith('Splitter') || m.startsWith('Jalur belum'));
  let verdict: LossBudget['verdict'] = 'unknown';
  let delta: number | null = null;
  if (measured != null) {
    delta = Math.round((expected - measured) * 100) / 100;
    verdict = unreliable ? 'incomplete' : delta > TOLERANCE_DB ? 'worse' : delta < -TOLERANCE_DB ? 'better' : 'ok';
  }

  return {
    customer: { id: c.id, name: c.name, username: c.username },
    odp: { id: a.odp.id, name: a.odp.name },
    items, totalDb, assumedCount: items.filter((i) => i.assumed).length, missing,
    oltTxDbm: oltTx, expectedRxDbm: expected, measuredRxDbm: measured, deltaDb: delta, toleranceDb: TOLERANCE_DB, verdict,
  };
}
