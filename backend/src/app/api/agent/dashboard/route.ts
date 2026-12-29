import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { nowWIB, WIB_TIMEZONE } from '@/lib/timezone';
import { formatInTimeZone } from 'date-fns-tz';
import { prisma } from '@/server/db/client';
import { requireAgentAuth } from '@/server/middleware/agent-auth';
import { qrisOwnOption } from '@/server/services/payment/qris-own.service';

// GET - Get agent dashboard data
export async function GET(request: NextRequest) {
  try {
    const auth = await requireAgentAuth(request);
    if (!auth.authorized) return auth.response;
    const { agentId } = auth;

    const { searchParams } = new URL(request.url);
    // Pagination & filter params
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || '';
    const search = searchParams.get('search') || '';
    const profileId = searchParams.get('profileId') || '';

    const agent = await prisma.agent.update({
      where: { id: agentId },
      data: { lastLogin: nowWIB() },
    });

    if (!agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    const voucherWhere: Prisma.hotspotVoucherWhereInput = {
      agentId: agentId,
    };
    
    if (status === 'SOLD') {
      // Tidak ada proses yang menulis status SOLD ke voucher: voucher terjual berjalan WAITING -> ACTIVE (login
      // pertama) -> EXPIRED. Hitungan statistik dan penjualan harian memakai SOLD/ACTIVE/EXPIRED, jadi tab
      // "Terjual" memakai himpunan yang sama (sama seperti Rekap Voucher admin); filter SOLD saja selalu kosong.
      voucherWhere.status = { in: ['SOLD', 'ACTIVE', 'EXPIRED'] };
    } else if (status && status !== 'ALL') {
      voucherWhere.status = status as any;
    }
    
    if (search) {
      voucherWhere.code = { contains: search };
    }
    
    if (profileId) {
      voucherWhere.profileId = profileId;
    }

    const totalVouchers = await prisma.hotspotVoucher.count({
      where: voucherWhere,
    });

    const allVouchers = await prisma.hotspotVoucher.findMany({
      where: voucherWhere,
      include: {
        profile: true,
        router: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
      skip: (page - 1) * limit,
      take: limit,
    });
    
    // Get all vouchers for stats (without pagination)
    const allVouchersForStats = await prisma.hotspotVoucher.findMany({
      where: { agentId: agentId },
      include: { profile: true },
    });

    // Calculate statistics from all vouchers (not paginated)
    // Use company timezone for month/day calculation (UTC stored in DB)
    const now = nowWIB();
    const currentMonthStr = formatInTimeZone(now, WIB_TIMEZONE, 'yyyy-MM');
    const _currentYear = parseInt(currentMonthStr.substring(0, 4));
    const _currentMonth = parseInt(currentMonthStr.substring(5, 7)) - 1;
    const todayStr = formatInTimeZone(now, WIB_TIMEZONE, 'yyyy-MM-dd');

    const soldVouchers = allVouchersForStats.filter((v) => v.status === 'SOLD' || v.status === 'ACTIVE' || v.status === 'EXPIRED');
    const usedVouchers = allVouchersForStats.filter((v) => v.status === 'ACTIVE' || v.status === 'EXPIRED');
    
    // Current month sold vouchers - Compare using company timezone
    const currentMonthSold = soldVouchers.filter((v) => {
      if (!v.firstLoginAt) return false;
      const vMonthStr = formatInTimeZone(v.firstLoginAt, WIB_TIMEZONE, 'yyyy-MM');
      return vMonthStr === currentMonthStr;
    });
    
    // Calculate income from sold vouchers (use sellingPrice)
    const currentMonthIncome = currentMonthSold.reduce((sum, v) => sum + (v.profile?.sellingPrice || 0), 0);
    const allTimeIncome = soldVouchers.reduce((sum, v) => sum + (v.profile?.sellingPrice || 0), 0);
    
    // Calculate commission earned (resellerFee from sold vouchers)
    const currentMonthCommission = currentMonthSold.reduce((sum, v) => sum + (v.profile?.resellerFee || 0), 0);
    const allTimeCommission = soldVouchers.reduce((sum, v) => sum + (v.profile?.resellerFee || 0), 0);

    // Calculate today's sales - Compare date only (company timezone)
    const todaySold = soldVouchers.filter((v) => {
      if (!v.firstLoginAt) return false;
      const vDateStr = formatInTimeZone(v.firstLoginAt, WIB_TIMEZONE, 'yyyy-MM-dd');
      return vDateStr === todayStr;
    });
    
    const todayIncome = todaySold.reduce((sum, v) => sum + (v.profile?.sellingPrice || 0), 0);
    const todayCommission = todaySold.reduce((sum, v) => sum + (v.profile?.resellerFee || 0), 0);

    const stats = {
      currentMonth: {
        total: currentMonthCommission, // Commission agent bulan ini
        count: currentMonthSold.length, // Voucher terjual bulan ini
        income: currentMonthIncome, // Total penjualan bulan ini
      },
      allTime: {
        total: allTimeCommission, // Total komisi agent
        count: soldVouchers.length, // Total voucher terjual
        income: allTimeIncome, // Total penjualan sepanjang waktu
      },
      today: {
        total: todayCommission, // Commission hari ini
        count: todaySold.length, // Voucher terjual hari ini
        income: todayIncome, // Total penjualan hari ini
      },
      generated: allVouchersForStats.length,
      waiting: allVouchersForStats.filter((v) => v.status === 'WAITING').length,
      sold: soldVouchers.length,
      used: usedVouchers.length,
    };

    const profiles = await prisma.hotspotProfile.findMany({
      where: {
        agentAccess: true,
        isActive: true,
      },
      orderBy: { name: 'asc' },
    });

    const deposits = await prisma.agentDeposit.findMany({
      where: { agentId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    const qris = await qrisOwnOption();
    const paymentGateways = await prisma.paymentGateway.findMany({
      where: { isActive: true },
      select: {
        provider: true,
        name: true,
      },
    });

    // Parse speed string (upload/download, mis. "5M/10M") to downloadSpeed / uploadSpeed numbers
    const parseSpeed = (speed: string | null) => {
      if (!speed) return { downloadSpeed: 0, uploadSpeed: 0 };
      const part = speed.split(' ')[0]; // take first segment before space
      const [ul, dl] = part.split('/');
      const parse = (s: string | undefined) => {
        if (!s) return 0;
        const n = parseInt(s.replace(/[^0-9]/g, '')) || 0;
        return s.toLowerCase().includes('k') ? Math.ceil(n / 1000) : n;
      };
      return { downloadSpeed: parse(dl), uploadSpeed: parse(ul) };
    };

    return NextResponse.json({
      agent: {
        id: agent.id,
        name: agent.name,
        phone: agent.phone,
        email: agent.email,
        balance: agent.balance,
        minBalance: agent.minBalance,
        lastLogin: agent.lastLogin,
        voucherStock: stats.waiting,
      },
      stats,
      profiles: profiles.map((p) => ({ ...p, ...parseSpeed(p.speed) })),
      deposits: deposits.map((d) => ({
        id: d.id,
        amount: d.amount,
        status: d.status,
        paymentGateway: d.paymentGateway,
        paymentUrl: d.paymentUrl,
        targetBankName: d.targetBankName,
        targetBankAccountNumber: d.targetBankAccountNumber,
        targetBankAccountName: d.targetBankAccountName,
        senderAccountName: d.senderAccountName,
        senderAccountNumber: d.senderAccountNumber,
        receiptImage: d.receiptImage,
        note: d.note,
        paidAt: d.paidAt,
        expiredAt: d.expiredAt,
        createdAt: d.createdAt,
      })),
      paymentGateways: [
        ...paymentGateways.map((g) => ({ provider: g.provider, name: g.name })),
        ...(qris ? [{ provider: qris.provider, name: qris.name }] : []),
      ],
      vouchers: allVouchers.map((v) => ({
        id: v.id,
        code: v.code,
        batchCode: v.batchCode,
        status: v.status,
        profileName: v.profile?.name || 'Unknown',
        sellingPrice: v.profile?.sellingPrice || 0,
        resellerFee: v.profile?.resellerFee || 0,
        routerName: v.router?.name || null,
        password: v.password || v.code,
        voucherType: v.voucherType,
        validity: v.profile ? `${v.profile.validityValue} ${v.profile.validityUnit}` : null,
        speed: v.profile?.speed ?? null,
        usageQuota: v.profile?.usageQuota != null ? Number(v.profile.usageQuota) : null,
        usageDuration: v.profile?.usageDuration ?? null,
        usageDurationUnit: v.profile?.usageDurationUnit ?? null,
        firstLoginAt: v.firstLoginAt ? v.firstLoginAt.toISOString() : null,
        expiresAt: v.expiresAt ? v.expiresAt.toISOString() : null,
        createdAt: v.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        total: totalVouchers,
        totalPages: Math.ceil(totalVouchers / limit),
      },
    });
  } catch (error) {
    console.error('Get agent dashboard error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
