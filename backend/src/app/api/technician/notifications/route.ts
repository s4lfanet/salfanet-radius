import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { prisma } from '@/server/db/client';
import { TECH_JWT_SECRET } from '@/server/auth/technician-secret';

async function verifyTechnician(req: NextRequest) {
  const token = req.cookies.get('technician-token')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, TECH_JWT_SECRET);
    if (payload.type === 'admin_user') {
      const adminUser = await prisma.adminUser.findUnique({
        where: { id: payload.id as string },
        select: { id: true, name: true, isActive: true, role: true },
      });
      if (!adminUser?.isActive || adminUser.role !== 'TECHNICIAN') return null;
      return { id: adminUser.id, name: adminUser.name ?? '', type: 'admin_user' as const };
    }
    const tech = await prisma.technician.findUnique({
      where: { id: payload.id as string },
      select: { id: true, name: true, isActive: true },
    });
    return tech?.isActive ? { ...tech, type: 'technician' as const } : null;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const since = searchParams.get('since');
  const sinceDate = since ? new Date(since) : new Date(Date.now() - 24 * 60 * 60 * 1000);

  const notifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    link: string;
    createdAt: string;
    priority: string;
  }> = [];

  // 1. Tickets assigned to this technician. Admin screens store assignedToType
  // 'TECHNICIAN' for every technician, also those who sign in with an admin account
  // (the technician ticket list matches the same way), so accept both values: the id
  // is unique across both tables.
  const assignedTickets = await prisma.ticket.findMany({
    where: {
      assignedToId: tech.id,
      assignedToType: { in: ['TECHNICIAN', 'ADMIN'] },
      updatedAt: { gte: sinceDate },
      status: { in: ['OPEN', 'IN_PROGRESS'] },
    },
    select: {
      id: true,
      ticketNumber: true,
      subject: true,
      customerName: true,
      priority: true,
      status: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: 'desc' },
    take: 10,
  });

  for (const t of assignedTickets) {
    notifications.push({
      id: `ticket-${t.id}`,
      type: 'ticket_assigned',
      title: `Tiket ${t.ticketNumber}`,
      message: `${t.subject}${t.customerName ? ` — ${t.customerName}` : ''}`,
      link: `/technician/tickets?mine=true`,
      createdAt: t.updatedAt.toISOString(),
      priority: t.priority || 'NORMAL',
    });
  }

  // 1b. Tickets the admin dispatched to technicians without assigning one: sent to
  // everyone (no target list) or to a chosen group that includes this technician. This
  // is the same scope the technician ticket list shows, and the push for them is sent by
  // /api/tickets/dispatch, so the bell has to count them too.
  const dispatchedTickets = await prisma.ticket.findMany({
    where: {
      assignedToId: null,
      status: 'OPEN',
      createdAt: { gte: sinceDate },
      OR: [{ targetTechnicianIds: null }, { targetTechnicianIds: { contains: `"${tech.id}"` } }],
    },
    select: {
      id: true,
      ticketNumber: true,
      subject: true,
      customerName: true,
      priority: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });

  for (const t of dispatchedTickets) {
    notifications.push({
      id: `ticket-new-${t.id}`,
      type: 'ticket_assigned',
      title: `Tiket Baru ${t.ticketNumber}`,
      message: `${t.subject}${t.customerName ? ` — ${t.customerName}` : ''}`,
      link: `/technician/tickets`,
      createdAt: t.createdAt.toISOString(),
      priority: t.priority || 'NORMAL',
    });
  }

  // 1c. FTTH incidents still active in this technician's areas (or assigned to them).
  const [techAreas, activeIncidents] = await Promise.all([
    prisma.technicianArea.findMany({ where: { technicianId: tech.id }, select: { areaId: true } }),
    prisma.networkIncident.findMany({
      where: { status: { in: ['open', 'acknowledged', 'en_route', 'on_site'] }, updatedAt: { gte: sinceDate } },
      select: { id: true, title: true, status: true, affectedAreaIds: true, assigneeId: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);
  const myAreas = new Set(techAreas.map((a) => a.areaId));
  for (const i of activeIncidents) {
    const areaIds = Array.isArray(i.affectedAreaIds) ? (i.affectedAreaIds as unknown[]) : [];
    if (myAreas.size > 0 && i.assigneeId !== tech.id && !areaIds.some((a) => typeof a === 'string' && myAreas.has(a))) continue;
    notifications.push({
      id: `incident-${i.id}`,
      type: 'network_incident',
      title: 'Gangguan jaringan',
      message: i.title,
      link: `/technician/incidents`,
      createdAt: i.createdAt.toISOString(),
      priority: 'HIGH',
    });
  }

  // 2. ONT removal tasks assigned to this technician
  // Note: ontRemovalTask has no assignedToType — assignedTechnicianId is a
  // plain id resolved against either the technician or adminUser table
  // (see schema comment on the model), and it has no customerName/
  // customerAddress columns — those come from pppoeUser via `username`.
  const ontTasks = await prisma.ontRemovalTask.findMany({
    where: {
      assignedTechnicianId: tech.id,
      status: 'PENDING',
      updatedAt: { gte: sinceDate },
    },
    select: {
      id: true,
      username: true,
      status: true,
      updatedAt: true,
    },
    orderBy: { updatedAt: 'desc' },
    take: 5,
  });

  const ontUsernames = [...new Set(ontTasks.map((t) => t.username))];
  const ontCustomers = ontUsernames.length
    ? await prisma.pppoeUser.findMany({
        where: { username: { in: ontUsernames } },
        select: { username: true, name: true, address: true },
      })
    : [];
  const ontCustomerByUsername = new Map(ontCustomers.map((c) => [c.username, c]));

  for (const task of ontTasks) {
    const customer = ontCustomerByUsername.get(task.username);
    notifications.push({
      id: `ont-${task.id}`,
      type: 'ont_task',
      title: 'Tugas Lepas ONT',
      message: `${customer?.name || task.username}${customer?.address ? ` — ${customer.address}` : ''}`,
      link: `/technician/ont-removal-tasks`,
      createdAt: task.updatedAt.toISOString(),
      priority: 'NORMAL',
    });
  }

  // Sort by most recent
  notifications.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return NextResponse.json({
    success: true,
    notifications: notifications.slice(0, 20),
    count: notifications.length,
  });
}
