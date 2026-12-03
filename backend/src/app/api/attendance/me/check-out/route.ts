import { NextRequest, NextResponse } from 'next/server';
import { AttendanceError, checkOut, employeeFromRequest } from '@/server/services/attendance.service';
import { toDateOnlyString } from '@/server/services/kepegawaian.service';

export const dynamic = 'force-dynamic';

// multipart/form-data: lat, lng, accuracy, mock (1/true when the phone flags a mock location), photo
export async function POST(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) {
      return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat. Hubungi admin' }, { status: 404 });
    }
    const attendance = await checkOut(employee, req);
    return NextResponse.json({ success: true, attendance: { ...attendance, workDate: toDateOnlyString(attendance.workDate) } });
  } catch (error) {
    if (error instanceof AttendanceError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    console.error('Attendance check-out error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
