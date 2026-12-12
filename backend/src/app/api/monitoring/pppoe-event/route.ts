import { NextRequest, NextResponse } from 'next/server';
import { handlePppoeEvent, verifyPppoeEventToken } from '@/server/services/network/pppoe-event.service';

/**
 * Dipanggil skrip on-up / on-down di profil PPPoE MikroTik lewat /tool fetch.
 * GET /api/monitoring/pppoe-event?t=<token>&e=up|down&u=<username>
 */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  if (!verifyPppoeEventToken(q.get('t'))) return new NextResponse('forbidden', { status: 403 });
  const event = q.get('e');
  const username = (q.get('u') || '').trim().slice(0, 64);
  if ((event !== 'up' && event !== 'down') || !username) return new NextResponse('bad request', { status: 400 });
  try {
    const result = await handlePppoeEvent(event, username);
    return new NextResponse(result, { status: 200 });
  } catch (error) {
    console.error('[PPPoE event] gagal:', error instanceof Error ? error.message : error);
    return new NextResponse('error', { status: 500 });
  }
}
