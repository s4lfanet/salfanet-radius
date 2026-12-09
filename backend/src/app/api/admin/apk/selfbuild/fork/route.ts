import { NextResponse } from 'next/server';
import { forkDispatch, forkStatus, superAdminGuard } from '@/server/services/apk-selfbuild.service';

export const dynamic = 'force-dynamic';

export async function GET() {
  const denied = await superAdminGuard();
  if (denied) return denied;
  const status = await forkStatus();
  if (!status.ok) return NextResponse.json({ success: false, error: status.error }, { status: 400 });
  return NextResponse.json({ success: true, run: status.run });
}

/** Run the fork's own build workflow with this server's URL as server_url. */
export async function POST() {
  const denied = await superAdminGuard();
  if (denied) return denied;
  const result = await forkDispatch();
  if (!result.ok) return NextResponse.json({ success: false, error: result.error }, { status: 409 });
  return NextResponse.json({ success: true });
}
