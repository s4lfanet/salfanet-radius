import { NextRequest, NextResponse } from 'next/server';
import { readFileSync } from 'fs';
import { builtApkPath, superAdminGuard } from '@/server/services/apk-selfbuild.service';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = await superAdminGuard();
  if (denied) return denied;
  const role = request.nextUrl.searchParams.get('role') ?? '';
  const abi = request.nextUrl.searchParams.get('abi') ?? '';
  const path = builtApkPath(role, abi);
  if (!path) return NextResponse.json({ success: false, error: 'APK belum dibuild.' }, { status: 404 });
  return new NextResponse(readFileSync(path), {
    headers: {
      'Content-Type': 'application/vnd.android.package-archive',
      'Content-Disposition': `attachment; filename="salfanet-${role}-${abi}.apk"`,
      'Cache-Control': 'no-store',
    },
  });
}
