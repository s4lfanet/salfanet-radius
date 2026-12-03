import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { ATTENDANCE_STATUSES, auditKepegawaian } from '@/server/services/kepegawaian.service';

function parseTime(v: unknown): Date | null | undefined {
  if (v === undefined) return undefined;
  if (v === null || v === '') return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Correct an attendance row. The old values go to the activity log; a note is required. */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const { id } = await params;
    const body = await req.json();
    const note = typeof body.note === 'string' ? body.note.trim() : '';
    if (!note) return NextResponse.json({ error: 'Catatan koreksi wajib diisi' }, { status: 400 });

    const current = await prisma.attendance.findUnique({ where: { id } });
    if (!current) return NextResponse.json({ error: 'Absensi tidak ditemukan' }, { status: 404 });

    const data: Record<string, unknown> = {};
    if (body.status !== undefined) {
      if (!ATTENDANCE_STATUSES.includes(body.status)) return NextResponse.json({ error: 'Status tidak valid' }, { status: 400 });
      data.status = body.status;
    }
    for (const key of ['checkInAt', 'checkOutAt'] as const) {
      if (body[key] === undefined) continue;
      const t = parseTime(body[key]);
      if (t === undefined) return NextResponse.json({ error: 'Format waktu tidak valid' }, { status: 400 });
      data[key] = t;
    }
    const inAt = (data.checkInAt as Date | null | undefined) ?? (data.checkInAt === null ? null : current.checkInAt);
    const outAt = (data.checkOutAt as Date | null | undefined) ?? (data.checkOutAt === null ? null : current.checkOutAt);
    if (inAt && outAt && outAt < inAt) return NextResponse.json({ error: 'Jam pulang tidak boleh sebelum jam masuk' }, { status: 400 });
    if (inAt && outAt) data.workMinutes = Math.floor((outAt.getTime() - inAt.getTime()) / 60000);
    if (data.checkInAt !== undefined && current.scheduledStart && inAt) {
      data.lateMinutes = Math.max(0, Math.floor((inAt.getTime() - current.scheduledStart.getTime()) / 60000));
    }

    const user = authCheck.session.user as { username?: string } | undefined;
    const updated = await prisma.attendance.update({
      where: { id },
      data: {
        ...data,
        note: current.note ? `${current.note}\n${note}` : note,
        correctedBy: user?.username || authCheck.userId,
        correctedAt: new Date(),
      },
    });
    await auditKepegawaian({
      authCheck, req, action: 'UPDATE', description: 'Koreksi absensi',
      metadata: {
        attendanceId: id, employeeId: current.employeeId, note,
        before: { status: current.status, checkInAt: current.checkInAt, checkOutAt: current.checkOutAt },
        after: { status: updated.status, checkInAt: updated.checkInAt, checkOutAt: updated.checkOutAt },
      },
    });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Correct attendance error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
