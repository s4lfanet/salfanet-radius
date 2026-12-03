import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { employeeFromRequest } from '@/server/services/attendance.service';
import { AdvanceError, createAdvance } from '@/server/services/cash-advance.service';

export const dynamic = 'force-dynamic';

/** Own kasbon history of the signed-in technician or collector. */
export async function GET(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat. Hubungi admin' }, { status: 404 });
    const advances = await prisma.cashAdvance.findMany({
      where: { employeeId: employee.id },
      orderBy: { requestedAt: 'desc' },
      take: 24,
      select: { id: true, amount: true, installments: true, monthlyInstallment: true, repaidAmount: true, reason: true, status: true, requestedAt: true, decisionNote: true, disbursedAt: true },
    });
    return NextResponse.json({ success: true, advances });
  } catch (error) {
    console.error('Cash advance me error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

/** Request a kasbon: { amount, installments, reason }. Goes to the admin for approval. */
export async function POST(req: NextRequest) {
  try {
    const employee = await employeeFromRequest(req);
    if (!employee) return NextResponse.json({ success: false, error: 'Profil karyawan belum dibuat. Hubungi admin' }, { status: 404 });
    const body = await req.json().catch(() => ({}));
    const advance = await createAdvance({
      employeeId: employee.id, amount: body.amount, installments: body.installments ?? 1, reason: body.reason,
      source: 'APP', requestedBy: employee.id,
    });
    return NextResponse.json({ success: true, id: advance.id });
  } catch (error) {
    if (error instanceof AdvanceError) return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    console.error('Cash advance request error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
