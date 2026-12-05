import { NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { buildQualityReport } from '@/server/services/network/topology-health.service';

/** GET /api/network/quality — data quality report for the FTTH records (read-only). */
export async function GET() {
  const authCheck = await requirePermission('network.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const data = await buildQualityReport();
    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Network quality error:', error);
    return NextResponse.json({ success: false, error: 'Gagal membuat laporan kualitas data' }, { status: 500 });
  }
}
