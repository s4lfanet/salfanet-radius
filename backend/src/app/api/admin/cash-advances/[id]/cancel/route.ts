import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';

/** Cancel a kasbon that has not been handed over yet (REQUESTED or APPROVED). */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const res = await prisma.cashAdvance.updateMany({ where: { id, status: { in: ['REQUESTED', 'APPROVED'] } }, data: { status: 'CANCELLED' } });
    if (res.count === 0) return NextResponse.json({ error: 'Kasbon sudah diserahkan atau statusnya sudah berubah' }, { status: 409 });
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: 'Kasbon dibatalkan', metadata: { advanceId: id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Cancel cash advance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
