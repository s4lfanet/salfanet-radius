import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';

// DELETE - reset the reference face photo so the employee can register a new one in the app.
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const { id } = await params;
    const existing = await prisma.employee.findUnique({ where: { id }, select: { id: true, faceRefPhoto: true } });
    if (!existing) return NextResponse.json({ error: 'Karyawan tidak ditemukan' }, { status: 404 });
    if (!existing.faceRefPhoto) return NextResponse.json({ error: 'Foto wajah belum didaftarkan' }, { status: 409 });

    await prisma.employee.update({ where: { id }, data: { faceRefPhoto: null, faceRefAt: null } });
    await auditKepegawaian({
      authCheck,
      req,
      action: 'UPDATE_EMPLOYEE',
      description: 'Foto wajah karyawan direset',
      metadata: { employeeId: id },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Reset face error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
