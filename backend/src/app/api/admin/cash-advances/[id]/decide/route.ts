import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { auditKepegawaian } from '@/server/services/kepegawaian.service';

/** REQUESTED -> APPROVED or REJECTED. The status guard is in the update, so a double click applies once. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('payroll.approve');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const body = await req.json();
    const approve = body.decision === 'APPROVE';
    if (!approve && body.decision !== 'REJECT') return NextResponse.json({ error: 'Keputusan tidak dikenal' }, { status: 400 });
    const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 255) : null;
    if (!approve && !note) return NextResponse.json({ error: 'Alasan penolakan wajib diisi' }, { status: 400 });

    const user = authCheck.session.user as { username?: string } | undefined;
    const res = await prisma.cashAdvance.updateMany({
      where: { id, status: 'REQUESTED' },
      data: { status: approve ? 'APPROVED' : 'REJECTED', decidedBy: user?.username || authCheck.userId, decidedAt: new Date(), decisionNote: note },
    });
    if (res.count === 0) return NextResponse.json({ error: 'Kasbon tidak ditemukan atau statusnya sudah berubah' }, { status: 409 });
    await auditKepegawaian({ authCheck, req, action: 'UPDATE', description: `Kasbon ${approve ? 'disetujui' : 'ditolak'}`, metadata: { advanceId: id, note } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Decide cash advance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
