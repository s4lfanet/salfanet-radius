import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { prisma } from '@/server/db/client';
import { ACTIVE_STATUSES } from '@/server/services/network/incident.service';

/** GET /api/network/incidents?state=active|resolved — FTTH incidents, newest first. */
export async function GET(request: NextRequest) {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const state = request.nextUrl.searchParams.get('state') === 'resolved' ? 'resolved' : 'active';
    const incidents = await prisma.networkIncident.findMany({
      where: state === 'active' ? { status: { in: [...ACTIVE_STATUSES] } } : { status: 'resolved' },
      orderBy: { createdAt: 'desc' },
      take: state === 'active' ? 200 : 100,
    });
    return NextResponse.json({ success: true, data: incidents });
  } catch (error) {
    console.error('Incident list error:', error);
    return NextResponse.json({ success: false, error: 'Gagal memuat insiden' }, { status: 500 });
  }
}
