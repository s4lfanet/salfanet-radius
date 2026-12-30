import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';

/** Routers that can have their own e-voucher shop link. Names only, never credentials. */
export async function GET() {
  const authCheck = await requirePermission('invoices.view');
  if (!authCheck.authorized) return authCheck.response;

  const [company, routers] = await Promise.all([
    prisma.company.findFirst({ select: { baseUrl: true } }),
    prisma.router.findMany({
      where: { isActive: true },
      select: { id: true, name: true, authMode: true },
      orderBy: { name: 'asc' },
    }),
  ]);

  return NextResponse.json({ success: true, baseUrl: company?.baseUrl || '', routers });
}
