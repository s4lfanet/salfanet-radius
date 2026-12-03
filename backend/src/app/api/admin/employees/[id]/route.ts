import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian, isEmployeeType, parseDateOnly } from '@/server/services/kepegawaian.service';

// PATCH - update a profile. A profile is never deleted: leaving the company
// sets isActive=false (and leftAt) so attendance and payroll history stay.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const { id } = await params;
    const body = await req.json();

    const existing = await prisma.employee.findUnique({ where: { id } });
    if (!existing) return NextResponse.json({ error: 'Karyawan tidak ditemukan' }, { status: 404 });

    const data: Record<string, unknown> = {};

    if (body.employeeType !== undefined) {
      if (!isEmployeeType(body.employeeType)) {
        return NextResponse.json({ error: 'Jenis karyawan tidak valid' }, { status: 400 });
      }
      data.employeeType = body.employeeType;
    }
    if (body.employeeCode !== undefined) {
      data.employeeCode = body.employeeCode ? String(body.employeeCode).trim().slice(0, 50) : null;
    }
    if (body.position !== undefined) {
      data.position = body.position ? String(body.position).trim().slice(0, 100) : null;
    }
    if (body.notes !== undefined) {
      data.notes = body.notes ? String(body.notes).slice(0, 2000) : null;
    }
    if (body.joinDate !== undefined) {
      if (body.joinDate === null || body.joinDate === '') {
        data.joinDate = null;
      } else {
        const d = parseDateOnly(body.joinDate);
        if (!d) return NextResponse.json({ error: 'Tanggal masuk tidak valid' }, { status: 400 });
        data.joinDate = d;
      }
    }
    if (body.supervisorId !== undefined) {
      if (!body.supervisorId) {
        data.supervisorId = null;
      } else {
        if (String(body.supervisorId) === id) {
          return NextResponse.json({ error: 'Atasan tidak boleh diri sendiri' }, { status: 400 });
        }
        const sup = await prisma.employee.findUnique({ where: { id: String(body.supervisorId) }, select: { id: true } });
        if (!sup) return NextResponse.json({ error: 'Atasan tidak ditemukan' }, { status: 400 });
        data.supervisorId = String(body.supervisorId);
      }
    }
    if (body.defaultShiftId !== undefined) {
      if (!body.defaultShiftId) {
        data.defaultShiftId = null;
      } else {
        const shift = await prisma.workShift.findUnique({ where: { id: String(body.defaultShiftId) }, select: { id: true } });
        if (!shift) return NextResponse.json({ error: 'Shift tidak ditemukan' }, { status: 400 });
        data.defaultShiftId = String(body.defaultShiftId);
      }
    }
    if (body.trackingEnabled !== undefined) data.trackingEnabled = !!body.trackingEnabled;
    if (body.isActive !== undefined) {
      data.isActive = !!body.isActive;
      data.leftAt = body.isActive ? null : new Date();
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'Tidak ada perubahan' }, { status: 400 });
    }

    await prisma.employee.update({ where: { id }, data });

    await auditKepegawaian({
      authCheck,
      req,
      action: 'UPDATE_EMPLOYEE',
      description: `Mengubah profil karyawan ${id}: ${Object.keys(data).join(', ')}`,
      metadata: { employeeId: id, fields: Object.keys(data) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Update employee error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
