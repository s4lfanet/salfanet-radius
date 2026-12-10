import { NextRequest, NextResponse } from 'next/server';
import { startServerBuild, superAdminGuard } from '@/server/services/apk-selfbuild.service';

export const dynamic = 'force-dynamic';

/** Build one app on this server. Missing tools are installed first; the API URL is always this server's own. */
export async function POST(request: NextRequest) {
  const denied = await superAdminGuard();
  if (denied) return denied;
  const body = (await request.json().catch(() => ({}))) as { role?: string; appName?: string; useLogo?: boolean };
  const result = await startServerBuild(body.role ?? '', body.appName, body.useLogo === true);
  if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: 409 });
  return NextResponse.json({ success: true, job: result.job });
}
