import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requireAgentAuth } from '@/server/middleware/agent-auth';
import { DigiflazzError, buy, listProducts, listTransactions } from '@/server/services/digiflazz.service';

function fail(error: unknown) {
  if (error instanceof DigiflazzError) return NextResponse.json({ error: error.message }, { status: error.status });
  console.error('[Digiflazz]', error);
  return NextResponse.json({ error: 'Permintaan gagal. Coba lagi.' }, { status: 500 });
}

const findAgent = (id: string) => prisma.agent.findFirst({ where: { id, isActive: true }, select: { id: true, name: true, balance: true } });

export async function GET(request: NextRequest) {
  const auth = await requireAgentAuth(request);
  if (!auth.authorized) return auth.response;
  const agent = await findAgent(auth.agentId);
  if (!agent) return NextResponse.json({ error: 'Akun agen tidak aktif' }, { status: 403 });
  const [shop, transactions] = await Promise.all([listProducts('AGENT'), listTransactions({ buyerType: 'AGENT', buyerId: agent.id })]);
  return NextResponse.json({ ...shop, transactions, balance: agent.balance });
}

export async function POST(request: NextRequest) {
  const auth = await requireAgentAuth(request);
  if (!auth.authorized) return auth.response;
  try {
    const agent = await findAgent(auth.agentId);
    if (!agent) return NextResponse.json({ error: 'Akun agen tidak aktif' }, { status: 403 });
    return NextResponse.json({ transaction: await buy({ type: 'AGENT', id: agent.id, name: agent.name }, await request.json()) });
  } catch (error) {
    return fail(error);
  }
}
