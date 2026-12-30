import { NextRequest, NextResponse } from 'next/server';
import { requirePermission } from '@/server/middleware/api-auth';
import { prisma } from '@/server/db/client';
import { WhatsAppService } from '@/server/services/notifications/whatsapp.service';
import { EmailService } from '@/server/services/notifications/email.service';
import { generateTransactionId } from '@/server/services/billing/invoice.service';
import { disconnectPPPoEUser } from '@/server/services/radius/coa-handler.service';
import { managePppSecret, shouldManagePppSecretForSuspend, kickPppoeSession } from '@/server/services/mikrotik/ppp-secret.service';
import { sendPushToUser } from '@/server/services/notifications/push-templates.service';
import { toUTC, nowWIB, getCurrentTimezone } from '@/lib/timezone';
import { createAdminNotification } from '@/server/services/notifications/admin-notification.service';
import { expiryAfterPayment } from '@/server/services/billing/invoice-schedule';
import { expiryForInvoicePayment } from '@/server/services/billing/first-period';
import { createLogger } from '@/lib/logger';

const log = createLogger('manual-payments');

function formatBankAccountsWA(bankAccounts: any): string {
  if (!bankAccounts) return '';
  let accounts: Array<{ bankName?: string; bank?: string; accountNumber?: string; accountName?: string }> = [];
  try {
    accounts = Array.isArray(bankAccounts) ? bankAccounts : JSON.parse(String(bankAccounts));
  } catch { return ''; }
  if (!accounts.length) return '';
  const lines = accounts.map(a =>
    `🏦 ${a.bankName || a.bank || '-'}\n   📋 No. Rek: ${a.accountNumber || '-'}\n   👤 A/N: ${a.accountName || '-'}`
  );
  return `━━━━━━━━━━━━━━━━━━━━━━\n🏦 *Transfer Manual ke Rekening:*\n${lines.join('\n\n')}`;
}

function formatBankAccountsHtml(bankAccounts: any): string {
  if (!bankAccounts) return '';
  let accounts: Array<{ bankName?: string; bank?: string; accountNumber?: string; accountName?: string }> = [];
  try {
    accounts = Array.isArray(bankAccounts) ? bankAccounts : JSON.parse(String(bankAccounts));
  } catch { return ''; }
  if (!accounts.length) return '';
  const rows = accounts.map(a =>
    `<tr><td style="padding:8px;border:1px solid #bae6fd;">${a.bankName || a.bank || '-'}</td><td style="padding:8px;border:1px solid #bae6fd;">${a.accountNumber || '-'}</td><td style="padding:8px;border:1px solid #bae6fd;">${a.accountName || '-'}</td></tr>`
  ).join('');
  return `<div style="margin:20px 0;"><p style="font-weight:bold;">💳 Informasi Rekening Pembayaran:</p><table style="width:100%;border-collapse:collapse;background:#f0f9ff;"><thead><tr><th style="padding:8px;border:1px solid #bae6fd;background:#e0f2fe;">Bank</th><th style="padding:8px;border:1px solid #bae6fd;background:#e0f2fe;">No. Rekening</th><th style="padding:8px;border:1px solid #bae6fd;background:#e0f2fe;">Atas Nama</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

// GET - Get single manual payment
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('invoices.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const manualPayment = await prisma.manualPayment.findUnique({
      where: { id },
      include: {
        invoice: true,
        user: {
          include: {
            profile: true,
            area: true,
            router: { select: { id: true } },
          },
        },
      },
    });
    
    if (!manualPayment) {
      return NextResponse.json(
        { success: false, error: 'Manual payment not found' },
        { status: 404 }
      );
    }
    
    return NextResponse.json({
      success: true,
      data: manualPayment,
    });
  } catch (error) {
    log.error('Get manual payment error', error);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch manual payment' },
      { status: 500 }
    );
  }
}

// PATCH - Approve or reject manual payment
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('invoices.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;
    const body = await request.json();
    const { action: rawAction, rejectionReason } = body;
    const action = typeof rawAction === 'string' ? rawAction.toUpperCase() : rawAction;

    const session = authCheck.session;
    const approvedBy = (session.user as any)?.name || session.user?.email || 'Admin';

    if (!action || (action !== 'APPROVE' && action !== 'REJECT')) {
      return NextResponse.json(
        { success: false, error: 'Invalid action' },
        { status: 400 }
      );
    }
    
    if (action === 'REJECT' && !rejectionReason) {
      return NextResponse.json(
        { success: false, error: 'Rejection reason is required' },
        { status: 400 }
      );
    }
    
    const manualPayment = await prisma.manualPayment.findUnique({
      where: { id },
      include: {
        invoice: true,
        user: {
          include: {
            profile: true,
            area: true,
            router: { select: { id: true } },
          },
        },
      },
    });
    
    if (!manualPayment) {
      return NextResponse.json(
        { success: false, error: 'Manual payment not found' },
        { status: 404 }
      );
    }
    
    if (manualPayment.status !== 'PENDING') {
      return NextResponse.json(
        { success: false, error: 'Manual payment already processed' },
        { status: 400 }
      );
    }
    
    if (action === 'APPROVE') {
      // Approve payment
      const company = await prisma.company.findFirst();

      // Compute expiry before transaction (reads)
      const now = nowWIB();
      const currentExpiry = manualPayment.user.expiredAt || now;
      const validityValue = manualPayment.user.profile?.validityValue ?? 1;
      const validityUnit = manualPayment.user.profile?.validityUnit ?? 'MONTHS';

      const newExpiry = manualPayment.invoiceId
        ? await expiryForInvoicePayment(prisma, manualPayment.user, manualPayment.invoiceId, manualPayment.invoice?.dueDate, { validityUnit, validityValue }, now)
        : expiryAfterPayment(manualPayment.user, { validityUnit, validityValue }, null, now);

      // ============================================
      // CHECK FOR PACKAGE CHANGE IN INVOICE METADATA
      // ============================================
      let newProfileId = manualPayment.user.profileId;
      let newProfileData = manualPayment.user.profile;
      let isPackageChange = false;
      if (manualPayment.invoice && manualPayment.invoice.additionalFees) {
        try {
          const fees = manualPayment.invoice.additionalFees as any;
          if (fees.items && Array.isArray(fees.items)) {
            const pkgItem = fees.items.find((item: any) =>
              (item.metadata?.type === 'package_change' || item.metadata?.type === 'package_upgrade') &&
              item.metadata?.newPackageId
            );
            if (pkgItem) {
              isPackageChange = true;
              newProfileId = pkgItem.metadata.newPackageId;
              // newProfileId is a string here — just reassigned from metadata.newPackageId,
              // which the .find() predicate above already checked is truthy
              const foundProfile = await prisma.pppoeProfile.findUnique({ where: { id: newProfileId as string } });
              if (foundProfile) {
                newProfileData = foundProfile as any;
                log.info(`[Manual Payment APPROVE] Package change: ${pkgItem.metadata.oldPackageName} → ${pkgItem.metadata.newPackageName} (expiry PRESERVED)`);
              }
            }
          }
        } catch (e) {
          log.error('[Manual Payment APPROVE] Failed to parse additionalFees', e);
        }
      }

      // For package change: preserve existing expiredAt, do NOT extend
      const finalExpiry = isPackageChange ? currentExpiry : toUTC(newExpiry);
      const paymentId = await generateTransactionId();
      const approvedAt = new Date();

      // Snapshot password BEFORE transaction to detect unexpected changes
      const passwordBefore = manualPayment.user.password;

      // Atomic transaction: all related records written together
      // Use updateMany with status condition to prevent double-approval under
      // concurrent requests. If another request already approved/rejected this
      // payment, the conditional update returns count=0 and we abort.
      const approveResult = await prisma.$transaction(async (tx) => {
        // ── Step 1: Atomic conditional update — PENDING → APPROVED ───────────────
        const claimResult = await tx.manualPayment.updateMany({
          where: { id, status: 'PENDING' },
          data: {
            status: 'APPROVED',
            approvedBy,
            approvedAt,
          },
        });

        if (claimResult.count === 0) {
          return { alreadyProcessed: true as const };
        }

        // ── Step 2: Atomic conditional invoice update — only if not already PAID ──
        const invoiceResult = await tx.invoice.updateMany({
          where: { id: manualPayment.invoiceId, status: { not: 'PAID' } },
          data: {
            status: 'PAID',
            paidAt: approvedAt,
          },
        });

        // If invoice was already PAID (by webhook or another path), still proceed
        // with user update — but don't create duplicate payment record
        if (invoiceResult.count > 0) {
          // ── Step 3: Update user expiry/status ───────────────────────────────────
          await tx.pppoeUser.update({
            where: { id: manualPayment.userId },
            data: {
              expiredAt: finalExpiry,
              status: 'active',
              lastPaymentDate: approvedAt,
              ...(newProfileId !== manualPayment.user.profileId && { profileId: newProfileId }),
            },
          });

          // ── Step 4: Create payment record (only if invoice wasn't already paid) ──
          const existingPayment = await tx.payment.findUnique({
            where: { invoiceId: manualPayment.invoiceId },
          });

          if (existingPayment) {
            await tx.payment.update({
              where: { id: existingPayment.id },
              data: { status: 'success', method: 'manual_transfer', paidAt: approvedAt },
            });
          } else {
            await tx.payment.create({
              data: {
                id: paymentId,
                invoiceId: manualPayment.invoiceId,
                amount: manualPayment.invoice.amount,
                method: 'manual_transfer',
                status: 'success',
                paidAt: approvedAt,
              },
            });
          }
        }

        return { alreadyProcessed: false as const };
      });

      if (approveResult.alreadyProcessed) {
        return NextResponse.json(
          { success: false, error: 'Manual payment already processed' },
          { status: 409 }
        );
      }

      // Verify pppoe_users.password was NOT changed by the transaction or any DB trigger
      const userAfterTx = await prisma.pppoeUser.findUnique({
        where: { id: manualPayment.userId },
        select: { password: true },
      });
      if (userAfterTx && userAfterTx.password !== passwordBefore) {
        log.error(`[Manual Payment APPROVE] BUG DETECTED: pppoe_users.password changed unexpectedly for user ${manualPayment.user.username}!`, { before_length: passwordBefore.length, after_length: userAfterTx.password.length, userId: manualPayment.userId });
      } else {
        log.info(`[Manual Payment APPROVE] Password integrity OK for ${manualPayment.user.username} (pppoe_users.password unchanged)`);
      }

      // ============================================
      // SYNC RADIUS - Update group + CoA disconnect
      // ============================================
      try {
        const activeProfile = newProfileData;
        if (activeProfile && 'groupName' in activeProfile) {
          const nasIdentifier = manualPayment.user.routerId || null;
          // Update password in radcheck — scoped by nas_identifier
          await prisma.$executeRaw`
            INSERT INTO radcheck (username, attribute, op, value, nas_identifier)
            VALUES (${manualPayment.user.username}, 'Cleartext-Password', ':=', ${manualPayment.user.password}, ${nasIdentifier})
            ON DUPLICATE KEY UPDATE value = ${manualPayment.user.password}
          `;
          // Update radusergroup to new profile — scoped by nas_identifier
          await prisma.$executeRaw`
            DELETE FROM radusergroup WHERE username = ${manualPayment.user.username} AND (${nasIdentifier} IS NULL OR nas_identifier = ${nasIdentifier})
          `;
          await prisma.$executeRaw`
            INSERT INTO radusergroup (username, groupname, priority, nas_identifier)
            VALUES (${manualPayment.user.username}, ${(activeProfile as any).groupName}, 1, ${nasIdentifier})
          `;
          // Remove isolation entries — scoped by nas_identifier
          await prisma.radcheck.deleteMany({
            where: { username: manualPayment.user.username, attribute: 'Auth-Type', ...(nasIdentifier ? { nas_identifier: nasIdentifier } : {}) }
          });
          await prisma.radreply.deleteMany({
            where: { username: manualPayment.user.username, attribute: 'Reply-Message', ...(nasIdentifier ? { nas_identifier: nasIdentifier } : {}) }
          });
          // Local-auth NAS: MikroTik is the auth source, so the PPP secret / hotspot user must be
          // re-enabled with the customer's profile (it was on 'isolir' or disabled) and the old
          // session kicked. CoA does not reach sessions authenticated locally.
          try {
            const mk = await prisma.pppoeUser.findUnique({
              where: { id: manualPayment.userId },
              select: { connectionType: true, router: { select: { id: true, authMode: true } } },
            });
            if (mk?.router?.id && shouldManagePppSecretForSuspend(mk.router.authMode)) {
              if (mk.connectionType === 'HOTSPOT') {
                const { manageHotspotUser, kickHotspotSession } = await import('@/server/services/mikrotik/arp-hotspot.service');
                await manageHotspotUser(mk.router.id, 'update', { username: manualPayment.user.username, password: manualPayment.user.password, disabled: false });
                await kickHotspotSession(mk.router.id, manualPayment.user.username);
              } else {
                await managePppSecret(mk.router.id, 'enable', {
                  username: manualPayment.user.username,
                  password: manualPayment.user.password,
                  profile: (activeProfile as { groupName: string }).groupName,
                });
                await kickPppoeSession(mk.router.id, manualPayment.user.username);
              }
            }
          } catch (mkErr) {
            log.error('[Manual Payment APPROVE] MikroTik restore error', mkErr);
          }
          // CoA disconnect to force re-auth
          const coaResult = await disconnectPPPoEUser(manualPayment.user.username);
          log.info(`[Manual Payment APPROVE] CoA: ${coaResult.success ? 'disconnected for re-auth' : coaResult.error}`);
        }
      } catch (radiusErr) {
        log.error('[Manual Payment APPROVE] RADIUS sync error', radiusErr);
      }

      // ============================================
      // FCM PUSH NOTIFICATION TO CUSTOMER
      // ============================================
      try {
        await sendPushToUser(manualPayment.userId, 'payment-success', {
          customerName: manualPayment.user.name,
          username: manualPayment.user.username,
          invoiceNumber: manualPayment.invoice.invoiceNumber,
          amount: manualPayment.invoice.amount,
          profileName: (newProfileData as any)?.name || '',
          expiredDate: finalExpiry,
          companyName: company?.name || '',
          companyPhone: company?.phone || '',
        });
        const { notifyCollectorsCustomerPaid } = await import('@/server/services/collector-notification.service');
        await notifyCollectorsCustomerPaid({ userId: manualPayment.userId, invoiceNumber: manualPayment.invoice.invoiceNumber, amount: manualPayment.invoice.amount });
        // First bill of a new customer: the service is on now, so they get their account info.
        await (await import('@/server/services/notifications/first-activation.service')).notifyFirstActivation(manualPayment.invoice.id);
      } catch (pushErr) {
        log.error('[Manual Payment APPROVE] FCM push error', pushErr);
      }
      
      const customerName = manualPayment.user.name;
      const invoiceNumber = manualPayment.invoice.invoiceNumber;
      const amount = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
      }).format(manualPayment.invoice.amount);
      
      // WhatsApp notification
      const whatsappTemplate = await prisma.whatsapp_templates.findFirst({
        where: { type: 'manual-payment-approval' },
      });
      
      if (whatsappTemplate && whatsappTemplate.isActive) {
        let message = whatsappTemplate.message
          .replace(/{{customerName}}/g, customerName)
          .replace(/{{customerUsername}}/g, manualPayment.user.username)
          .replace(/{{customerId}}/g, (manualPayment.user as any)?.customerId || '-')
          .replace(/{{invoiceNumber}}/g, invoiceNumber)
          .replace(/{{amount}}/g, amount)
          .replace(/{{expiredDate}}/g, newExpiry.toLocaleDateString('id-ID', { timeZone: getCurrentTimezone() }))
          .replace(/{{profileName}}/g, (manualPayment.user as any)?.profile?.name || '-')
          .replace(/{{area}}/g, (manualPayment.user as any)?.area?.name || '-')
          .replace(/{{address}}/g, manualPayment.user.address || '-')
          .replace(/{{companyName}}/g, company?.name || '')
          .replace(/{{companyPhone}}/g, company?.phone || '')
          .replace(/{{bankAccounts}}/g, formatBankAccountsWA(company?.bankAccounts));
        
        try {
          const { sendWaReliable } = await import('@/server/services/notifications/wa-outbox.service');
          await sendWaReliable({ entityType: 'invoice_paid', entityId: invoiceNumber, phone: manualPayment.user.phone, message, label: `Bukti bayar ${invoiceNumber}` });
        } catch (error) {
          log.error('Failed to send WhatsApp notification', error);
        }
      }
      
      // Email notification
      if (manualPayment.user.email) {
        const emailTemplate = await prisma.emailTemplate.findFirst({
          where: { type: 'manual-payment-approval' },
        });
        
        if (emailTemplate && emailTemplate.isActive) {
          const variables = {
            customerName,
            customerId: (manualPayment.user as any)?.customerId || '-',
            customerUsername: manualPayment.user.username,
            invoiceNumber,
            amount,
            expiredDate: newExpiry.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: getCurrentTimezone() }),
            profileName: (manualPayment.user as any)?.profile?.name || '-',
            area: (manualPayment.user as any)?.area?.name || '-',
            address: manualPayment.user.address || '-',
            companyName: company?.name || '',
            companyPhone: company?.phone || '',
            companyEmail: company?.email || '',
            baseUrl: company?.baseUrl || '',
            bankAccounts: formatBankAccountsHtml(company?.bankAccounts),
          };

          try {
            let emailBody = emailTemplate.htmlBody;
            for (const [key, value] of Object.entries(variables)) {
              emailBody = emailBody.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
            }
            
            await EmailService.send({
              to: manualPayment.user.email,
              toName: customerName,
              subject: emailTemplate.subject,
              html: emailBody,
            });
          } catch (error) {
            log.error('Failed to send email notification', error);
          }
        }
      }
      
      const pkgChangeMsg = newProfileId !== manualPayment.user.profileId
        ? ` | Paket diubah ke ${(newProfileData as any)?.name || newProfileId}`
        : '';
      await createAdminNotification({
        data: {
          type: 'manual_payment_approved',
          title: 'Pembayaran Disetujui',
          message: `Pembayaran manual untuk ${customerName} (${invoiceNumber}) telah disetujui${pkgChangeMsg}`,
          link: `/admin/manual-payments`,
          createdAt: nowWIB(),
        },
      });
      
      return NextResponse.json({
        success: true,
        message: 'Manual payment approved successfully',
        packageChanged: newProfileId !== manualPayment.user.profileId,
        newProfileId: newProfileId !== manualPayment.user.profileId ? newProfileId : undefined,
      });
    } else {
      // Reject payment
      const company = await prisma.company.findFirst();
      
      await prisma.manualPayment.update({
        where: { id },
        data: {
          status: 'REJECTED',
          rejectionReason,
          approvedBy,
          approvedAt: new Date(),
        },
      });
      
      const customerName = manualPayment.user.name;
      const invoiceNumber = manualPayment.invoice.invoiceNumber;
      const amount = new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
      }).format(manualPayment.invoice.amount);
      
      // WhatsApp notification
      const whatsappTemplate = await prisma.whatsapp_templates.findFirst({
        where: { type: 'manual-payment-rejection' },
      });
      
      if (whatsappTemplate && whatsappTemplate.isActive) {
        let message = whatsappTemplate.message
          .replace(/{{customerName}}/g, customerName)
          .replace(/{{customerUsername}}/g, manualPayment.user.username)
          .replace(/{{customerId}}/g, (manualPayment.user as any)?.customerId || '-')
          .replace(/{{invoiceNumber}}/g, invoiceNumber)
          .replace(/{{amount}}/g, amount)
          .replace(/{{rejectionReason}}/g, rejectionReason)
          .replace(/{{paymentLink}}/g, `${company?.baseUrl}/pay-manual?token=${manualPayment.invoice.paymentToken}`)
          .replace(/{{profileName}}/g, (manualPayment.user as any)?.profile?.name || '-')
          .replace(/{{area}}/g, (manualPayment.user as any)?.area?.name || '-')
          .replace(/{{companyName}}/g, company?.name || '')
          .replace(/{{companyPhone}}/g, company?.phone || '')
          .replace(/{{bankAccounts}}/g, formatBankAccountsWA(company?.bankAccounts));
        
        try {
          await WhatsAppService.sendMessage({ phone: manualPayment.user.phone, message });
        } catch (error) {
          log.error('Failed to send WhatsApp notification', error);
        }
      }
      
      // Email notification
      if (manualPayment.user.email) {
        const emailTemplate = await prisma.emailTemplate.findFirst({
          where: { type: 'manual-payment-rejection' },
        });
        
        if (emailTemplate && emailTemplate.isActive) {
          const variables = {
            customerName,
            customerId: (manualPayment.user as any)?.customerId || '-',
            customerUsername: manualPayment.user.username,
            invoiceNumber,
            amount,
            rejectionReason,
            paymentLink: `${company?.baseUrl}/pay-manual?token=${manualPayment.invoice.paymentToken}`,
            profileName: (manualPayment.user as any)?.profile?.name || '-',
            area: (manualPayment.user as any)?.area?.name || '-',
            companyName: company?.name || '',
            companyPhone: company?.phone || '',
            companyEmail: company?.email || '',
            baseUrl: company?.baseUrl || '',
            bankAccounts: formatBankAccountsHtml(company?.bankAccounts),
          };
          
          try {
            let emailBody = emailTemplate.htmlBody;
            for (const [key, value] of Object.entries(variables)) {
              emailBody = emailBody.replace(new RegExp(`{{${key}}}`, 'g'), String(value));
            }
            
            await EmailService.send({
              to: manualPayment.user.email,
              toName: customerName,
              subject: emailTemplate.subject,
              html: emailBody,
            });
          } catch (error) {
            log.error('Failed to send email notification', error);
          }
        }
      }
      
      await createAdminNotification({
        data: {
          type: 'manual_payment_rejected',
          title: 'Pembayaran Ditolak',
          message: `Pembayaran manual untuk ${customerName} (${invoiceNumber}) ditolak: ${rejectionReason}`,
          link: `/admin/manual-payments`,
          createdAt: nowWIB(),
        },
      });

      // ============================================
      // FCM PUSH NOTIFICATION TO CUSTOMER (REJECT)
      // ============================================
      try {
        await sendPushToUser(manualPayment.userId, 'payment-rejected', {
          customerName: manualPayment.user.name,
          invoiceNumber: manualPayment.invoice.invoiceNumber,
          amount: manualPayment.invoice.amount,
          customBody: rejectionReason,
          companyName: company?.name || '',
          companyPhone: company?.phone || '',
        });
      } catch (pushErr) {
        log.error('[Manual Payment REJECT] FCM push error', pushErr);
      }

      return NextResponse.json({
        success: true,
        message: 'Manual payment rejected',
      });
    }
  } catch (error) {
    log.error('Process manual payment error', error);
    return NextResponse.json(
      { success: false, error: 'Failed to process manual payment' },
      { status: 500 }
    );
  }
}

// DELETE - Delete manual payment (admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const authCheck = await requirePermission('invoices.edit');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { id } = await params;

    await prisma.manualPayment.delete({
      where: { id },
    });
    
    return NextResponse.json({
      success: true,
      message: 'Manual payment deleted successfully',
    });
  } catch (error) {
    log.error('Delete manual payment error', error);
    return NextResponse.json(
      { success: false, error: 'Failed to delete manual payment' },
      { status: 500 }
    );
  }
}
