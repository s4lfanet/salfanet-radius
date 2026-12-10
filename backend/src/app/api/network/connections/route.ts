/**
 * GET /api/network/connections
 *
 * Returns all cable_segments grouped by cable, with resolved coordinates
 * for rendering polylines on the unified map.
 *
 * Groups multiple segments between the same device pair (same cable)
 * into a single connection line for the map.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';

// Color mapping for connection types
const CONNECTION_COLORS: Record<string, string> = {
  'OTB:JOINT_CLOSURE': '#a855f7',      // violet (feeder → JC)
  'JOINT_CLOSURE:JOINT_CLOSURE': '#8b5cf6', // purple (JC → JC branch)
  'JOINT_CLOSURE:ODC': '#06b6d4',      // cyan (JC → ODC)
  'JOINT_CLOSURE:ODP': '#10b981',      // emerald (JC → ODP)
  'ODC:ODP': '#22c55e',                // green (ODC → ODP)
  'ODP:ODP': '#84cc16',                // lime (ODP daisy-chain)
  'OTB:ODC': '#3b82f6',                // blue (OTB → ODC)
  'OLT:OTB': '#6366f1',                // indigo (OLT → OTB)
  'OLT:ODC': '#0ea5e9',                // sky (OLT → ODC)
  'OLT:ODP': '#14b8a6',                // teal (OLT → ODP)
  'DEFAULT': '#6b7280',                // gray fallback
};

export async function GET(request: NextRequest) {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  try {

    const segments = await prisma.cable_segments.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        cableId: true,
        fromDeviceType: true,
        fromDeviceId: true,
        fromPort: true,
        toDeviceType: true,
        toDeviceId: true,
        toPort: true,
        lengthMeters: true,
        cable: {
          select: { id: true, code: true, name: true, tubeCount: true, coresPerTube: true, totalCores: true },
        },
      },
    });

    // Collect all unique device IDs
    const deviceIds = new Set<string>();
    for (const seg of segments) {
      if (seg.fromDeviceId && seg.fromDeviceId !== 'unlinked') deviceIds.add(seg.fromDeviceId);
      if (seg.toDeviceId && seg.toDeviceId !== 'unlinked') deviceIds.add(seg.toDeviceId);
    }

    // Resolve coordinates from the native per-type tables. The legacy
    // `network_nodes` graph table stays empty (every input form writes to the
    // per-type tables), so reading it left every connection without
    // coordinates and no cable line was ever drawn on the unified map.
    const ids = { in: Array.from(deviceIds) };
    const [olts, odcs, odps, otbs, jcs] = await Promise.all([
      prisma.networkOLT.findMany({ where: { id: ids }, select: { id: true, name: true, latitude: true, longitude: true } }),
      prisma.networkODC.findMany({ where: { id: ids }, select: { id: true, name: true, latitude: true, longitude: true } }),
      prisma.networkODP.findMany({ where: { id: ids }, select: { id: true, name: true, latitude: true, longitude: true } }),
      prisma.network_otbs.findMany({ where: { id: ids }, select: { id: true, name: true, code: true, latitude: true, longitude: true } }),
      prisma.network_joint_closures.findMany({ where: { id: ids }, select: { id: true, name: true, code: true, latitude: true, longitude: true } }),
    ]);
    const nodeMap = new Map<string, { name: string; code: string; latitude: number; longitude: number }>();
    for (const n of [...olts, ...odcs, ...odps, ...otbs, ...jcs] as Array<{ id: string; name: string; code?: string; latitude: number; longitude: number }>) {
      nodeMap.set(n.id, { name: n.name, code: n.code ?? n.name, latitude: n.latitude, longitude: n.longitude });
    }

    // Group segments by device pair (fromDeviceId + toDeviceId + cableId)
    const groupMap = new Map<string, {
      cableId: string;
      cable: any;
      fromDeviceType: string;
      fromDeviceId: string;
      toDeviceType: string;
      toDeviceId: string;
      segmentCount: number;
      tubeNumbers: number[];
      lengthMeters: number;
    }>();

    for (const seg of segments) {
      // Skip UNLINKED endpoints
      if (seg.toDeviceId === 'unlinked' || seg.fromDeviceId === 'unlinked') continue;

      const key = `${seg.fromDeviceId}:${seg.toDeviceId}:${seg.cableId}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          cableId: seg.cableId,
          cable: seg.cable,
          fromDeviceType: seg.fromDeviceType,
          fromDeviceId: seg.fromDeviceId,
          toDeviceType: seg.toDeviceType,
          toDeviceId: seg.toDeviceId,
          segmentCount: 0,
          tubeNumbers: [],
          lengthMeters: Number(seg.lengthMeters) || 0,
        });
      }
      const group = groupMap.get(key)!;
      group.segmentCount++;
      if (seg.fromPort) group.tubeNumbers.push(seg.fromPort);
    }

    const connections = [];
    for (const [key, group] of groupMap) {
      const fromNode = nodeMap.get(group.fromDeviceId);
      const toNode = nodeMap.get(group.toDeviceId);
      if (!fromNode || !toNode) continue; // skip if coordinates not found

      const colorKey = `${group.fromDeviceType}:${group.toDeviceType}`;
      const color = CONNECTION_COLORS[colorKey] || CONNECTION_COLORS.DEFAULT;

      connections.push({
        id: key,
        cableId: group.cableId,
        cableName: group.cable?.name ?? group.cableId,
        cableCode: group.cable?.code,
        from: {
          id: group.fromDeviceId,
          type: group.fromDeviceType,
          name: fromNode.name,
          code: fromNode.code,
          lat: Number(fromNode.latitude),
          lng: Number(fromNode.longitude),
        },
        to: {
          id: group.toDeviceId,
          type: group.toDeviceType,
          name: toNode.name,
          code: toNode.code,
          lat: Number(toNode.latitude),
          lng: Number(toNode.longitude),
        },
        segmentCount: group.segmentCount,
        tubeCount: group.cable?.tubeCount ?? group.segmentCount,
        coresPerTube: group.cable?.coresPerTube ?? 12,
        totalCores: group.cable?.totalCores ?? (group.segmentCount * 12),
        lengthMeters: group.lengthMeters,
        color,
      });
    }

    // ── Auto-derived relation lines ────────────────────────────────────────
    // Parent links already stored on the infrastructure records (OTB→OLT,
    // ODC→OTB/OLT, ODP→parent ODP/ODC/OLT) are drawn automatically — no cable
    // segment or manual "connect" step is needed. A pair that already has a
    // real cable segment keeps the cable line instead of a duplicate.
    const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const cabled = new Set(connections.map((c: any) => pairKey(c.from.id, c.to.id)));

    const [allOlts, allOtbs, allOdcs, allOdps] = await Promise.all([
      prisma.networkOLT.findMany({ select: { id: true, name: true, latitude: true, longitude: true } }),
      prisma.network_otbs.findMany({ select: { id: true, name: true, code: true, latitude: true, longitude: true, oltId: true } }),
      prisma.networkODC.findMany({ select: { id: true, name: true, latitude: true, longitude: true, oltId: true, otbId: true } }),
      prisma.networkODP.findMany({ select: { id: true, name: true, latitude: true, longitude: true, oltId: true, odcId: true, parentOdpId: true } }),
    ]);
    type Dev = { id: string; type: string; name: string; code: string; lat: number; lng: number };
    const dev = new Map<string, Dev>();
    for (const o of allOlts) dev.set(o.id, { id: o.id, type: 'OLT', name: o.name, code: o.name, lat: o.latitude, lng: o.longitude });
    for (const o of allOtbs) dev.set(o.id, { id: o.id, type: 'OTB', name: o.name, code: o.code, lat: o.latitude, lng: o.longitude });
    for (const o of allOdcs) dev.set(o.id, { id: o.id, type: 'ODC', name: o.name, code: o.name, lat: o.latitude, lng: o.longitude });
    for (const o of allOdps) dev.set(o.id, { id: o.id, type: 'ODP', name: o.name, code: o.name, lat: o.latitude, lng: o.longitude });

    const relations: Array<[string, string]> = []; // [parentId, childId]
    for (const o of allOtbs) if (o.oltId) relations.push([o.oltId, o.id]);
    for (const o of allOdcs) {
      const parent = o.otbId || o.oltId;
      if (parent) relations.push([parent, o.id]);
    }
    for (const o of allOdps) {
      const parent = o.parentOdpId || o.odcId || o.oltId;
      if (parent) relations.push([parent, o.id]);
    }

    for (const [parentId, childId] of relations) {
      const from = dev.get(parentId);
      const to = dev.get(childId);
      if (!from || !to || cabled.has(pairKey(parentId, childId))) continue;
      connections.push({
        id: `rel:${parentId}:${childId}`,
        cableId: '',
        cableName: 'Relasi otomatis',
        cableCode: undefined,
        from: { id: from.id, type: from.type, name: from.name, code: from.code, lat: Number(from.lat), lng: Number(from.lng) },
        to: { id: to.id, type: to.type, name: to.name, code: to.code, lat: Number(to.lat), lng: Number(to.lng) },
        segmentCount: 0,
        tubeCount: 0,
        coresPerTube: 0,
        totalCores: 0,
        lengthMeters: 0,
        color: CONNECTION_COLORS[`${from.type}:${to.type}`] || CONNECTION_COLORS.DEFAULT,
        derived: true,
      });
    }

    // ── ODP → customer lines (opt-in: thousands of short lines) ───────────
    if (request.nextUrl.searchParams.get('customers') === '1') {
      const assignments = await prisma.odpCustomerAssignment.findMany({
        where: { customer: { latitude: { not: null }, longitude: { not: null } } },
        select: { odpId: true, portNumber: true, customer: { select: { id: true, name: true, username: true, latitude: true, longitude: true } } },
      });
      for (const a of assignments) {
        const from = dev.get(a.odpId);
        if (!from || a.customer.latitude == null || a.customer.longitude == null) continue;
        connections.push({
          id: `rel:${a.odpId}:${a.customer.id}`,
          cableId: '',
          cableName: 'Drop pelanggan',
          cableCode: undefined,
          from: { id: from.id, type: 'ODP', name: from.name, code: from.code, lat: Number(from.lat), lng: Number(from.lng) },
          to: { id: a.customer.id, type: 'CUSTOMER', name: a.customer.name || a.customer.username, code: a.customer.username, lat: a.customer.latitude, lng: a.customer.longitude },
          segmentCount: 0,
          tubeCount: 0,
          coresPerTube: 0,
          totalCores: 0,
          lengthMeters: 0,
          color: '#f59e0b',
          derived: true,
        });
      }
    }

    // ── Drawn routes: a saved route replaces the straight line of its pair ─
    const routes = await prisma.networkRoutePath.findMany({ select: { fromId: true, toId: true, coordinates: true, pathType: true } });
    const routeByPair = new Map<string, { coordinates: [number, number][]; fromId: string; pathType: string }>();
    for (const r of routes) {
      if (Array.isArray(r.coordinates)) routeByPair.set(pairKey(r.fromId, r.toId), { coordinates: r.coordinates as [number, number][], fromId: r.fromId, pathType: r.pathType });
    }
    for (const c of connections as any[]) {
      const r = routeByPair.get(pairKey(c.from.id, c.to.id));
      if (!r) continue;
      c.path = r.fromId === c.from.id ? r.coordinates : [...r.coordinates].reverse();
      c.pathType = r.pathType;
    }

    return NextResponse.json({ connections });
  } catch (error: any) {
    console.error('[CONNECTIONS_GET]', error);
    return NextResponse.json({ error: 'Failed to fetch connections', details: error.message }, { status: 500 });
  }
}

/**
 * DELETE /api/network/connections?from=xxx&to=xxx
 * Deletes all cable_segments between two devices (and optionally the cable if orphaned)
 */
export async function DELETE(request: NextRequest) {
  const authCheck = await requirePermission('network.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {

    const url = new URL(request.url);
    const fromId = url.searchParams.get('from');
    const toId = url.searchParams.get('to');

    if (!fromId || !toId) {
      return NextResponse.json({ error: 'from and to query params are required' }, { status: 400 });
    }

    // Find all segments between these two devices (both directions)
    const segments = await prisma.cable_segments.findMany({
      where: {
        OR: [
          { fromDeviceId: fromId, toDeviceId: toId },
          { fromDeviceId: toId, toDeviceId: fromId },
        ],
      },
      select: { id: true, cableId: true },
    });

    if (segments.length === 0) {
      return NextResponse.json({ error: 'No connection found between these devices' }, { status: 404 });
    }

    const ids = segments.map((s: any) => s.id);
    await prisma.cable_segments.deleteMany({ where: { id: { in: ids } } });

    // Check if any cables are now orphaned (no segments left) and clean up
    const cableIds = [...new Set(segments.map((s: any) => s.cableId))];
    for (const cableId of cableIds) {
      const remaining = await prisma.cable_segments.count({ where: { cableId } });
      if (remaining === 0) {
        await prisma.fiber_tubes.deleteMany({ where: { cableId } });
        await prisma.fiber_cables.delete({ where: { id: String(cableId) } }).catch(() => {});
      }
    }

    return NextResponse.json({
      success: true,
      deleted: segments.length,
      message: `Deleted ${segments.length} segment(s) between the devices`,
    });
  } catch (error: any) {
    console.error('[CONNECTIONS_DELETE]', error);
    return NextResponse.json({ error: 'Failed to delete connection', details: error.message }, { status: 500 });
  }
}
