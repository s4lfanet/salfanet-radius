import { NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { DigiflazzError, syncProducts } from '@/server/services/digiflazz.service';

function fail(error: unknown) {
  if (error instanceof DigiflazzError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error('[Digiflazz]', error);
  return NextResponse.json({ error: 'Permintaan gagal. Coba lagi.' }, { status: 500 });
}

export async function POST() {
  const auth = await requirePermission('digiflazz.manage');
  if (!auth.authorized) return auth.response;
  try {
    return NextResponse.json({ count: await syncProducts() });
  } catch (error) {
    return fail(error);
  }
}
