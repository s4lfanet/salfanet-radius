import { NextRequest, NextResponse } from 'next/server';
import { saveConfig, selfBuildState, superAdminGuard } from '@/server/services/apk-selfbuild.service';

export const dynamic = 'force-dynamic';

/** State of "Build sendiri": the locked API URL, fork settings and the server build job. */
export async function GET() {
  const denied = await superAdminGuard();
  if (denied) return denied;
  return NextResponse.json({ success: true, ...(await selfBuildState()) });
}

/** Save or clear the user's own fork (repo + token). The API URL cannot be set here. */
export async function PUT(request: NextRequest) {
  const denied = await superAdminGuard();
  if (denied) return denied;
  const body = (await request.json().catch(() => ({}))) as { repo?: string; token?: string; clear?: boolean };
  const error = saveConfig({ repo: body.repo, token: body.token, clear: body.clear === true });
  if (error) return NextResponse.json({ success: false, error }, { status: 400 });
  return NextResponse.json({ success: true });
}
