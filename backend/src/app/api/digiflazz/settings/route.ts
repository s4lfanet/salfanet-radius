import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';

export async function PUT(request: NextRequest) {
  const auth = await requirePermission('digiflazz.manage');
  if (!auth.authorized) return auth.response;
  const body = await request.json();
  const agentMarkup = Number(body.agentMarkup);
  const customerMarkup = Number(body.customerMarkup);
  if (![agentMarkup, customerMarkup].every((n) => Number.isInteger(n) && n >= 0)) {
    return NextResponse.json({ error: 'Untung per transaksi harus angka bulat, minimal 0' }, { status: 400 });
  }
  const data = {
    username: String(body.username ?? '').trim(),
    agentMarkup,
    customerMarkup,
    isActive: !!body.isActive,
    testing: !!body.testing,
    // Kosong berarti tidak diubah.
    ...(body.apiKey ? { apiKey: String(body.apiKey).trim() } : {}),
    ...(body.webhookSecret ? { webhookSecret: String(body.webhookSecret).trim() } : {}),
  };
  await prisma.digiflazzSetting.upsert({ where: { id: 'default' }, create: { id: 'default', ...data }, update: data });
  return NextResponse.json({ success: true });
}
