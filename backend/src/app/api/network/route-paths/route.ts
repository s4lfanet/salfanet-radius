import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';

const MAX_POINTS = 3000;
const TYPES = new Set(['OLT', 'OTB', 'JOINT_CLOSURE', 'ODC', 'ODP', 'CUSTOMER']);

function parseCoordinates(value: unknown): [number, number][] | null {
  if (!Array.isArray(value) || value.length < 2 || value.length > MAX_POINTS) return null;
  const out: [number, number][] = [];
  for (const p of value) {
    if (!Array.isArray(p) || p.length < 2) return null;
    const lat = Number(p[0]);
    const lng = Number(p[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
    out.push([Math.round(lat * 1e6) / 1e6, Math.round(lng * 1e6) / 1e6]);
  }
  return out;
}

/** PUT /api/network/route-paths — { fromType, fromId, toType, toId, coordinates: [[lat,lng],…], pathType? } saves the drawn route of one link. */
export async function PUT(request: NextRequest) {
  const authCheck = await requirePermission('network.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const b = await request.json().catch(() => ({}));
    const coordinates = parseCoordinates(b.coordinates);
    const ok = (t: unknown, id: unknown) => typeof t === 'string' && TYPES.has(t) && typeof id === 'string' && id.length > 0 && id.length <= 64;
    if (!coordinates || !ok(b.fromType, b.fromId) || !ok(b.toType, b.toId) || b.fromId === b.toId) {
      return NextResponse.json({ success: false, error: 'Titik asal, tujuan, dan minimal dua koordinat wajib valid' }, { status: 400 });
    }
    // One route per pair, whichever end it was drawn from.
    const existing = await prisma.networkRoutePath.findFirst({
      where: { OR: [{ fromId: b.fromId, toId: b.toId }, { fromId: b.toId, toId: b.fromId }] },
      select: { id: true },
    });
    const data = {
      fromType: b.fromType, fromId: b.fromId, toType: b.toType, toId: b.toId,
      coordinates, pathType: b.pathType === 'auto' ? 'auto' : 'manual',
    };
    if (existing) await prisma.networkRoutePath.update({ where: { id: existing.id }, data });
    else await prisma.networkRoutePath.create({ data });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Route path save error:', error);
    return NextResponse.json({ success: false, error: 'Gagal menyimpan jalur' }, { status: 500 });
  }
}

/** DELETE /api/network/route-paths?from=…&to=… — back to a straight line. */
export async function DELETE(request: NextRequest) {
  const authCheck = await requirePermission('network.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const from = request.nextUrl.searchParams.get('from');
    const to = request.nextUrl.searchParams.get('to');
    if (!from || !to) return NextResponse.json({ success: false, error: 'from dan to wajib diisi' }, { status: 400 });
    await prisma.networkRoutePath.deleteMany({ where: { OR: [{ fromId: from, toId: to }, { fromId: to, toId: from }] } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Route path delete error:', error);
    return NextResponse.json({ success: false, error: 'Gagal menghapus jalur' }, { status: 500 });
  }
}
