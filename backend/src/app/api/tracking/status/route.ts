import { NextRequest, NextResponse } from 'next/server';
import { employeeFromRequest } from '@/server/services/attendance.service';
import { trackingState } from '@/server/services/tracking.service';

export const dynamic = 'force-dynamic';

/** Should this phone be sending location points right now, and if not, why. */
export async function GET(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat' }, { status: 404 });
    return NextResponse.json({ success: true, ...(await trackingState(employee)) });
  } catch (error) {
    console.error('Tracking status error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
