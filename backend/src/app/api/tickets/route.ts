import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { createAdminNotification } from '@/server/services/notifications/admin-notification.service';
import { notifyCollector } from '@/server/services/collector-notification.service';
import { createAgentNotificationAndPush } from '@/server/services/agent-notification.service';

// Generate unique ticket number
function generateTicketNumber(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = (date.getMonth() + 1).toString().padStart(2, '0');
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  return `TKT${year}${month}${random}`;
}

async function sendTicketNotification(
  phoneNumber: string,
  ticketNumber: string,
  subject: string,
  isNewTicket: boolean = true
) {
  try {
    const provider = await prisma.whatsapp_providers.findFirst({
      where: { isActive: true },
      orderBy: { priority: 'desc' },
    });

    if (!provider) {
      console.log('No active WhatsApp provider found');
      return;
    }

    const message = isNewTicket
      ? `🎫 Ticket Baru #${ticketNumber}\n\nSubjek: ${subject}\n\nTerima kasih telah menghubungi kami. Ticket Anda telah dibuat dan akan segera kami proses.\n\nAnda akan menerima notifikasi saat ada update.`
      : `✅ Update Ticket #${ticketNumber}\n\nSubjek: ${subject}\n\nAda balasan baru pada ticket Anda. Silakan cek portal customer untuk melihat detail.`;

    // Normalize phone number
    let normalizedPhone = phoneNumber.replace(/\D/g, '');
    if (normalizedPhone.startsWith('0')) {
      normalizedPhone = '62' + normalizedPhone.slice(1);
    } else if (!normalizedPhone.startsWith('62')) {
      normalizedPhone = '62' + normalizedPhone;
    }

    const response = await fetch(provider.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${provider.apiKey}`,
      },
      body: JSON.stringify({
        phone: normalizedPhone,
        message,
      }),
    });

    const result = await response.json();

    await prisma.whatsapp_history.create({
      data: {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        phone: normalizedPhone,
        message,
        status: response.ok ? 'sent' : 'failed',
        response: JSON.stringify(result),
        providerName: provider.name,
        providerType: provider.type,
      },
    });

    return response.ok;
  } catch (error) {
    console.error('Failed to send WhatsApp notification:', error);
    return false;
  }
}

// GET - List tickets (for customer or admin)
export async function GET(req: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.view');

    // If no admin permission, try customer Bearer token
    let customerUserId: string | null = null;
    if (!authCheck.authorized) {
      const bearerToken = req.headers.get('authorization')?.replace('Bearer ', '');
      if (bearerToken) {
        const customerSession = await prisma.customerSession.findFirst({
          where: { token: bearerToken, verified: true, expiresAt: { gte: new Date() } },
          select: { userId: true },
        });
        if (customerSession) {
          customerUserId = customerSession.userId;
        }
      }
      if (!customerUserId) {
        return authCheck.response;
      }
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    const customerId = searchParams.get('customerId');
    const status = searchParams.get('status');
    const priority = searchParams.get('priority');
    const categoryId = searchParams.get('categoryId');
    const search = searchParams.get('search');

    const where: any = {};

    // Filter by single ticket ID (used by customer detail page)
    if (id) {
      where.id = id;
    }

    // Customers can only see their own tickets
    if (customerUserId) {
      where.customerId = customerUserId;
    } else {
      // Admin can filter by arbitrary customerId
      if (customerId) {
        where.customerId = customerId;
      }

      if (priority) {
        where.priority = priority;
      }

      if (categoryId) {
        where.categoryId = categoryId;
      }
    }

    // Status and search apply to both admin and customer
    if (status) {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { ticketNumber: { contains: search } },
        { subject: { contains: search } },
        { description: { contains: search } },
        { customerName: { contains: search } },
      ];
    }

    const tickets = await prisma.ticket.findMany({
      where,
      include: {
        category: true,
        customer: {
          select: {
            id: true,
            username: true,
            name: true,
            phone: true,
            email: true,
          },
        },
        _count: {
          select: {
            messages: true,
          },
        },
      },
      orderBy: [
        { priority: 'desc' },
        { createdAt: 'desc' },
      ],
    });

    // The pages show who holds a ticket by name; the row only stores an id and its kind.
    const techIds = new Set<string>();
    const staffIds = new Set<string>();
    for (const tk of tickets) {
      if (!tk.assignedToId) continue;
      (tk.assignedToType === 'TECHNICIAN' ? techIds : staffIds).add(tk.assignedToId);
    }
    const [techs, staff] = await Promise.all([
      techIds.size ? prisma.technician.findMany({ where: { id: { in: [...techIds] } }, select: { id: true, name: true } }) : [],
      staffIds.size ? prisma.adminUser.findMany({ where: { id: { in: [...staffIds] } }, select: { id: true, name: true, username: true } }) : [],
    ]);
    const names = new Map<string, string>();
    for (const t of techs) names.set(`T:${t.id}`, t.name);
    for (const s of staff) names.set(`S:${s.id}`, s.name || s.username);

    return NextResponse.json(tickets.map((tk) => ({
      ...tk,
      assignedToName: tk.assignedToId
        ? names.get(`${tk.assignedToType === 'TECHNICIAN' ? 'T' : 'S'}:${tk.assignedToId}`) ?? null
        : null,
    })));
  } catch (error) {
    console.error('Error fetching tickets:', error);
    return NextResponse.json(
      { error: 'Failed to fetch tickets' },
      { status: 500 }
    );
  }
}

// POST - Create new ticket
export async function POST(req: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.edit');
    if (!authCheck.authorized) return authCheck.response;
    const body = await req.json();
    const {
      customerId,
      customerName,
      customerEmail,
      customerPhone,
      subject,
      description,
      categoryId,
      priority,
      attachments,
      latitude,
      longitude,
      locationTag,
    } = body;

    const attachmentList = Array.isArray(attachments)
      ? attachments.filter((u: unknown): u is string => typeof u === 'string' && u.length > 0)
      : [];
    const lat = latitude != null && latitude !== '' ? parseFloat(latitude) : null;
    const lng = longitude != null && longitude !== '' ? parseFloat(longitude) : null;

    if (!customerName || !customerPhone || !subject || !description) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Generate unique ticket number
    let ticketNumber = generateTicketNumber();
    let attempts = 0;
    while (attempts < 10) {
      const existing = await prisma.ticket.findUnique({
        where: { ticketNumber },
      });
      if (!existing) break;
      ticketNumber = generateTicketNumber();
      attempts++;
    }

    const ticket = await prisma.ticket.create({
      data: {
        ticketNumber,
        customerId: customerId || null,
        customerName,
        customerEmail: customerEmail || null,
        customerPhone,
        subject,
        description,
        categoryId: categoryId || null,
        priority: priority || 'MEDIUM',
        status: 'OPEN',
        attachments: attachmentList.length > 0 ? JSON.stringify(attachmentList) : null,
        latitude: lat != null && !Number.isNaN(lat) ? lat : null,
        longitude: lng != null && !Number.isNaN(lng) ? lng : null,
        locationTag: locationTag || null,
      },
      include: {
        category: true,
        customer: {
          select: {
            id: true,
            username: true,
            name: true,
          },
        },
      },
    });

    await prisma.ticketMessage.create({
      data: {
        id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
        ticketId: ticket.id,
        senderType: 'SYSTEM',
        senderName: 'System',
        message: `Ticket #${ticketNumber} telah dibuat.`,
        isInternal: false,
      },
    });

    await sendTicketNotification(customerPhone, ticketNumber, subject, true);

    // Create admin notification (for real-time toast in admin panel)
    await createAdminNotification({
      data: {
        type: 'new_ticket',
        title: 'Tiket Baru Masuk',
        message: `${customerName} membuat tiket baru: "${subject}" (#${ticketNumber})`,
        link: `/admin/tickets/${ticket.id}`,
      },
    });

    try {
      const { sendWebPushToAllTechnicians } = await import('@/server/services/push-notification.service');
      await sendWebPushToAllTechnicians({
        title: '🎫 Tiket Baru Masuk',
        body: `${customerName}: "${subject}" (#${ticketNumber})`,
        url: '/technician/tickets',
        tag: 'new-ticket',
      });
    } catch (pushErr) {
      console.error('[Ticket] Technician push error:', pushErr);
    }

    return NextResponse.json(ticket);
  } catch (error) {
    console.error('Error creating ticket:', error);
    return NextResponse.json(
      { error: 'Failed to create ticket' },
      { status: 500 }
    );
  }
}

// PUT - Update ticket (status, priority, assign, etc)
export async function PUT(req: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.edit');
    if (!authCheck.authorized) return authCheck.response;

    const body = await req.json();
    const {
      id,
      status,
      priority,
      categoryId,
      assignedToId,
      assignedToType,
      subject,
      description,
      estimatedRepair,
    } = body;

    if (!id) {
      return NextResponse.json(
        { error: 'Ticket ID is required' },
        { status: 400 }
      );
    }

    const existingTicket = await prisma.ticket.findUnique({
      where: { id },
    });

    if (!existingTicket) {
      return NextResponse.json(
        { error: 'Ticket not found' },
        { status: 404 }
      );
    }

    const updateData: any = {
      updatedAt: new Date(),
    };

    if (status !== undefined) {
      updateData.status = status;
      if (status === 'RESOLVED' && !existingTicket.resolvedAt) {
        updateData.resolvedAt = new Date();
      }
      if (status === 'CLOSED' && !existingTicket.closedAt) {
        updateData.closedAt = new Date();
      }
    }

    if (priority !== undefined) updateData.priority = priority;
    if (categoryId !== undefined) updateData.categoryId = categoryId || null;
    if (assignedToId !== undefined) updateData.assignedToId = assignedToId || null;
    if (assignedToType !== undefined) updateData.assignedToType = assignedToType || null;
    if (subject !== undefined) updateData.subject = subject;
    if (description !== undefined) updateData.description = description;
    if (estimatedRepair !== undefined) updateData.estimatedRepair = estimatedRepair || null;

    const ticket = await prisma.ticket.update({
      where: { id },
      data: updateData,
      include: {
        category: true,
        customer: {
          select: {
            id: true,
            username: true,
            name: true,
          },
        },
      },
    });

    // Notify the customer on resolve/close — same push the technician
    // portal sends. Goes through web push + FCM + the app-notices copy.
    const resolvedNow = status === 'RESOLVED' && !existingTicket.resolvedAt;
    const closedNow = status === 'CLOSED' && !existingTicket.closedAt;
    if ((resolvedNow || closedNow) && ticket.customerId) {
      try {
        const { sendWebPushToUser } = await import('@/server/services/push-notification.service');
        await sendWebPushToUser(ticket.customerId, {
          title: resolvedNow ? '✅ Tiket Diselesaikan' : '🔒 Tiket Ditutup',
          body: `Tiket #${ticket.ticketNumber} "${ticket.subject}" telah ${resolvedNow ? 'diselesaikan' : 'ditutup'}.`,
          url: '/customer/tickets',
          tag: 'ticket-resolved',
        });
      } catch { /* ignore */ }
    }

    // Agent-owned tickets (customerEmail = `agent:<id>`): tell the agent on resolve/close.
    if ((resolvedNow || closedNow) && ticket.customerEmail?.startsWith('agent:')) {
      await createAgentNotificationAndPush(ticket.customerEmail.slice('agent:'.length), {
        type: 'ticket_status',
        title: resolvedNow ? 'Tiket Diselesaikan' : 'Tiket Ditutup',
        message: `Tiket #${ticket.ticketNumber} "${ticket.subject}" telah ${resolvedNow ? 'diselesaikan' : 'ditutup'}.`,
        link: '/agent/tickets',
      });
    }

    // A ticket handed to a collector shows up in their bell.
    if (assignedToId && assignedToId !== existingTicket.assignedToId) {
      const assignee = await prisma.adminUser.findFirst({ where: { id: String(assignedToId), role: 'COLLECTOR', isActive: true }, select: { id: true } });
      if (assignee) {
        await notifyCollector(assignee.id, {
          type: 'ticket_assigned',
          title: `Tiket ${ticket.ticketNumber}`,
          message: `${ticket.subject}${ticket.customer?.name ? `, ${ticket.customer.name}` : ''}`,
          link: '/collector/dashboard',
        });
      } else {
        // Handed to a technician: push (web push and FCM for the Android app) so the phone
        // rings and the app's bell refreshes. Best effort, the assignment itself is saved.
        try {
          const { sendWebPushToTechnician } = await import('@/server/services/push-notification.service');
          await sendWebPushToTechnician(String(assignedToId), {
            title: '🎫 Tiket Ditugaskan ke Anda',
            body: `#${ticket.ticketNumber} ${ticket.subject}${ticket.customer?.name ? ` — ${ticket.customer.name}` : ''}`,
            url: '/technician/tickets?mine=true',
            tag: `ticket-${ticket.id}`,
          });
        } catch { /* ignore */ }
      }
    }

    return NextResponse.json(ticket);
  } catch (error) {
    console.error('Error updating ticket:', error);
    return NextResponse.json(
      { error: 'Failed to update ticket' },
      { status: 500 }
    );
  }
}

// DELETE - Delete ticket
export async function DELETE(req: NextRequest) {
  try {
    const authCheck = await requirePermission('customers.edit');
    if (!authCheck.authorized) return authCheck.response;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json(
        { error: 'Ticket ID is required' },
        { status: 400 }
      );
    }

    await prisma.ticket.delete({
      where: { id },
    });

    return NextResponse.json({ message: 'Ticket deleted successfully' });
  } catch (error) {
    console.error('Error deleting ticket:', error);
    return NextResponse.json(
      { error: 'Failed to delete ticket' },
      { status: 500 }
    );
  }
}
