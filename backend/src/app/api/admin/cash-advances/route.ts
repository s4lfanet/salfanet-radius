import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';
import { AdvanceError, createAdvance } from '@/server/services/cash-advance.service';

export async function GET(req: NextRequest) {
  const authCheck = await requirePermission('payroll.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const status = req.nextUrl.searchParams.get('status') || undefined;
    const advances = await prisma.cashAdvance.findMany({
      where: status ? { status } : {},
      orderBy: { requestedAt: 'desc' },
      take: 500,
      include: { repayments: { orderBy: { paidAt: 'asc' } } },
    });
    return NextResponse.json({ advances });
  } catch (error) {
    console.error('List cash advances error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** Admin files a request on behalf of an employee. It still needs approval. */
export async function POST(req: NextRequest) {
  const authCheck = await requirePermission('payroll.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const body = await req.json();
    if (typeof body.employeeId !== 'string') return NextResponse.json({ error: 'Karyawan wajib dipilih' }, { status: 400 });
    const user = authCheck.session.user as { username?: string } | undefined;
    const advance = await createAdvance({
      employeeId: body.employeeId, amount: body.amount, installments: body.installments ?? 1, reason: body.reason,
      source: 'ADMIN', requestedBy: user?.username || authCheck.userId,
    });
    await auditKepegawaian({ authCheck, req, action: 'CREATE', description: `Ajukan kasbon untuk ${advance.employeeName}`, metadata: { advanceId: advance.id, amount: advance.amount, installments: advance.installments } });
    return NextResponse.json({ success: true, id: advance.id });
  } catch (error) {
    if (error instanceof AdvanceError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('Create cash advance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
