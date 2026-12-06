import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { currentState, employeeFromRequest } from '@/server/services/attendance.service';
import { toDateOnlyString } from '@/server/services/kepegawaian.service';

export const dynamic = 'force-dynamic';

/** Today's attendance state and the last 14 records of the signed-in technician or collector. */
export async function GET(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) {
      return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat. Hubungi admin' }, { status: 404 });
    }
    const state = await currentState(employee);
    const history = await prisma.attendance.findMany({
      where: { employeeId: employee.id },
      orderBy: { workDate: 'desc' },
      take: 14,
    });
    const shift = state.assignment?.shift;
    // While on duty the phone needs the running shift's rules (selfie at check-out) and whether a break is open.
    const runningShift = state.attendance?.shiftId
      ? await prisma.workShift.findUnique({ where: { id: state.attendance.shiftId }, select: { requirePhoto: true, requireGeofence: true, isOnCall: true, workLocation: { select: { name: true, latitude: true, longitude: true, radiusMeters: true } } } })
      : null;
    const onBreak = state.phase === 'IN' && state.attendance
      ? !!(await prisma.attendanceBreak.findFirst({ where: { attendanceId: state.attendance.id, endedAt: null }, select: { id: true } }))
      : false;
    return NextResponse.json({
      success: true,
      employee: { id: employee.id, type: employee.employeeType, trackingEnabled: employee.trackingEnabled },
      face: { enrolled: !!employee.faceRefPhoto, photo: employee.faceRefPhoto },
      phase: state.phase,
      current: state.attendance,
      currentShift: runningShift,
      onBreak,
      shift: shift
        ? {
            id: shift.id,
            name: shift.name,
            start: state.assignment!.start,
            end: state.assignment!.end,
            requirePhoto: shift.requirePhoto,
            // Setiap karyawan wajib di dalam radius bila shift punya lokasi kerja.
            requireGeofence: !!shift.workLocation,
            isOnCall: shift.isOnCall,
            location: shift.workLocation
              ? { name: shift.workLocation.name, latitude: shift.workLocation.latitude, longitude: shift.workLocation.longitude, radiusMeters: shift.workLocation.radiusMeters }
              : null,
          }
        : null,
      workDate: state.assignment ? toDateOnlyString(state.assignment.workDate) : null,
      history: history.map((h) => ({ ...h, workDate: toDateOnlyString(h.workDate) })),
    });
  } catch (error) {
    console.error('Attendance me error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
