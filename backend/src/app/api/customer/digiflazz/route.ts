import { NextRequest, NextResponse } from 'next/server';
import { getCustomerUserFromRequest } from '@/server/auth/customer-session';
import { DigiflazzError, buy, listProducts, listTransactions } from '@/server/services/digiflazz.service';

function fail(error: unknown) {
  if (error instanceof DigiflazzError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error('[Digiflazz]', error);
  return NextResponse.json({ error: 'Permintaan gagal. Coba lagi.' }, { status: 500 });
}

export async function GET(request: NextRequest) {
  const user = await getCustomerUserFromRequest(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const [shop, transactions] = await Promise.all([listProducts('CUSTOMER'), listTransactions({ buyerType: 'CUSTOMER', buyerId: user.id })]);
  return NextResponse.json({ ...shop, transactions, balance: user.balance });
}

export async function POST(request: NextRequest) {
  const user = await getCustomerUserFromRequest(request);
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  try {
    return NextResponse.json({ transaction: await buy({ type: 'CUSTOMER', id: user.id, name: user.name }, await request.json()) });
  } catch (error) {
    return fail(error);
  }
}
