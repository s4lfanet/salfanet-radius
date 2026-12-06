import { NextRequest, NextResponse } from 'next/server';
import { AttendanceError, employeeFromRequest, enrollFace } from '@/server/services/attendance.service';

export const dynamic = 'force-dynamic';

// multipart/form-data: photo (selfie taken live with the phone camera). One time per employee.
export async function POST(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) {
      return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat. Hubungi admin' }, { status: 404 });
    }
    const photo = await enrollFace(employee, req);
    return NextResponse.json({ success: true, face: { enrolled: true, photo } });
  } catch (error) {
    if (error instanceof AttendanceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error('Face enroll error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
