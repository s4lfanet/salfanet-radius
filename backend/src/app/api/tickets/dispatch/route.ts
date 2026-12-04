import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { WhatsAppService } from '@/server/services/notifications/whatsapp.service';
import { createAdminNotification } from '@/server/services/notifications/admin-notification.service';

function generateTicketNumber(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `TKT${year}${month}${random}`;
}



export async function POST(req: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.edit');
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const {
      customerId,
      customerName,
      customerPhone,
      customerAddress,
      subject,
      description,
      categoryId,
      priority,
      routerId,
      oltId,
      odcId,
      odpId,
      latitude,
      longitude,
      attachments,
      areaId,
      technicianIds,
    } = body;

    if (!customerName?.trim() || !customerPhone?.trim() || !subject?.trim() || !description?.trim()) {
      return NextResponse.json({ error: 'customerName, customerPhone, subject, description wajib diisi' }, { status: 400 });
    }

    // Recipients: every active technician, or only the ones the admin picked.
    const [adminTechnicians, fieldTechnicians, areaRow] = await Promise.all([
      prisma.adminUser.findMany({ where: { role: 'TECHNICIAN', isActive: true }, select: { id: true, name: true, phone: true } }),
      prisma.technician.findMany({ where: { isActive: true }, select: { id: true, name: true, phoneNumber: true } }),
      areaId ? prisma.pppoeArea.findUnique({ where: { id: String(areaId) }, select: { id: true, name: true } }) : Promise.resolve(null),
    ]);
    if (areaId && !areaRow) {
      return NextResponse.json({ error: 'Area tidak ditemukan' }, { status: 400 });
    }

    // Merge, deduplicate by phone
    const seenPhones = new Set<string>();
    const allTechnicians = [
      ...adminTechnicians
        .filter((u) => u.phone)
        .map((u) => { seenPhones.add(u.phone!); return { id: u.id, name: u.name, phoneNumber: u.phone! }; }),
      ...fieldTechnicians
        .filter((t) => t.phoneNumber && !seenPhones.has(t.phoneNumber))
        .map((t) => ({ id: t.id, name: t.name, phoneNumber: t.phoneNumber })),
    ];
    const pickedIds: string[] = Array.isArray(technicianIds) ? technicianIds.filter((x: unknown) => typeof x === 'string' && x) : [];
    const targeted = pickedIds.length > 0;
    const technicians = targeted ? allTechnicians.filter((t) => pickedIds.includes(t.id)) : allTechnicians;
    if (targeted && technicians.length === 0) {
      return NextResponse.json({ error: 'Teknisi yang dipilih tidak ditemukan atau tidak aktif' }, { status: 400 });
    }
    const recipientLabel = targeted ? `${technicians.length} teknisi terpilih` : 'semua teknisi';

    // Generate unique ticket number
    let ticketNumber = generateTicketNumber();
    for (let i = 0; i < 10; i++) {
      const exists = await prisma.ticket.findUnique({ where: { ticketNumber } });
      if (!exists) break;
      ticketNumber = generateTicketNumber();
    }

    // Build enriched description with infra context
    let enrichedDesc = description.trim();
    const enrichParts: string[] = [];

    if (routerId) {
      const router = await prisma.router.findUnique({ where: { id: routerId }, select: { name: true, nasname: true } });
      if (router) enrichParts.push(`📡 Router: ${router.name}${router.nasname ? ` (${router.nasname})` : ''}`);
    }
    if (oltId) {
      const olt = await prisma.networkOLT.findUnique({ where: { id: oltId }, select: { name: true, ipAddress: true } });
      if (olt) enrichParts.push(`🏗️ OLT: ${olt.name}${olt.ipAddress ? ` (${olt.ipAddress})` : ''}`);
    }
    if (odcId) {
      const odc = await prisma.networkODC.findUnique({ where: { id: odcId }, select: { name: true } });
      if (odc) enrichParts.push(`🔌 ODC: ${odc.name}`);
    }
    if (odpId) {
      const odp = await prisma.networkODP.findUnique({ where: { id: odpId }, select: { name: true } });
      if (odp) enrichParts.push(`📦 ODP: ${odp.name}`);
    }
    if (areaRow) enrichParts.push(`🗺️ Area gangguan: ${areaRow.name}`);
    if (customerAddress) enrichParts.push(`📍 Alamat: ${customerAddress}`);

    if (enrichParts.length > 0) {
      enrichedDesc = enrichedDesc + '\n\n--- Informasi Infrastruktur ---\n' + enrichParts.join('\n');
    }

    // Parse coordinates
    const lat = latitude ? parseFloat(latitude) : null;
    const lng = longitude ? parseFloat(longitude) : null;

    // Parse attachments (JSON array of file URLs)
    let attachmentJson: string | null = null;
    if (attachments) {
      if (typeof attachments === 'string') {
        attachmentJson = attachments;
      } else if (Array.isArray(attachments) && attachments.length > 0) {
        attachmentJson = JSON.stringify(attachments);
      }
    }

    // Create ticket
    const ticket = await prisma.ticket.create({
      data: {
        ticketNumber,
        customerId: customerId || null,
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        subject: subject.trim(),
        description: enrichedDesc,
        categoryId: categoryId || null,
        priority: priority || 'MEDIUM',
        status: 'OPEN',
        latitude: lat,
        longitude: lng,
        locationTag: customerAddress || null,
        attachments: attachmentJson,
        areaId: areaRow?.id ?? null,
        areaName: areaRow?.name ?? null,
        targetTechnicianIds: targeted ? JSON.stringify(technicians.map((t) => t.id)) : null,
      },
      include: {
        category: { select: { id: true, name: true, color: true } },
      },
    });

    // Create initial system message
    await prisma.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        senderType: 'SYSTEM',
        senderName: 'System',
        message: `Tiket #${ticketNumber} telah dibuat dan dikirim ke ${recipientLabel}${areaRow ? ` (area ${areaRow.name})` : ''}.`,
        isInternal: true,
      },
    });

    // Notify admin
    await createAdminNotification({
      data: {
        type: 'new_ticket',
        title: 'Tiket Baru — Dispatch ke Teknisi',
        message: `${customerName}: "${subject}" (#${ticketNumber}) dikirim ke ${recipientLabel}${areaRow ? ` (area ${areaRow.name})` : ''}`,
        link: `/admin/tickets/${ticket.id}`,
      },
    });

    // Send WA to all technicians via WhatsAppService (handles all provider types + failover)
    const priorityLabel: Record<string, string> = {
      LOW: '🟢 Rendah', MEDIUM: '🟡 Sedang', HIGH: '🟠 Tinggi', URGENT: '🔴 Urgent',
    };

    const waMessage = [
      `🎫 *TIKET BARU${targeted ? '' : ' - DISPATCH SEMUA TEKNISI'}*`,
      `📋 No. Tiket: *#${ticketNumber}*`,
      `👤 Pelanggan: *${customerName}*`,
      `📞 Telepon: ${customerPhone}`,
      customerAddress ? `📍 Alamat: ${customerAddress}` : null,
      areaRow ? `🗺️ Area gangguan: *${areaRow.name}*` : null,
      ``,
      `📝 Subjek: *${subject}*`,
      `⚠️ Prioritas: ${priorityLabel[priority || 'MEDIUM'] || priority}`,
      ticket.category ? `🏷️ Kategori: ${ticket.category.name}` : null,
      ``,
      enrichParts.length > 0 ? enrichParts.join('\n') : null,
      ``,
      `📄 Deskripsi:\n${description.trim().substring(0, 300)}${description.length > 300 ? '...' : ''}`,
      ``,
      `✅ Silakan klaim tiket ini di portal teknisi.`,
    ].filter(Boolean).join('\n');

    await Promise.allSettled(
      technicians.map(tech =>
        WhatsAppService.sendMessage({ phone: tech.phoneNumber, message: waMessage }).catch(e =>
          console.error(`[Dispatch WA] Failed to send to ${tech.name}:`, e.message)
        )
      )
    );

    // Send web push (and FCM for the Android app) to the recipients
    try {
      const { sendWebPushToAllTechnicians, sendWebPushToTechnician } = await import('@/server/services/push-notification.service');
      const payload = {
        title: '🎫 Tiket Baru — Perlu Ditangani',
        body: `${customerName}: "${subject}"${areaRow ? ` • Area ${areaRow.name}` : ''} • ${priorityLabel[priority || 'MEDIUM'] || priority}`,
        url: '/technician/tickets',
        tag: `ticket-${ticket.id}`,
      };
      if (targeted) {
        await Promise.allSettled(technicians.map((t) => sendWebPushToTechnician(t.id, payload)));
      } else {
        await sendWebPushToAllTechnicians(payload);
      }
    } catch (pushErr) {
      console.error('[Dispatch] Push notification error:', pushErr);
    }

    return NextResponse.json({
      success: true,
      ticket,
      notified: technicians.length,
    });
  } catch (error) {
    console.error('[Dispatch Ticket] Error:', error);
    return NextResponse.json({ error: 'Gagal mengirim tiket' }, { status: 500 });
  }
}
