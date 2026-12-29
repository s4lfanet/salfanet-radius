import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { getSetting, settle, validSignature } from '@/server/services/digiflazz.service';

export async function POST(request: NextRequest) {
  const raw = await request.text();
  const setting = await getSetting();
  if (!validSignature(raw, request.headers.get('x-hub-signature'), setting?.webhookSecret ?? '')) {
    return NextResponse.json({ error: 'Signature tidak valid' }, { status: 401 });
  }
  let data: { ref_id?: string; status?: string; message?: string; sn?: string } | undefined;
  try { data = JSON.parse(raw).data; } catch { return NextResponse.json({ error: 'Isi tidak valid' }, { status: 400 }); }
  const trx = data?.ref_id ? await prisma.digiflazzTransaction.findUnique({ where: { id: data.ref_id } }) : null;
  if (trx) await settle(trx.id, data!);
  return NextResponse.json({ success: true });
}
