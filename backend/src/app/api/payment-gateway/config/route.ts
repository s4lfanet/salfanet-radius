import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { createLogger } from '@/lib/logger';

const log = createLogger('payment-gateway.config');

export const dynamic = 'force-dynamic';

// GET - Get all payment gateway configs
export async function GET() {
  const authCheck = await requirePermission('settings.payment');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const configs = await prisma.paymentGateway.findMany({
      select: {
        id: true,
        provider: true,
        name: true,
        isActive: true,
        midtransClientKey: true,
        midtransServerKey: true,
        midtransEnvironment: true,
        xenditApiKey: true,
        xenditWebhookToken: true,
        xenditEnvironment: true,
        duitkuMerchantCode: true,
        duitkuApiKey: true,
        duitkuEnvironment: true,
        tripayMerchantCode: true,
        tripayApiKey: true,
        tripayPrivateKey: true,
        tripayEnvironment: true,
      }
    });

    return NextResponse.json(configs);
  } catch (error) {
    log.error('Get payment gateway configs error', error);
    return NextResponse.json(
      { error: 'Failed to fetch payment gateway configs' },
      { status: 500 }
    );
  }
}

// POST - Create or update payment gateway config
export async function POST(request: Request) {
  const authCheck = await requirePermission('settings.payment');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const body = await request.json();
    const { provider, ...data } = body;

    log.info('[Payment Gateway Config] Save request for provider', { detail: provider });

    if (!provider) {
      return NextResponse.json(
        { error: 'Provider is required' },
        { status: 400 }
      );
    }

    const existing = await prisma.paymentGateway.findUnique({
      where: { provider }
    });

    log.info('[Payment Gateway Config] Existing config', { detail: existing ? 'Found' : 'Not found' });

    let config;

    if (existing) {
      log.info('[Payment Gateway Config] Updating config for', { detail: provider });
      config = await prisma.paymentGateway.update({
        where: { provider },
        data
      });
      log.info('[Payment Gateway Config] Updated successfully, isActive', { detail: config.isActive });
    } else {
      log.info('[Payment Gateway Config] Creating new config for', { detail: provider });
      config = await prisma.paymentGateway.create({
        data: {
          id: crypto.randomUUID(),
          provider,
          name: provider.charAt(0).toUpperCase() + provider.slice(1),
          ...data
        }
      });
      log.info('[Payment Gateway Config] Created successfully, isActive', { detail: config.isActive });
    }

    // Verify save
    const verify = await prisma.paymentGateway.findUnique({
      where: { provider },
      select: { id: true, provider: true, isActive: true }
    });
    log.info('[Payment Gateway Config] Verification after save', { detail: verify });

    return NextResponse.json(config);
  } catch (error) {
    log.error('Save payment gateway config error', error);
    return NextResponse.json(
      { error: 'Failed to save payment gateway config' },
      { status: 500 }
    );
  }
}
