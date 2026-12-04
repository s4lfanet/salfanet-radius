import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { prisma } from '@/server/db/client';
import { recordInvoiceIncome } from '@/server/services/billing/invoice-income.service';
import { expiryForInvoicePayment } from '@/server/services/billing/first-period';
import { nowWIB } from '@/lib/timezone';
import { sendPaymentSuccess } from '@/server/services/notifications/whatsapp-templates.service';
import { sendPushToUser } from '@/server/services/notifications/push-templates.service';
import { EmailService } from '@/server/services/notifications/email.service';
import { managePppSecret, shouldManagePppSecretForSuspend, kickPppoeSession } from '@/server/services/mikrotik/ppp-secret.service';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authCheck = await requirePermission('invoices.edit');
    if (!authCheck.authorized) return authCheck.response;

    const { id } = await context.params;

    // Fetch user with profile data needed for RADIUS restoration
    const userRecord = await prisma.pppoeUser.findUnique({
      where: { id },
      select: {
        username: true,
        name: true,
        phone: true,
        email: true,
        customerId: true,
        password: true,
        ipAddress: true,
        createdAt: true,
        expiredAt: true,
        status: true,
        profileId: true,
        subscriptionType: true,
        postpaidIsolirMode: true,
        billingDay: true,
        profile: { select: { groupName: true, name: true, validityUnit: true, validityValue: true } },
        router: { select: { id: true, authMode: true } },
      },
    });

    if (!userRecord) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Get unpaid invoices for user
    const unpaidInvoices = await prisma.invoice.findMany({
      where: {
        userId: id,
        status: { in: ['PENDING', 'OVERDUE'] },
      },
      orderBy: { dueDate: 'asc' },
    });

    if (unpaidInvoices.length === 0) {
      return NextResponse.json(
        { error: 'No unpaid invoices found' },
        { status: 404 }
      );
    }

    const now = new Date();
    const nowLocal = nowWIB();

    // ─── ATOMIC: mark invoices paid + create transaction records ────────────────
    // Use updateMany with status condition to prevent double-processing under
    // concurrent requests. Only invoices still PENDING/OVERDUE will be updated.
    // Transaction records are created only for invoices that were actually marked
    // paid in this call — preventing duplicate financial records.
    const result = await prisma.$transaction(async (tx) => {
      // Atomic conditional update — only updates invoices still PENDING/OVERDUE
      const markResult = await tx.invoice.updateMany({
        where: {
          userId: id,
          status: { in: ['PENDING', 'OVERDUE'] },
        },
        data: {
          status: 'PAID',
          paidAt: now,
        },
      });

      const markedCount = markResult.count;

      if (markedCount === 0) {
        return { markedCount: 0, totalAmount: 0, alreadyProcessed: true as const };
      }

      // Re-fetch the invoices that were just marked paid (for transaction records)
      const markedInvoices = await tx.invoice.findMany({
        where: {
          userId: id,
          status: 'PAID',
          paidAt: now,
        },
        orderBy: { dueDate: 'asc' },
      });

      const totalAmount = markedInvoices.reduce((sum, inv) => sum + inv.amount, 0);

      // One Riwayat Transaksi row per invoice, in the same category and with
      // the same INV- reference as gateway and collector payments. This used
      // a separate 'Subscription' category, so the PPPoE income total on the
      // Riwayat Transaksi page left these payments out.
      for (const invoice of markedInvoices) {
        await recordInvoiceIncome(tx, {
          invoiceNumber: invoice.invoiceNumber,
          amount: invoice.amount,
          customerName: userRecord.name || userRecord.username,
          profileName: userRecord.profile?.name,
          notes: 'Ditandai lunas oleh admin',
          date: now,
        });
      }

      // Extend the subscription for each invoice, oldest first, exactly as the Tagihan
      // page and the gateway do (prepaid: + package validity; postpaid: next billing
      // day / payment date; a package-change invoice keeps the expiry and switches the
      // package; a first-period invoice keeps the expiry the customer was created with).
      let runningExpiry: Date | null = userRecord.expiredAt;
      let targetProfileId = userRecord.profileId;
      let targetProfileName = userRecord.profile?.name || '';
      let targetGroupName = userRecord.profile?.groupName || '';
      const paidNumbers: string[] = [];
      const paidIds: string[] = [];
      for (const invoice of markedInvoices) {
        paidNumbers.push(invoice.invoiceNumber);
        paidIds.push(invoice.id);
        const fees = invoice.additionalFees as { items?: Array<{ metadata?: { type?: string; newPackageId?: string } }> } | null;
        const pkgItem = fees?.items?.find((item) => (item.metadata?.type === 'package_change' || item.metadata?.type === 'package_upgrade') && item.metadata?.newPackageId);
        if (pkgItem?.metadata?.newPackageId) {
          const next = await tx.pppoeProfile.findUnique({ where: { id: pkgItem.metadata.newPackageId }, select: { id: true, name: true, groupName: true } });
          if (next) {
            targetProfileId = next.id;
            targetProfileName = next.name;
            targetGroupName = next.groupName;
          }
          continue; // package change: expiry preserved
        }
        if (userRecord.profile) {
          runningExpiry = await expiryForInvoicePayment(
            tx,
            { id, createdAt: userRecord.createdAt, expiredAt: runningExpiry, subscriptionType: userRecord.subscriptionType, postpaidIsolirMode: userRecord.postpaidIsolirMode, billingDay: userRecord.billingDay },
            invoice.id,
            invoice.dueDate,
            userRecord.profile,
            nowLocal,
          );
        }
      }

      // Update user: active again, with the new expiry (and package, if it changed)
      await tx.pppoeUser.update({
        where: { id },
        data: {
          status: 'active',
          ...(runningExpiry ? { expiredAt: runningExpiry } : {}),
          ...(targetProfileId !== userRecord.profileId ? { profileId: targetProfileId } : {}),
        },
        select: { username: true },
      });

      return {
        markedCount,
        totalAmount,
        alreadyProcessed: false as const,
        newExpiredAt: runningExpiry,
        paidNumbers,
        paidIds,
        targetProfileName,
        targetGroupName,
      };
    });

    if (result.alreadyProcessed) {
      return NextResponse.json(
        { error: 'No pending invoices found (already processed)' },
        { status: 409 }
      );
    }

    const { markedCount, totalAmount, newExpiredAt, paidNumbers, paidIds, targetProfileName, targetGroupName } = result;

    // Admin notification feed — this button settles an invoice directly
    // (e.g. cash at the counter) with no customer-submitted proof and no
    // payment-gateway webhook, so it was never surfacing anywhere.
    try {
      const { NotificationService } = await import('@/server/services/notifications/dispatcher.service');
      await NotificationService.notifyPaymentReceived({
        amount: totalAmount,
        customerName: userRecord.name,
        customerUsername: userRecord.username,
        gateway: 'manual',
      });
    } catch (e: any) {
      console.error('[MarkPaid] Admin notification error:', e?.message || e);
    }

    // Payment confirmation to the customer (WhatsApp, email, app push) and to the
    // collectors of that customer, like every other payment channel. Best effort.
    try {
      const invoiceNumbers = paidNumbers.join(', ');
      if (userRecord.phone) {
        await sendPaymentSuccess({
          customerName: userRecord.name,
          customerPhone: userRecord.phone,
          customerId: userRecord.customerId || undefined,
          username: userRecord.username,
          password: userRecord.password,
          profileName: targetProfileName,
          invoiceNumber: invoiceNumbers,
          amount: totalAmount,
          newExpiredAt,
        }).catch((e: unknown) => console.error('[MarkPaid] WhatsApp error:', e instanceof Error ? e.message : e));
      }
      if (userRecord.email) {
        const company = await prisma.company.findFirst();
        await EmailService.sendPaymentConfirmation({
          email: userRecord.email,
          customerName: userRecord.name,
          customerUsername: userRecord.username,
          invoiceNumber: invoiceNumbers,
          amount: totalAmount,
          paymentMethod: 'Manual',
          companyName: company?.name || '',
          companyPhone: company?.phone || '',
          newExpiredAt: newExpiredAt ? newExpiredAt.toISOString() : '',
        }).catch((e: unknown) => console.error('[MarkPaid] Email error:', e instanceof Error ? e.message : e));
      }
      const pushCompany = await prisma.company.findFirst();
      await sendPushToUser(id, 'payment-success', {
        customerName: userRecord.name,
        username: userRecord.username,
        invoiceNumber: invoiceNumbers,
        amount: totalAmount,
        profileName: targetProfileName,
        expiredDate: newExpiredAt ?? undefined,
        companyName: pushCompany?.name || '',
        companyPhone: pushCompany?.phone || '',
      }).catch((e: unknown) => console.error('[MarkPaid] Push error:', e instanceof Error ? e.message : e));
      const { notifyCollectorsCustomerPaid } = await import('@/server/services/collector-notification.service');
      await notifyCollectorsCustomerPaid({ userId: id, invoiceNumber: invoiceNumbers, amount: totalAmount });
      // First bill of a new customer: the service is on now, so they get their account info.
      for (const paidId of paidIds) await (await import('@/server/services/notifications/first-activation.service')).notifyFirstActivation(paidId);
    } catch (e: unknown) {
      console.error('[MarkPaid] Customer notification error:', e instanceof Error ? e.message : e);
    }

    // Restore RADIUS tables so the user reconnects with correct profile.
    // Critical when user was isolated (radusergroup = 'isolir') — without this
    // they would still get restricted isolir access even after paying.
    // Restore RADIUS/MikroTik and kick the session only when the customer was cut off or changed
    // package; paying on time must not disconnect a customer who is online.
    const wasCutOff = ['isolated', 'suspended', 'blocked', 'stop', 'expired'].includes((userRecord.status || '').toLowerCase());
    const packageChanged = !!userRecord.profile && targetGroupName !== '' && targetGroupName !== userRecord.profile.groupName;
    if (userRecord.profile && (wasCutOff || packageChanged)) {
      const groupName = targetGroupName || userRecord.profile.groupName;
      const nasIdentifier = userRecord.router?.id || null;
      try {
        // Remove any old rejection/suspension markers — scoped by nas_identifier
        await prisma.radcheck.deleteMany({
          where: { username: userRecord.username, attribute: 'Auth-Type', ...(nasIdentifier ? { nas_identifier: nasIdentifier } : {}) },
        });
        await prisma.radcheck.deleteMany({
          where: { username: userRecord.username, attribute: 'NAS-IP-Address', ...(nasIdentifier ? { nas_identifier: nasIdentifier } : {}) },
        });
        await prisma.radreply.deleteMany({
          where: { username: userRecord.username, attribute: 'Reply-Message', ...(nasIdentifier ? { nas_identifier: nasIdentifier } : {}) },
        });

        // Ensure password exists in radcheck — with nas_identifier
        await prisma.$executeRaw`
          INSERT INTO radcheck (username, attribute, op, value, nas_identifier)
          VALUES (${userRecord.username}, 'Cleartext-Password', ':=', ${userRecord.password}, ${nasIdentifier})
          ON DUPLICATE KEY UPDATE value = ${userRecord.password}
        `;

        // Restore original subscription group — scoped by nas_identifier
        await prisma.$executeRaw`
          DELETE FROM radusergroup WHERE username = ${userRecord.username} AND (${nasIdentifier} IS NULL OR nas_identifier = ${nasIdentifier})
        `;
        await prisma.$executeRaw`
          INSERT INTO radusergroup (username, groupname, priority, nas_identifier)
          VALUES (${userRecord.username}, ${groupName}, 1, ${nasIdentifier})
        `;

        // Restore static IP — scoped by nas_identifier
        await prisma.$executeRaw`
          DELETE FROM radreply WHERE username = ${userRecord.username} AND attribute = 'Framed-IP-Address' AND (${nasIdentifier} IS NULL OR nas_identifier = ${nasIdentifier})
        `;
        if (userRecord.ipAddress) {
          await prisma.$executeRaw`
            INSERT INTO radreply (username, attribute, op, value, nas_identifier)
            VALUES (${userRecord.username}, 'Framed-IP-Address', ':=', ${userRecord.ipAddress}, ${nasIdentifier})
            ON DUPLICATE KEY UPDATE value = ${userRecord.ipAddress}
          `;
        }

        // Restore PPP secret / hotspot user in MikroTik (critical for local mode)
        // Based on connectionType: PPPoE → restore secret profile, Hotspot → re-enable user
        if (userRecord.router?.id && shouldManagePppSecretForSuspend(userRecord.router.authMode)) {
          // Need to fetch connectionType since userRecord select doesn't include it
          const connType = await prisma.pppoeUser.findUnique({
            where: { id },
            select: { connectionType: true },
          }).then(u => u?.connectionType || 'PPPOE');

          if (connType === 'HOTSPOT') {
            const { manageHotspotUser, kickHotspotSession } = await import('@/server/services/mikrotik/arp-hotspot.service');
            manageHotspotUser(userRecord.router.id, 'update', {
              username: userRecord.username,
              password: userRecord.password,
              disabled: false,
            }).then((r) => {
              console.log(`[MarkPaid] Hotspot re-enabled for ${userRecord.username}: ${r.message}`);
            }).catch((e) => {
              console.error(`[MarkPaid] Hotspot re-enable failed for ${userRecord.username}:`, e?.message || e);
            });

            kickHotspotSession(userRecord.router.id, userRecord.username).then((kicked) => {
              console.log(`[MarkPaid] Kicked ${kicked} hotspot session(s) for ${userRecord.username}`);
            }).catch((e) => {
              console.error(`[MarkPaid] Hotspot kick failed for ${userRecord.username}:`, e?.message || e);
            });
          } else {
            managePppSecret(userRecord.router.id, 'enable', {
              username: userRecord.username,
              password: userRecord.password,
              profile: groupName,
            }).then((r) => {
              console.log(`[MarkPaid] PPP secret restored to "${groupName}" for ${userRecord.username}: ${r.message}`);
            }).catch((e) => {
              console.error(`[MarkPaid] PPP secret restore failed for ${userRecord.username}:`, e?.message || e);
            });

            // Kick active session so user reconnects with restored profile
            kickPppoeSession(userRecord.router.id, userRecord.username).then((kicked) => {
              console.log(`[MarkPaid] Kicked ${kicked} session(s) for ${userRecord.username}`);
            }).catch((e) => {
              console.error(`[MarkPaid] Kick failed for ${userRecord.username}:`, e?.message || e);
            });
          }
        }

        // Send CoA disconnect so user immediately reconnects with restored profile
        const { disconnectPPPoEUser } = await import('@/server/services/radius/coa-handler.service');
        const coaResult = await disconnectPPPoEUser(userRecord.username);
        console.log(`[MarkPaid] RADIUS restored + CoA disconnect for ${userRecord.username}:`, coaResult);
      } catch (radiusError: any) {
        console.error('[MarkPaid] RADIUS restore error (non-fatal):', radiusError?.message);
      }
    }

    return NextResponse.json({
      success: true,
      markedCount,
      totalAmount,
      message: `${markedCount} tagihan telah dibayar (Total: Rp ${totalAmount.toLocaleString('id-ID')})`,
    });
  } catch (error) {
    console.error('Mark paid error:', error);
    return NextResponse.json(
      { error: 'Failed to mark invoices as paid' },
      { status: 500 }
    );
  }
}
