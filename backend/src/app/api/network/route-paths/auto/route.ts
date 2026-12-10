import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';

/**
 * POST /api/network/route-paths/auto — { from: {lat,lng}, to: {lat,lng} }
 * Road-following route between two points from the public OSRM service. Returns
 * the points only; the editor shows them and the admin saves (or discards).
 */
export async function POST(request: NextRequest) {
  const authCheck = await requirePermission('network.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const b = await request.json().catch(() => ({}));
    const n = (v: unknown) => (typeof v === 'number' || typeof v === 'string' ? Number(v) : NaN);
    const fromLat = n(b.from?.lat), fromLng = n(b.from?.lng), toLat = n(b.to?.lat), toLng = n(b.to?.lng);
    const valid = [fromLat, toLat].every((x) => Number.isFinite(x) && Math.abs(x) <= 90) && [fromLng, toLng].every((x) => Number.isFinite(x) && Math.abs(x) <= 180);
    if (!valid) return NextResponse.json({ success: false, error: 'Koordinat tidak valid' }, { status: 400 });

    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { 'User-Agent': 'Salfanet-Radius/1.0' } });
    const json = (await res.json().catch(() => null)) as { code?: string; routes?: { geometry: { coordinates: [number, number][] }; distance: number }[] } | null;
    if (!res.ok || json?.code !== 'Ok' || !json.routes?.length) {
      return NextResponse.json({ success: false, error: 'Rute jalan tidak ditemukan. Gambar jalur secara manual.' }, { status: 502 });
    }
    const route = json.routes[0];
    return NextResponse.json({
      success: true,
      coordinates: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      distance: Math.round(route.distance),
    });
  } catch (error) {
    console.error('Auto route error:', error);
    return NextResponse.json({ success: false, error: 'Server tidak bisa menjangkau layanan rute jalan. Gambar jalur secara manual.' }, { status: 502 });
  }
}
