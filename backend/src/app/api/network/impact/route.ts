import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { computeImpact, type ImpactNodeType } from '@/server/services/network/topology-health.service';

const TYPES: ImpactNodeType[] = ['OLT', 'OTB', 'JOINT_CLOSURE', 'ODC', 'ODP'];

/** GET /api/network/impact?type=ODP&id=... — ODC/ODP/customers that lose service if this node fails. */
export async function GET(request: NextRequest) {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const type = request.nextUrl.searchParams.get('type')?.toUpperCase() as ImpactNodeType | undefined;
    const id = request.nextUrl.searchParams.get('id');
    if (!type || !TYPES.includes(type) || !id) {
      return NextResponse.json({ success: false, error: 'type (OLT, OTB, JOINT_CLOSURE, ODC, ODP) dan id wajib diisi' }, { status: 400 });
    }
    const data = await computeImpact(type, id);
    if (!data) return NextResponse.json({ success: false, error: 'Node tidak ditemukan' }, { status: 404 });
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Network impact error:', error);
    return NextResponse.json({ success: false, error: 'Gagal menghitung dampak' }, { status: 500 });
  }
}
