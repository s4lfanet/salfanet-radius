import { NextResponse } from 'next/server';
import { selfBuildState, superAdminGuard } from '@/server/services/apk-selfbuild.service';

export const dynamic = 'force-dynamic';

/** State of "Build sendiri": the locked API URL, installed tools and the build job. */
export async function GET() {
  const denied = await superAdminGuard();
  if (denied) return denied;
  return NextResponse.json({ success: true, ...(await selfBuildState()) });
}
