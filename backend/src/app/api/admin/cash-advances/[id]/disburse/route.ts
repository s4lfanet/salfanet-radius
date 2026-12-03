import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';

/** APPROVED -> DISBURSED: records that the money was handed over outside the app. Cicilan starts from the next payroll. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.approve');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const res = await prisma.cashAdvance.updateMany({ where: { id, status: 'APPROVED' }, data: { status: 'DISBURSED', disbursedAt: new Date() } });
    if (res.count === 0) return NextResponse.json({ error: 'Kasbon belum disetujui atau statusnya sudah berubah' }, { status: 409 });
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: 'Kasbon ditandai sudah diserahkan', metadata: { advanceId: id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Disburse cash advance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
