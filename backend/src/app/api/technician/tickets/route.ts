import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { prisma } from '@/server/db/client';
import { TECH_JWT_SECRET } from '@/server/auth/technician-secret';
import { createAdminNotification } from '@/server/services/notifications/admin-notification.service';
import { ticketTargetsTechnician } from '@/server/services/technician-area.service';
import { encodeAttachments, messageText, parseAttachmentInput } from '@/lib/ticket-attachments';

async function verifyTechnician(req: NextRequest) {
  const token = req.cookies.get('technician-token')?.value;
  if (!token) return null;
  try {
    const secret = TECH_JWT_SECRET;
    const { payload } = await jwtVerify(token, secret);
    if (payload.type === 'admin_user') {
      const adminUser = await prisma.adminUser.findUnique({
        where: { id: payload.id as string },
        select: { id: true, name: true, phone: true, isActive: true, role: true },
      });
      if (!adminUser?.isActive || adminUser.role !== 'TECHNICIAN') return null;
      return { id: adminUser.id, name: adminUser.name ?? '', phoneNumber: adminUser.phone ?? '', isActive: true };
    }
    const tech = await prisma.technician.findUnique({
      where: { id: payload.id as string },
      select: { id: true, name: true, phoneNumber: true, isActive: true },
    });
    return tech?.isActive ? tech : null;
  } catch {
    return null;
  }
}

// GET — list tickets: open/unassigned OR assigned to this technician
export async function GET(req: NextRequest) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);

  // ?ticketId= returns that ticket's conversation. The portal used the admin
  // messages API, which needs an admin session, so it always got 401.
  const ticketId = searchParams.get('ticketId');
  if (ticketId) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      select: { assignedToId: true, assignedToType: true, targetTechnicianIds: true },
    });
    const visible = ticket && ((ticket.assignedToId === null && ticketTargetsTechnician(ticket.targetTechnicianIds, tech.id)) || (ticket.assignedToId === tech.id && ticket.assignedToType === 'TECHNICIAN'));
    if (!visible) return NextResponse.json({ error: 'Tiket tidak ditemukan' }, { status: 404 });
    // Internal notes are part of the thread for a technician: they are how admin and technicians
    // talk about a ticket without the customer reading it. The customer routes still leave them out.
    const messages = await prisma.ticketMessage.findMany({
      where: { ticketId },
      orderBy: { createdAt: 'asc' },
    });
    return NextResponse.json(messages);
  }

  const status = searchParams.get('status') || undefined;
  const priority = searchParams.get('priority') || undefined;
  const mine = searchParams.get('mine') === 'true';
  const search = searchParams.get('search') || undefined;

  const where: Record<string, unknown> = {};

  const scopeConditions: Record<string, unknown>[] = [];
  if (mine) {
    scopeConditions.push({ assignedToId: tech.id, assignedToType: 'TECHNICIAN' });
  } else {
    // Unassigned tickets: dispatched to everyone (no target list) or to this technician.
    scopeConditions.push({ assignedToId: null, OR: [{ targetTechnicianIds: null }, { targetTechnicianIds: { contains: `"${tech.id}"` } }] });
    scopeConditions.push({ assignedToId: tech.id, assignedToType: 'TECHNICIAN' });
  }
  const andConditions: Record<string, unknown>[] = [{ OR: scopeConditions }];

  if (status) where.status = status;
  if (priority) where.priority = priority;
  if (search) {
    andConditions.push({
      OR: [
        { ticketNumber: { contains: search } },
        { subject: { contains: search } },
        { customerName: { contains: search } },
        { customerPhone: { contains: search } },
      ],
    });
  }
  where.AND = andConditions;

  const tickets = await prisma.ticket.findMany({
    where,
    include: {
      category: { select: { id: true, name: true, color: true } },
      customer: { select: { id: true, username: true, name: true, phone: true } },
      _count: { select: { messages: true } },
    },
    orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
    take: 100,
  });

  return NextResponse.json({ tickets });
}

// PATCH — assign, update status, or add reply
export async function PATCH(req: NextRequest) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json();
  const { ticketId, action, status, message, attachments, isInternal } = body as {
    ticketId: string;
    action: 'claim' | 'update_status' | 'reply';
    status?: string;
    message?: string;
    attachments?: string[];
    isInternal?: boolean;
  };

  if (!ticketId || !action) {
    return NextResponse.json({ error: 'ticketId dan action wajib diisi' }, { status: 400 });
  }

  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket) return NextResponse.json({ error: 'Tiket tidak ditemukan' }, { status: 404 });

  if (action === 'claim') {
    if (!ticket.assignedToId && !ticketTargetsTechnician(ticket.targetTechnicianIds, tech.id)) {
      return NextResponse.json({ error: 'Tiket ini tidak dikirim ke Anda' }, { status: 403 });
    }
    if (ticket.assignedToId && ticket.assignedToId !== tech.id) {
      return NextResponse.json({ error: 'Tiket sudah diklaim teknisi lain' }, { status: 409 });
    }
    const updated = await prisma.ticket.update({
      where: { id: ticketId },
      data: {
        assignedToId: tech.id,
        assignedToType: 'TECHNICIAN',
        status: 'IN_PROGRESS',
      },
    });
    await prisma.ticketMessage.create({
      data: {
        id: crypto.randomUUID(),
        ticketId,
        senderType: 'TECHNICIAN',
        senderId: tech.id,
        senderName: tech.name,
        message: `Tiket diklaim dan ditangani oleh teknisi ${tech.name}.`,
        isInternal: false,
      },
    });
    // Notify admin: technician claimed the ticket
    try {
      await createAdminNotification({
        data: {
          type: 'ticket_claimed',
          title: 'Tiket Diklaim Teknisi',
          message: `${tech.name} mengambil tiket #${ticket.ticketNumber}: "${ticket.subject}"`,
          link: `/admin/tickets/${ticketId}`,
        },
      });
    } catch { /* ignore */ }
    return NextResponse.json({ ticket: updated });
  }

  if (action === 'update_status') {
    if (ticket.assignedToId !== tech.id) {
      return NextResponse.json({ error: 'Anda tidak ditugaskan pada tiket ini' }, { status: 403 });
    }
    if (!status) return NextResponse.json({ error: 'status wajib' }, { status: 400 });
    const validStatuses = ['OPEN', 'IN_PROGRESS', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED'];
    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: 'Status tidak valid' }, { status: 400 });
    }
    const data: Record<string, unknown> = { status };
    if (status === 'RESOLVED') data.resolvedAt = new Date();
    if (status === 'CLOSED') data.closedAt = new Date();
    const updated = await prisma.ticket.update({ where: { id: ticketId }, data });
    await prisma.ticketMessage.create({
      data: {
        id: crypto.randomUUID(),
        ticketId,
        senderType: 'SYSTEM',
        senderName: 'System',
        message: `Status tiket diubah menjadi ${status} oleh ${tech.name}.`,
        isInternal: false,
      },
    });
    // Notify customer if ticket is resolved/closed
    if ((status === 'RESOLVED' || status === 'CLOSED') && ticket.customerId) {
      try {
        const { sendWebPushToUser } = await import('@/server/services/push-notification.service');
        await sendWebPushToUser(ticket.customerId, {
          title: status === 'RESOLVED' ? '✅ Tiket Diselesaikan' : '🔒 Tiket Ditutup',
          body: `Tiket #${ticket.ticketNumber} "${ticket.subject}" telah ${status === 'RESOLVED' ? 'diselesaikan' : 'ditutup'} oleh teknisi.`,
          url: '/customer/tickets',
          tag: 'ticket-resolved',
        });
      } catch { /* ignore */ }
    }
    return NextResponse.json({ ticket: updated });
  }

  if (action === 'reply') {
    if (ticket.assignedToId !== tech.id) {
      return NextResponse.json({ error: 'Anda tidak ditugaskan pada tiket ini' }, { status: 403 });
    }
    const files = parseAttachmentInput(attachments);
    if (files === null) {
      return NextResponse.json({ error: 'Lampiran tidak valid' }, { status: 400 });
    }
    const text = messageText(message?.trim(), files.length);
    if (!text) {
      return NextResponse.json({ error: 'Pesan atau lampiran tidak boleh kosong' }, { status: 400 });
    }
    // An internal note stays between admin and technicians. The customer is not told about it.
    const internal = isInternal === true;
    const msg = await prisma.ticketMessage.create({
      data: {
        id: crypto.randomUUID(),
        ticketId,
        senderType: 'TECHNICIAN',
        senderId: tech.id,
        senderName: tech.name,
        message: text,
        isInternal: internal,
        attachments: encodeAttachments(files),
      },
    });
    await prisma.ticket.update({
      where: { id: ticketId },
      data: { lastResponseAt: new Date() },
    });
    // Send web push to customer
    if (ticket.customerId && !internal) {
      try {
        const { sendWebPushToUser } = await import('@/server/services/push-notification.service');
        await sendWebPushToUser(ticket.customerId, {
          title: '💬 Balasan Baru di Tiket Anda',
          body: `${tech.name}: ${text.substring(0, 100)}`,
          url: '/customer/tickets',
          tag: 'ticket-reply',
        });
      } catch { /* ignore */ }
    }
    return NextResponse.json({ message: msg });
  }

  return NextResponse.json({ error: 'Action tidak dikenal' }, { status: 400 });
}
