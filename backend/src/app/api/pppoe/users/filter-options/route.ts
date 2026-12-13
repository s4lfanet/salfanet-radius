import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { parseRouterIds } from '@/server/auth/collector-scope';

/**
 * Pilihan untuk filter daftar pelanggan yang tidak dimuat halaman lain:
 * kolektor aktif beserta wilayah tugasnya (nama area dan jumlah router/NAS).
 * Admin saja (izin customers.view); kolektor dan teknisi tidak memakai ini.
 */
export async function GET() {
  const authCheck = await requirePermission('customers.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const rows = await prisma.adminUser.findMany({
      where: { role: 'COLLECTOR', isActive: true },
      select: { id: true, name: true, username: true, areaId: true, collectorRouterIds: true },
      orderBy: { name: 'asc' },
    });
    const areaIds = [...new Set(rows.map((r) => r.areaId).filter((id): id is string => !!id))];
    const areas = areaIds.length ? await prisma.pppoeArea.findMany({ where: { id: { in: areaIds } }, select: { id: true, name: true } }) : [];
    const areaName = new Map(areas.map((a) => [a.id, a.name]));
    const collectors = rows.map((r) => {
      const routers = parseRouterIds(r.collectorRouterIds).length;
      const parts = [r.areaId ? areaName.get(r.areaId) : null, routers ? `${routers} router` : null].filter(Boolean);
      return { id: r.id, name: r.name || r.username, scope: parts.join(' · ') || 'Belum ada wilayah tugas' };
    });
    return NextResponse.json({ collectors });
  } catch (error) {
    console.error('Customer filter options error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
