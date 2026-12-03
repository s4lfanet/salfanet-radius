import { NextRequest, NextResponse } from 'next/server';
import { employeeFromRequest } from '@/server/services/attendance.service';
import { parsePoints, storePoints, trackingState } from '@/server/services/tracking.service';

export const dynamic = 'force-dynamic';

/**
 * Batch of location points from the phone: { points: [{ lat, lng, accuracy, speed, battery, mock, recordedAt }] }.
 * Kept only while tracking is active (consent, open shift, not on break); otherwise nothing is stored
 * and the answer says why, so the phone can stop.
 */
export async function POST(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat' }, { status: 404 });
    const body = await req.json().catch(() => null);
    const state = await trackingState(employee);
    if (!state.active || !state.attendanceId) {
      return NextResponse.json({ success: true, accepted: 0, trackingActive: false, reason: state.reason });
    }
    const accepted = await storePoints(employee.id, state.attendanceId, parsePoints(body?.points));
    return NextResponse.json({ success: true, accepted, trackingActive: true, reason: null });
  } catch (error) {
    console.error('Tracking ping error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
