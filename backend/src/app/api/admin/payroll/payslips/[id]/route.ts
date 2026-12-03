import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';
import { rupiah, totals } from '@/server/services/payroll.service';

async function draftSlip(id: string) {
  const slip = await prisma.payslip.findUnique({ where: { id }, include: { period: { select: { status: true, month: true } } } });
  if (!slip) return { error: NextResponse.json({ error: 'Slip tidak ditemukan' }, { status: 404 }) };
  if (slip.period.status !== 'DRAFT') return { error: NextResponse.json({ error: 'Periode sudah disetujui dan terkunci' }, { status: 409 }) };
  return { slip };
}

async function recompute(payslipId: string) {
  const lines = await prisma.payslipLine.findMany({ where: { payslipId }, select: { kind: true, amount: true } });
  await prisma.payslip.update({ where: { id: payslipId }, data: totals(lines as { kind: 'EARNING' | 'DEDUCTION'; amount: number }[]) });
}

/** Add a manual line (bonus, correction, other deduction) to a slip in a DRAFT period. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const body = await req.json();
    const kind = body.kind === 'DEDUCTION' ? 'DEDUCTION' : body.kind === 'EARNING' ? 'EARNING' : null;
    const label = typeof body.label === 'string' ? body.label.trim().slice(0, 120) : '';
    const amount = rupiah(body.amount);
    if (!kind || !label || amount === null || amount === 0) return NextResponse.json({ error: 'Jenis, keterangan, dan jumlah (lebih dari 0) wajib diisi' }, { status: 400 });
    const { slip, error } = await draftSlip(id);
    if (error) return error;
    await prisma.payslipLine.create({ data: { payslipId: id, kind, code: 'MANUAL', label, amount } });
    await recompute(id);
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: `Tambah baris manual slip ${slip!.employeeName} (${slip!.period.month})`, metadata: { payslipId: id, kind, label, amount } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Add payslip line error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Remove a manual line: ?lineId=... Calculated lines are rebuilt by recalculating, not deleted by hand. */
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const lineId = req.nextUrl.searchParams.get('lineId');
    if (!lineId) return NextResponse.json({ error: 'lineId wajib diisi' }, { status: 400 });
    const { slip, error } = await draftSlip(id);
    if (error) return error;
    const res = await prisma.payslipLine.deleteMany({ where: { id: lineId, payslipId: id, code: 'MANUAL' } });
    if (res.count === 0) return NextResponse.json({ error: 'Baris manual tidak ditemukan' }, { status: 404 });
    await recompute(id);
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: `Hapus baris manual slip ${slip!.employeeName} (${slip!.period.month})`, metadata: { payslipId: id, lineId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Delete payslip line error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
