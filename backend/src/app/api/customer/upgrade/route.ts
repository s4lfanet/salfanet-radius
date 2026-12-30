import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { createMidtransPayment } from '@/server/services/payment/midtrans.service';
import { createXenditInvoice } from '@/server/services/payment/xendit.service';
import { recordPendingPayment } from '@/server/services/payment/payment-reconcile.service';
import { createDuitkuClient } from '@/server/services/payment/duitku.service';
import { createTripayClient } from '@/server/services/payment/tripay.service';
import { nowWIB } from '@/lib/timezone';
import { generateInvoiceNumber } from '@/server/services/billing/invoice.service';
import crypto from 'crypto';
import { createQrisPayment, qrisOwnAvailable } from '@/server/services/payment/qris-own.service';

// Helper to verify customer token (same as topup-direct)
async function verifyCustomerToken(request: NextRequest) {
  try {
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return null;

    const session = await prisma.customerSession.findFirst({
      where: {
        token,
        verified: true,
        expiresAt: { gte: new Date() },
      },
    });

    if (!session) return null;

    return await prisma.pppoeUser.findUnique({
      where: { id: session.userId },
      include: {
        profile: true
      }
    });
  } catch (error) {
    console.error('Token verification error:', error);
    return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    // Verify customer token
    const pppoeUser = await verifyCustomerToken(request);
    if (!pppoeUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { newProfileId, gateway } = await request.json();

    if (!newProfileId || !gateway) {
      return NextResponse.json({ error: 'Profile ID and gateway are required' }, { status: 400 });
    }

    const newProfile = await prisma.pppoeProfile.findUnique({
      where: { id: newProfileId }
    });

    if (!newProfile || newProfile.hiddenFromPublic || !newProfile.isActive) {
      return NextResponse.json({ error: 'Profile not found' }, { status: 404 });
    }

    if (pppoeUser.profileId === newProfileId) {
      return NextResponse.json({ error: 'Paket yang dipilih sama dengan paket saat ini' }, { status: 400 });
    }

    const gatewayConfig = await prisma.paymentGateway.findUnique({
      where: { provider: gateway }
    });

    // QRIS Mandiri is not a paymentGateway row; it is enabled in company settings.
    const useQris = gateway === 'qris_own' && (await qrisOwnAvailable());
    if (!useQris && (!gatewayConfig || !gatewayConfig.isActive)) {
      return NextResponse.json({ error: 'Payment gateway not available' }, { status: 400 });
    }

    const invoiceNumber = generateInvoiceNumber();
    const paymentToken = `PAY-${Date.now()}-${crypto.randomBytes(16).toString('hex')}`;

    // Calculate due date (7 days from now)
    const dueDate = nowWIB();
    dueDate.setUTCDate(dueDate.getUTCDate() + 7);

    const upgradeBaseAmount = newProfile.price;
    let upgradeAmount = upgradeBaseAmount;
    let upgradeTaxRate: number | null = null;
    if (newProfile.ppnActive && newProfile.ppnRate > 0) {
      upgradeTaxRate = newProfile.ppnRate;
      upgradeAmount = Math.round(upgradeBaseAmount + (upgradeBaseAmount * upgradeTaxRate / 100));
    }

    // Store package upgrade metadata in additionalFees
    const additionalFees = {
      items: [
        {
          name: `Upgrade ke ${newProfile.name}`,
          amount: upgradeAmount,
          metadata: {
            type: 'package_upgrade',
            oldPackageId: pppoeUser.profileId,
            oldPackageName: pppoeUser.profile?.name || 'Unknown',
            newPackageId: newProfileId,
            newPackageName: newProfile.name
          }
        }
      ]
    };

    const invoice = await prisma.invoice.create({
      data: {
        id: `inv-${Date.now()}`,
        userId: pppoeUser.id,
        invoiceNumber: invoiceNumber,
        amount: upgradeAmount,
        dueDate: dueDate,
        status: 'PENDING',
        paymentToken: paymentToken,
        customerName: pppoeUser.name,
        customerPhone: pppoeUser.phone,
        customerEmail: pppoeUser.email || `${pppoeUser.username}@customer.com`,
        customerUsername: pppoeUser.username,
        invoiceType: 'ADDON',
        baseAmount: upgradeBaseAmount,
        ...(upgradeTaxRate !== null && { taxRate: upgradeTaxRate }),
        additionalFees: additionalFees
      }
    });

    let paymentUrl = null;
    let reference = '';
    // Use INV- prefix so webhook can detect it properly
    const orderId = `INV-${invoice.invoiceNumber}-${Date.now()}`;

    // Compute base URL with localhost check + request header fallback
    const companyForBase = await prisma.company.findFirst({ select: { baseUrl: true } });
    const _proto = request.headers.get('x-forwarded-proto') || 'http';
    const _host = request.headers.get('x-forwarded-host') || request.headers.get('host') || '';
    const _inferred = _host ? `${_proto}://${_host}` : '';
    const appBaseUrl = (companyForBase?.baseUrl && !companyForBase.baseUrl.includes('localhost'))
      ? companyForBase.baseUrl
      : (_inferred && !_inferred.includes('localhost'))
        ? _inferred
        : companyForBase?.baseUrl || process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

    try {
      const customerEmail = pppoeUser.email || `${pppoeUser.username}@customer.com`;
      const token = invoice.paymentToken || '';

      if (useQris) {
        const qris = await createQrisPayment({
          orderId,
          baseAmount: upgradeAmount,
          invoiceId: invoice.id,
          userId: pppoeUser.id,
          returnPath: '/customer',
        });
        paymentUrl = qris.paymentUrl;
      } else if (gateway === 'midtrans') {
        const midtransResult = await createMidtransPayment({
          orderId,
          amount: invoice.amount,
          customerName: pppoeUser.name,
          customerEmail: customerEmail,
          customerPhone: pppoeUser.phone,
          invoiceToken: token,
          baseUrl: appBaseUrl,
          items: [{
            id: newProfile.id,
            name: `Upgrade ke ${newProfile.name}`,
            price: newProfile.price,
            quantity: 1
          }]
        });
        paymentUrl = midtransResult.redirect_url;
      } else if (gateway === 'xendit') {
        const xenditResult = await createXenditInvoice({
          externalId: orderId,
          amount: invoice.amount,
          payerEmail: customerEmail,
          description: `Upgrade ke ${newProfile.name}`,
          customerName: pppoeUser.name,
          customerPhone: pppoeUser.phone,
          invoiceToken: token,
          baseUrl: appBaseUrl,
        });
        paymentUrl = xenditResult.invoiceUrl;
        reference = xenditResult.id;
      } else if (gateway === 'duitku') {
        const duitku = createDuitkuClient(
          gatewayConfig!.duitkuMerchantCode || '',
          gatewayConfig!.duitkuApiKey || '',
          `${appBaseUrl}/api/payment/webhook`,
          `${appBaseUrl}/customer`,
          gatewayConfig!.duitkuEnvironment === 'sandbox'
        );

        const result = await duitku.createInvoice({
          invoiceId: orderId,
          amount: invoice.amount,
          customerName: pppoeUser.name,
          customerEmail: customerEmail,
          customerPhone: pppoeUser.phone,
          description: `Upgrade ke ${newProfile.name}`,
          expiryMinutes: 1440,
          paymentMethod: 'SP', // Default QRIS
        });
        paymentUrl = result.paymentUrl;
      } else if (gateway === 'tripay') {
        const tripay = createTripayClient(
          gatewayConfig!.tripayMerchantCode || '',
          gatewayConfig!.tripayApiKey || '',
          gatewayConfig!.tripayPrivateKey || '',
          gatewayConfig!.tripayEnvironment === 'sandbox'
        );

        const result = await tripay.createTransaction({
          method: 'QRIS',
          merchantRef: orderId,
          amount: invoice.amount,
          customerName: pppoeUser.name,
          customerEmail: customerEmail,
          customerPhone: pppoeUser.phone,
          orderItems: [
            {
              name: `Upgrade ke ${newProfile.name}`,
              price: newProfile.price,
              quantity: 1,
            },
          ],
          returnUrl: `${appBaseUrl}/customer`,
          expiredTime: 86400,
        });

        if (result.success && result.data) {
          paymentUrl = result.data.checkout_url || result.data.pay_url || '';
          reference = result.data.reference;
        } else {
          throw new Error(result.message || 'Failed to create Tripay payment');
        }
      }

      if (paymentUrl) {
        await prisma.invoice.update({
          where: { id: invoice.id },
          data: { paymentLink: paymentUrl }
        });
        await recordPendingPayment({ gateway, orderId, amount: invoice.amount, transactionId: reference });
      }

    } catch (paymentError: any) {
      console.error('Payment creation error:', paymentError);
      // Don't fail the whole request, just log the error
      // User can still pay manually
    }

    return NextResponse.json({
      success: true,
      message: 'Permintaan upgrade berhasil dibuat',
      invoice: {
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        amount: invoice.amount,
        paymentToken: invoice.paymentToken
      },
      paymentUrl: paymentUrl
    });

  } catch (error: any) {
    console.error('Upgrade error:', error);
    return NextResponse.json(
      { error: error.message || 'Gagal memproses permintaan upgrade' },
      { status: 500 }
    );
  }
}
