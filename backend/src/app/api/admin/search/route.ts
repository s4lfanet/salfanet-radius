import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { checkAuth } from '@/server/middleware/api-auth';
import { getUserPermissions, isSuperAdmin } from '@/server/auth/permissions';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const LIMIT = 5;

/**
 * GET /api/admin/search?q=…
 *
 * Read-only header search for the admin panel. Each group is only searched
 * when the account may open that list, with the same permission the sidebar
 * uses: customers.view (pelanggan, tiket), invoices.view (tagihan).
 */
export async function GET(request: NextRequest) {
  const auth = await checkAuth();
  if (!auth.authorized) return auth.response;

  const q = (new URL(request.url).searchParams.get('q') || '').trim().slice(0, 64);
  if (q.length < 2) return NextResponse.json({ success: true, query: q, customers: [], invoices: [], tickets: [] });

  try {
    const superAdmin = await isSuperAdmin(auth.userId);
    const perms = superAdmin ? [] : await getUserPermissions(auth.userId);
    const can = (p: string) => superAdmin || perms.includes(p);

    const [customers, invoices, tickets] = await Promise.all([
      can('customers.view')
        ? prisma.pppoeUser.findMany({
            where: {
              OR: [
                { name: { contains: q } },
                { username: { contains: q } },
                { customerId: { contains: q } },
                { phone: { contains: q } },
              ],
            },
            select: { id: true, name: true, username: true, customerId: true, status: true },
            orderBy: { name: 'asc' },
            take: LIMIT,
          })
        : Promise.resolve([]),
      can('invoices.view')
        ? prisma.invoice.findMany({
            where: {
              OR: [
                { invoiceNumber: { contains: q } },
                { customerName: { contains: q } },
                { customerUsername: { contains: q } },
              ],
            },
            select: { id: true, invoiceNumber: true, customerName: true, amount: true, status: true },
            orderBy: { createdAt: 'desc' },
            take: LIMIT,
          })
        : Promise.resolve([]),
      can('customers.view')
        ? prisma.ticket.findMany({
            where: {
              OR: [
                { ticketNumber: { contains: q } },
                { subject: { contains: q } },
                { customerName: { contains: q } },
              ],
            },
            select: { id: true, ticketNumber: true, subject: true, customerName: true, status: true },
            orderBy: { createdAt: 'desc' },
            take: LIMIT,
          })
        : Promise.resolve([]),
    ]);

    return NextResponse.json({ success: true, query: q, customers, invoices, tickets });
  } catch (error) {
    console.error('[admin search] error:', error);
    return NextResponse.json({ success: false, error: 'Pencarian gagal' }, { status: 500 });
  }
}
