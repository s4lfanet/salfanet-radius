import { NextRequest, NextResponse } from 'next/server';
import { startPrepare, startServerBuild, superAdminGuard } from '@/server/services/apk-selfbuild.service';

export const dynamic = 'force-dynamic';

/** Install the build tools, or build one app on this server. The API URL is always this server's own. */
export async function POST(request: NextRequest) {
  const denied = await superAdminGuard();
  if (denied) return denied;
  const body = (await request.json().catch(() => ({}))) as { action?: string; role?: string };
  const result = body.action === 'prepare' ? startPrepare() : body.action === 'build' ? await startServerBuild(body.role ?? '') : null;
  if (!result) return NextResponse.json({ success: false, error: 'action harus prepare atau build' }, { status: 400 });
  if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: 409 });
  return NextResponse.json({ success: true, job: result.job });
}
