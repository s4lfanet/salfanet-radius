import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const period = await prisma.payrollPeriod.findUnique({
      where: { id },
      include: { payslips: { orderBy: { employeeName: 'asc' }, include: { lines: { orderBy: [{ kind: 'asc' }, { createdAt: 'asc' }] } } } },
    });
    if (!period) return NextResponse.json({ error: 'Periode tidak ditemukan' }, { status: 404 });
    return NextResponse.json({ period });
  } catch (error) {
    console.error('Get payroll period error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Only an empty DRAFT period can be deleted. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const period = await prisma.payrollPeriod.findUnique({ where: { id }, include: { _count: { select: { payslips: true } } } });
    if (!period) return NextResponse.json({ error: 'Periode tidak ditemukan' }, { status: 404 });
    if (period.status !== 'DRAFT') return NextResponse.json({ error: 'Periode yang sudah disetujui tidak bisa dihapus' }, { status: 409 });
    if (period._count.payslips > 0) return NextResponse.json({ error: 'Periode sudah berisi slip. Kosongkan lewat hitung ulang atau biarkan sebagai draf' }, { status: 409 });
    await prisma.payrollPeriod.delete({ where: { id } });
    await auditKepegawaian({ authCheck, req, action: 'DELETE', description: `Hapus periode gaji ${period.month}`, metadata: { periodId: id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete payroll period error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
