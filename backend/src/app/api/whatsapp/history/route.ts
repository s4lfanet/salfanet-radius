import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { nowWIB } from '@/lib/timezone';

export async function GET(request: NextRequest) {
  try {
    const authCheck = await requirePermission('whatsapp.view');
    if (!authCheck.authorized) return authCheck.response;

    const searchParams = request.nextUrl.searchParams;
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || 'all';
    const search = searchParams.get('search') || '';

    const skip = (page - 1) * limit;

    const where: any = {};

    if (status !== 'all') {
      where.status = status;
    }

    if (search) {
      where.OR = [
        { phone: { contains: search } },
        { message: { contains: search } },
      ];
    }

    const total = await prisma.whatsapp_history.count({ where });

    const history = await prisma.whatsapp_history.findMany({
      where,
      orderBy: { sentAt: 'desc' },
      skip,
      take: limit,
    });

    // Baris gagal yang pesannya kemudian terkirim (pindah penyedia atau dicoba ulang) tidak perlu dikirim lagi.
    const failed = history.filter((h) => h.status === 'failed');
    const laterSent = failed.length === 0 ? [] : await prisma.whatsapp_history.findMany({
      where: {
        status: 'sent',
        phone: { in: [...new Set(failed.map((h) => h.phone))] },
        sentAt: { gte: new Date(Math.min(...failed.map((h) => h.sentAt.getTime()))) },
      },
      select: { phone: true, message: true, sentAt: true, providerName: true },
      orderBy: { sentAt: 'asc' },
    });
    const withDelivery = history.map((h) => ({
      ...h,
      deliveredBy: h.status === 'failed'
        ? laterSent.find((s) => s.phone === h.phone && s.sentAt >= h.sentAt && s.message === h.message)?.providerName ?? null
        : null,
    }));

    // Get provider stats (count per provider from last 24 hours)
    const last24Hours = nowWIB();
    last24Hours.setUTCHours(last24Hours.getUTCHours() - 24);

    const recentStats = await prisma.whatsapp_history.groupBy({
      by: ['status'],
      where: {
        sentAt: { gte: last24Hours },
      },
      _count: true,
    });

    // Get all-time stats for consistency
    const allTimeStats = await prisma.whatsapp_history.groupBy({
      by: ['status'],
      _count: true,
    });
    
    const totalAllTime = await prisma.whatsapp_history.count(); // Total keseluruhan tanpa filter

    const stats = {
      total: totalAllTime,
      sent: allTimeStats.find(s => s.status === 'sent')?._count || 0,
      failed: allTimeStats.find(s => s.status === 'failed')?._count || 0,
      last24Hours: recentStats.reduce((sum, s) => sum + s._count, 0),
    };

    return NextResponse.json({
      success: true,
      data: withDelivery,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
      stats,
    });
  } catch (error: any) {
    console.error('History API error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch history' },
      { status: 500 }
    );
  }
}
