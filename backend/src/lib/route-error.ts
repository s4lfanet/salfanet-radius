import 'server-only';
import { NextResponse } from 'next/server';
import { createLogger } from '@/lib/logger';

/** ID pendek per permintaan. Memakai x-request-id dari proxy (nginx) bila ada, agar log nginx dan backend bisa dicocokkan. */
export function getRequestId(request?: Request | null): string {
  const incoming = request?.headers.get('x-request-id');
  if (incoming && /^[\w.-]{6,64}$/.test(incoming)) return incoming;
  return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
}

/**
 * Catat error tak terduga di sebuah route dan jawab 500 yang aman:
 * detail dan stack hanya di log server, klien hanya menerima pesan umum dan requestId.
 * Admin yang melapor "ada error" cukup menyebut requestId, lalu dicari di log dengan
 * `pm2 logs salfanet-backend --lines 500 | grep <requestId>`.
 */
export function routeError(scope: string, error: unknown, request?: Request | null, ctx?: Record<string, unknown>): NextResponse {
  const requestId = getRequestId(request);
  createLogger(scope).error('Permintaan gagal', error, {
    requestId,
    ...(request ? { method: request.method, path: new URL(request.url).pathname } : {}),
    ...ctx,
  });
  return NextResponse.json({ error: 'Internal server error', requestId }, { status: 500, headers: { 'X-Request-Id': requestId } });
}

/**
 * Bungkus handler route: error yang lolos otomatis dicatat dan dijawab lewat [routeError].
 * Untuk route baru, atau saat merapikan route lama.
 */
export function withErrorHandling<A extends unknown[]>(
  scope: string,
  handler: (request: Request, ...args: A) => Promise<Response>,
): (request: Request, ...args: A) => Promise<Response> {
  return async (request, ...args) => {
    try {
      return await handler(request, ...args);
    } catch (error) {
      return routeError(scope, error, request);
    }
  };
}
