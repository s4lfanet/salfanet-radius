import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';
import { rupiah } from '@/server/services/payroll.service';

/** Record a repayment made outside payroll (cash). Settles the kasbon when nothing is owed. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const body = await req.json();
    const amount = rupiah(body.amount);
    if (amount === null || amount < 1) return NextResponse.json({ error: 'Jumlah harus bilangan bulat lebih dari 0' }, { status: 400 });
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 255) : null;
    const user = authCheck.session.user as { username?: string } | undefined;

    const result = await prisma.$transaction(async (tx) => {
      const adv = await tx.cashAdvance.findUnique({ where: { id } });
      if (!adv || adv.status !== 'DISBURSED') return { error: 'Hanya kasbon yang sudah diserahkan dan belum lunas yang bisa dibayar' as const };
      if (amount > adv.amount - adv.repaidAmount) return { error: 'Jumlah melebihi sisa kasbon' as const };
      // The row only moves if it still holds the value read above, so two writers cannot both add.
      const upd = await tx.cashAdvance.updateMany({
        where: { id, status: 'DISBURSED', repaidAmount: adv.repaidAmount },
        data: { repaidAmount: adv.repaidAmount + amount, ...(adv.repaidAmount + amount >= adv.amount ? { status: 'SETTLED', settledAt: new Date() } : {}) },
      });
      if (upd.count === 0) return { error: 'Data berubah saat diproses. Muat ulang dan coba lagi' as const };
      await tx.cashAdvanceRepayment.create({ data: { advanceId: id, amount, source: 'MANUAL', note, createdBy: user?.username || authCheck.userId } });
      return { ok: true as const };
    });
    if ('error' in result) return NextResponse.json({ error: result.error }, { status: 409 });
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: 'Catat pembayaran kasbon manual', metadata: { advanceId: id, amount, note } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Repay cash advance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
