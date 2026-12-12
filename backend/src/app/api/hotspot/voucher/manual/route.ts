import { requirePermission } from '@/server/middleware/api-auth';
import { created, badRequest, notFound, serverError } from '@/lib/api-response';
import { createManualHotspotUser } from '@/server/services/hotspot.service';

// POST - Tambah satu user hotspot manual (bukan generate voucher)
export async function POST(request: Request) {
  const authCheck = await requirePermission('vouchers.generate');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const body = await request.json();
    if (!body.username || !body.profileId) return badRequest('Username dan profil wajib diisi');
    const result = await createManualHotspotUser(body, authCheck.session);
    const warnings: string[] = [];
    if (!result.radiusSynced) warnings.push('RADIUS gagal disinkron');
    if (result.routerSynced === false) warnings.push('MikroTik gagal disinkron');
    return created({
      success: true,
      ...result,
      message: warnings.length ? `User dibuat, tetapi ${warnings.join(' dan ')}. Coba Sinkron ulang.` : 'User hotspot ditambahkan',
    });
  } catch (error: unknown) {
    const err = error as { code?: string; message?: string };
    if (err.code === 'VALIDATION') return badRequest(err.message!);
    if (err.code === 'NOT_FOUND') return notFound(err.message);
    console.error('Create manual hotspot user error:', error);
    return serverError();
  }
}
