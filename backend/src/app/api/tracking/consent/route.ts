import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { employeeFromRequest } from '@/server/services/attendance.service';
import { CONSENT_VERSION } from '@/server/services/tracking.service';

export const dynamic = 'force-dynamic';

/** Employee grants (POST) or withdraws (DELETE) consent to location tracking during shifts. */
export async function POST(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat' }, { status: 404 });
    if (!employee.trackingEnabled) {
      return NextResponse.json({ success: false, error: 'Pelacakan belum diaktifkan untuk Anda. Hubungi admin' }, { status: 409 });
    }
    const body = await req.json().catch(() => ({}));
    const existing = await prisma.trackingConsent.findFirst({
      where: { employeeId: employee.id, revokedAt: null, version: CONSENT_VERSION },
    });
    if (!existing) {
      await prisma.trackingConsent.create({
        data: {
          employeeId: employee.id,
          version: CONSENT_VERSION,
          deviceInfo: typeof body.deviceInfo === 'string' ? body.deviceInfo.slice(0, 255) : null,
        },
      });
    }
    return NextResponse.json({ success: true, version: CONSENT_VERSION });
  } catch (error) {
    console.error('Tracking consent error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat' }, { status: 404 });
    await prisma.trackingConsent.updateMany({
      where: { employeeId: employee.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Tracking consent revoke error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
