import { NextRequest } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { ok, badRequest, serverError } from '@/lib/api-response';

export async function GET(request: NextRequest) {
  const authCheck = await requirePermission('notifications.view');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { searchParams } = request.nextUrl;
    const unreadOnly = searchParams.get('unreadOnly') === 'true';
    const type = searchParams.get('type');
    const limit = parseInt(searchParams.get('limit') || '10');
    const sinceParam = searchParams.get('since');

    const where: any = {};
    if (unreadOnly) where.isRead = false;
    if (type) where.type = type;
    if (sinceParam) where.createdAt = { gte: new Date(sinceParam) };

    const notifications = await prisma.notification.findMany({
      where,
      orderBy: {
        createdAt: 'desc',
      },
      take: limit,
    });

    const unreadCount = await prisma.notification.count({
      where: { isRead: false },
    });

    const allNotifications = await prisma.notification.groupBy({
      by: ['type'],
      _count: {
        id: true,
      },
    });

    const categoryCounts: Record<string, number> = {};
    allNotifications.forEach((item) => {
      categoryCounts[item.type] = item._count.id;
    });

    return ok({ success: true, notifications, unreadCount, categoryCounts });
  } catch (error: unknown) {
    console.error('Get notifications error:', error);
    return serverError();
  }
}

export async function PUT(request: NextRequest) {
  const authCheck = await requirePermission('notifications.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { notificationIds, markAll } = await request.json();

    if (markAll) {
      // Mark all as read
      await prisma.notification.updateMany({
        where: { isRead: false },
        data: { isRead: true },
      });
    } else if (notificationIds && Array.isArray(notificationIds)) {
      // Mark specific notifications as read
      await prisma.notification.updateMany({
        where: {
          id: { in: notificationIds },
        },
        data: { isRead: true },
      });
    } else {
      return badRequest('Permintaan tidak valid: isi notificationIds[] atau markAll');
    }

    return ok({ message: 'Notifikasi ditandai dibaca' });
  } catch (error: unknown) {
    console.error('Update notifications error:', error);
    return serverError();
  }
}

export async function DELETE(request: NextRequest) {
  const authCheck = await requirePermission('notifications.manage');
  if (!authCheck.authorized) return authCheck.response;
  try {
    const { searchParams } = request.nextUrl;
    const id = searchParams.get('id');
    const ids = searchParams.get('ids');

    // Hapus semua yang sudah dibaca, termasuk yang tidak tampil di daftar.
    if (searchParams.get('read') === 'true') {
      const result = await prisma.notification.deleteMany({ where: { isRead: true } });
      return ok({ message: `${result.count} notifikasi dihapus`, count: result.count });
    }

    // Bulk delete
    if (ids) {
      const idArray = ids.split(',').filter(Boolean);
      
      if (idArray.length === 0) return badRequest('ID notifikasi wajib diisi');

      await prisma.notification.deleteMany({ where: { id: { in: idArray } } });
      return ok({ message: `${idArray.length} notifikasi dihapus`, count: idArray.length });
    }

    if (!id) return badRequest('ID notifikasi wajib diisi');

    await prisma.notification.delete({ where: { id } });
    return ok({ message: 'Notifikasi dihapus' });
  } catch (error: unknown) {
    console.error('Delete notification error:', error);
    return serverError();
  }
}
