import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { prisma } from '@/server/db/client';
import { getPppoeMonitorStatus, installPppoeMonitor, removePppoeMonitor } from '@/server/services/mikrotik/pppoe-monitor.service';

type Ctx = { params: Promise<{ id: string }> };

async function baseUrlFor(request: NextRequest): Promise<string> {
  const company = await prisma.company.findFirst({ select: { baseUrl: true } });
  const configured = company?.baseUrl || '';
  if (/^https?:\/\//i.test(configured) && !/localhost|127\.0\.0\.1/.test(configured)) return configured;
  return request.nextUrl.origin;
}

function failure(error: unknown) {
  return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Gagal menghubungi router' }, { status: 502 });
}

/** Status: berapa profil PPPoE di router ini yang sudah memakai pemantau. */
export async function GET(_request: NextRequest, { params }: Ctx) {
  const auth = await requirePermission('routers.manage');
  if (!auth.authorized) return auth.response;
  try {
    return NextResponse.json({ success: true, ...(await getPppoeMonitorStatus((await params).id)) });
  } catch (error) { return failure(error); }
}

/** Pasang skrip on-up / on-down di semua profil PPPoE router. */
export async function POST(request: NextRequest, { params }: Ctx) {
  const auth = await requirePermission('routers.manage');
  if (!auth.authorized) return auth.response;
  try {
    const status = await installPppoeMonitor((await params).id, await baseUrlFor(request));
    return NextResponse.json({ success: true, ...status });
  } catch (error) { return failure(error); }
}

/** Lepas pemantau dari router (skrip lain di profil tidak diubah). */
export async function DELETE(_request: NextRequest, { params }: Ctx) {
  const auth = await requirePermission('routers.manage');
  if (!auth.authorized) return auth.response;
  try {
    return NextResponse.json({ success: true, ...(await removePppoeMonitor((await params).id)) });
  } catch (error) { return failure(error); }
}
