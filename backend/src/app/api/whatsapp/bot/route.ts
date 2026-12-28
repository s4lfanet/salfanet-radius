import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { buildBotReply } from '@/server/services/notifications/wa-bot.service';

/** Hanya dipanggil oleh salfanet-wa di server yang sama. */
async function fromWaService(token: string | null): Promise<boolean> {
  if (!token) return false;
  try {
    const port = process.env.WA_SERVICE_PORT || 4000;
    const res = await fetch(`http://127.0.0.1:${port}/bot-verify`, { headers: { 'x-bot-token': token }, signal: AbortSignal.timeout(5000) });
    return res.ok && (await res.json()).ok === true;
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  if (!(await fromWaService(request.headers.get('x-bot-token')))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  try {
    const settings = await prisma.whatsapp_reminder_settings.findFirst();
    if (!settings?.botEnabled) return NextResponse.json({ reply: null });
    const { phone, text } = await request.json();
    return NextResponse.json({ reply: await buildBotReply(String(phone ?? ''), String(text ?? '')) });
  } catch (error) {
    console.error('[wa-bot]', error);
    return NextResponse.json({ reply: null }, { status: 500 });
  }
}
