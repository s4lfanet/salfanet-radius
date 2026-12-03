import { NextResponse } from 'next/server';
import { checkAuth } from '@/server/middleware/api-auth';
import { isSuperAdmin } from '@/server/auth/permissions';
import { syncPermissions } from '@/server/services/permission-sync.service';

export const dynamic = 'force-dynamic';

/** POST /api/admin/permissions/sync - SUPER_ADMIN only. Manual run of the same sync that runs automatically. */
export async function POST() {
  const auth = await checkAuth();
  if (!auth.authorized) return auth.response;
  if (!(await isSuperAdmin(auth.userId))) {
    return NextResponse.json({ success: false, error: 'Hanya SUPER_ADMIN' }, { status: 403 });
  }
  try {
    const r = await syncPermissions();
    return NextResponse.json({ success: true, ...r });
  } catch (error) {
    console.error('Sync permissions error:', error);
    return NextResponse.json({ success: false, error: 'Gagal sinkronisasi izin' }, { status: 500 });
  }
}
