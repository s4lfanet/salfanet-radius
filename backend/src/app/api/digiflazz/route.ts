import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { DigiflazzError, buy, getSetting, listProducts, listTransactions } from '@/server/services/digiflazz.service';

function fail(error: unknown) {
  if (error instanceof DigiflazzError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error('[Digiflazz]', error);
  return NextResponse.json({ error: 'Permintaan gagal. Coba lagi.' }, { status: 500 });
}

export async function GET() {
  const auth = await requirePermission('digiflazz.view');
  if (!auth.authorized) return auth.response;
  const [s, shop, transactions, productCount] = await Promise.all([
    getSetting(), listProducts('ADMIN'), listTransactions({}), prisma.digiflazzProduct.count(),
  ]);
  return NextResponse.json({
    ...shop,
    transactions,
    productCount,
    // Rahasia tidak pernah dikirim balik, hanya penanda sudah terisi.
    setting: {
      username: s?.username ?? '', hasApiKey: !!s?.apiKey, hasWebhookSecret: !!s?.webhookSecret,
      agentMarkup: s?.agentMarkup ?? 0, customerMarkup: s?.customerMarkup ?? 0,
      isActive: s?.isActive ?? false, testing: s?.testing ?? false,
    },
  });
}

export async function POST(request: NextRequest) {
  const auth = await requirePermission('digiflazz.sell');
  if (!auth.authorized) return auth.response;
  try {
    const trx = await buy({ type: 'ADMIN', id: auth.userId, name: auth.session.user?.name || 'Admin' }, await request.json());
    return NextResponse.json({ transaction: trx });
  } catch (error) {
    return fail(error);
  }
}
