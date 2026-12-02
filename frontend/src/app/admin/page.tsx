'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  Users,
  Wifi,
  Activity,
  CheckCircle2,
  RefreshCw,
  Ticket,
  Receipt,
  TrendingUp,
  DollarSign,
  PieChart as PieChartIcon,
  Store,
  ChevronLeft,
  ChevronRight,
  CalendarClock,
  ShieldBan,
  UserX,
  UserPlus,
  Wallet,
  LineChart as LineChartIcon,
  Network,
  Zap,
  FilePlus2,
  CreditCard,
  ClipboardCheck,
  Server,
  MessageSquare,
  BarChart3,
  Router as RouterIcon,
} from 'lucide-react';
import { formatWIB, getTimezoneInfo, nowWIB } from '@/lib/timezone';
import { useTranslation } from '@/hooks/useTranslation';
import { useApiQuery } from '@/lib/api/hooks';
import { RevenueTrendChart, StatusDonut } from '@/components/charts';
import { StatCard, MiniStat, SectionCard, QuickActionCard, StatusPill, EmptyState, SkeletonRows, type Tone } from '@/components/ao';
import { useAdminPermissions } from './admin-context';

/** Display label + colour for the raw PPPoE status names the analytics API returns. */
const STATUS_DISPLAY: Record<string, { label: string; color: string }> = {
  active: { label: 'Aktif', color: '#10b981' },
  isolated: { label: 'Isolir', color: '#f59e0b' },
  suspended: { label: 'Ditangguhkan', color: '#8b5cf6' },
  stop: { label: 'Berhenti', color: '#ef4444' },
  blocked: { label: 'Diblokir', color: '#dc2626' },
  expired: { label: 'Kedaluwarsa', color: '#64748b' },
  disabled: { label: 'Nonaktif', color: '#94a3b8' },
};

const fmtIDR = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n);

interface RevenueTrendResponse {
  success: boolean;
  days: number;
  series: { date: string; label: string; income: number; expense: number }[];
  totals: { income: number; expense: number; previousIncome: number };
}

type TrendPeriod = 'months' | 7 | 30 | 90;
const TREND_OPTIONS: { value: TrendPeriod; label: string }[] = [
  { value: 7, label: '7 Hari' },
  { value: 30, label: '30 Hari' },
  { value: 90, label: '90 Hari' },
  { value: 'months', label: '6 Bulan' },
];

interface FreeradiusStatusResponse {
  success: boolean;
  status?: { running: boolean; activeConnections?: number; uptime?: string };
}

interface DashboardStats {
  totalPppoeUsers: number;
  activePppoeUsers: number;
  activeSessionsPPPoE: number;
  activeSessionsHotspot: number;
  unusedVouchers: number;
  isolatedCount: number;
  suspendedCount: number;
  newRegistrations: number;
  upcomingInvoices: UpcomingInvoice[];
  voucherRevenue: number;
  voucherRevenueFormatted: string;
  voucherRevenueToday: number;
  voucherRevenueTodayFormatted: string;
  invoiceRevenue: number;
  invoiceRevenueFormatted: string;
  invoiceRevenueToday: number;
  invoiceRevenueTodayFormatted: string;
  invoiceCountToday: number;
  invoiceCountMonth: number;
  unpaidInvoicesCount: number;
  totalAllTimeRevenue: number;
  totalAllTimeRevenueFormatted: string;
}

interface UpcomingInvoice {
  invoiceNumber: string;
  customerName: string;
  customerUsername: string;
  amount: number;
  dueDate: string;
  status: string;
  daysUntilDue: number;
}

interface RecentActivity {
  id: string;
  user: string;
  action: string;
  time: string;
  status: 'success' | 'warning' | 'error';
}

interface AnalyticsData {
  users?: {
    byStatus: { name: string; value: number }[];
  };
  financial?: {
    incomeExpense: { month: string; income: number; expense: number }[];
  };
}

interface PaymentActivity {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerUsername: string | null;
  amount: number;
  paidAt: string;
  methodLabel: 'online' | 'transfer' | 'collector' | 'admin' | 'other';
  actorLabel: string;
}

interface PaymentActivityResponse {
  success: boolean;
  activities: PaymentActivity[];
}

interface NewCustomer {
  id: string;
  name: string;
  username: string;
  phone: string;
  status: string;
  createdAt: string;
  subscriptionType: string;
  profile: { name: string } | null;
  area: { name: string } | null;
}

interface NewCustomersResponse {
  success: boolean;
  month: string;
  count: number;
  customers: NewCustomer[];
}

interface AgentSaleEntry {
  agentId: string;
  agentName: string;
  sold: number;
  revenue: number;
}

interface DashboardStatsResponse {
  success: boolean;
  stats: DashboardStats;
  activities: RecentActivity[];
  agentSales: AgentSaleEntry[];
  agentSalesTotal: { count: number; revenue: number };
  periodLabel?: string;
}

interface AnalyticsResponse {
  success: boolean;
  data: AnalyticsData;
}

interface _ActivityLogResponse {
  success: boolean;
  total: number;
}

export default function AdminDashboard() {
  const tzInfo = getTimezoneInfo();
  const [currentTime, setCurrentTime] = useState('');
  const [currentDate, setCurrentDate] = useState('');

  const DAY_NAMES_ID = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
  const MONTH_NAMES_ID_DATE = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  function getIndonesianDate(d: Date): string {
    return `${DAY_NAMES_ID[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTH_NAMES_ID_DATE[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
  }
  // Month filter for revenue stats
  const [dashboardMonth, setDashboardMonth] = useState<string>(() => formatWIB(nowWIB(), 'yyyy-MM'));
  const { t } = useTranslation();

  // ─── React Query: Dashboard stats (30s polling) ───────────────────────────
  const dashboardQuery = useApiQuery<DashboardStatsResponse>('/api/dashboard/stats', {
    params: { month: dashboardMonth },
    refetchInterval: 30000,
    staleTime: 0,
  });

  // ─── React Query: Analytics (5min polling) ────────────────────────────────
  const analyticsQuery = useApiQuery<AnalyticsResponse>('/api/dashboard/analytics', {
    params: { type: 'all' },
    refetchInterval: 300000,
    staleTime: 0,
  });

  // ─── React Query: New customers for the selected month (same month-picker
  // as dashboard stats above) ────────────────────────────────────────────────
  const newCustomersQuery = useApiQuery<NewCustomersResponse>('/api/dashboard/new-customers', {
    params: { month: dashboardMonth },
    staleTime: 0,
  });

  // ─── React Query: Recent payment activity (1min polling) — independent of
  // the month picker above, always shows the latest settlements ───────────────
  const paymentActivityQuery = useApiQuery<PaymentActivityResponse>('/api/dashboard/payment-activity', {
    params: { limit: 15 },
    refetchInterval: 60000,
    staleTime: 0,
  });

  // Derive state from queries
  const stats = dashboardQuery.data?.stats ?? null;
  const agentSales = dashboardQuery.data?.agentSales ?? [];
  const agentSalesTotal = dashboardQuery.data?.agentSalesTotal ?? { count: 0, revenue: 0 };
  const periodLabel = dashboardQuery.data?.periodLabel ?? '';
  const analyticsData = analyticsQuery.data?.data ?? null;
  const loading = dashboardQuery.isPending;
  const analyticsLoading = analyticsQuery.isFetching;
  const newCustomers = newCustomersQuery.data?.customers ?? [];
  const newCustomersLoading = newCustomersQuery.isFetching;
  const paymentActivities = paymentActivityQuery.data?.activities ?? [];
  const paymentActivityLoading = paymentActivityQuery.isFetching;

  // Clock tick (local, 1s)
  useEffect(() => {
    const now0 = nowWIB();
    setCurrentTime(formatWIB(now0, 'HH:mm:ss'));
    setCurrentDate(getIndonesianDate(now0));

    const timeInterval = setInterval(() => {
      const now = nowWIB();
      setCurrentTime(formatWIB(now, 'HH:mm:ss'));
      setCurrentDate(getIndonesianDate(now));
    }, 1000);

    return () => clearInterval(timeInterval);
  }, []);

  // Navigate months
  const shiftMonth = (delta: number) => {
    const [y, m] = dashboardMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    const next = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    setDashboardMonth(next);
  };

  const { data: session } = useSession();
  const permissions = useAdminPermissions();
  const can = (p: string) => permissions.includes(p);

  // FreeRADIUS status only for accounts allowed to read it (settings.view).
  const radiusQuery = useApiQuery<FreeradiusStatusResponse>('/api/freeradius/status', {
    refetchInterval: 60000,
    enabled: can('settings.view'),
    queryOptions: { retry: false },
  });
  const radius = radiusQuery.data?.status;

  // Revenue trend: monthly (analytics) or daily from /api/dashboard/revenue-trend.
  const [trendPeriod, setTrendPeriod] = useState<TrendPeriod>(30);
  const dailyTrendQuery = useApiQuery<RevenueTrendResponse>('/api/dashboard/revenue-trend', {
    params: { days: trendPeriod === 'months' ? 30 : trendPeriod },
    enabled: trendPeriod !== 'months',
    refetchInterval: 300000,
    queryOptions: { retry: false },
  });
  const daily = dailyTrendQuery.data;
  const incomeChange = daily && daily.totals.previousIncome > 0
    ? ((daily.totals.income - daily.totals.previousIncome) / daily.totals.previousIncome) * 100
    : null;

  const totalMonthRevenue = stats ? (stats.invoiceRevenue + stats.voucherRevenue) : 0;
  const period = periodLabel || t('dashboard.thisMonth');
  const trend = analyticsData?.financial?.incomeExpense ?? [];
  const statusData = (analyticsData?.users?.byStatus ?? []).map((d) => {
    const key = String(d.name).toLowerCase();
    return { name: STATUS_DISPLAY[key]?.label ?? String(d.name), value: d.value };
  });
  const statusColors = Object.fromEntries(Object.values(STATUS_DISPLAY).map((v) => [v.label, v.color]));
  // Sapaan: nama lengkap akun (bukan kata pertama saja, yang membuat
  // "Super Administrator" tampil sebagai "Super"), cadangan username.
  const sessionUser = session?.user as { name?: string | null; username?: string; role?: string } | undefined;
  const displayName = sessionUser?.name?.trim() || sessionUser?.username || 'Admin';
  const ROLE_LABEL: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin', FINANCE: 'Keuangan', CUSTOMER_SERVICE: 'Customer Service', TECHNICIAN: 'Teknisi', MARKETING: 'Marketing',
  };
  const roleLabel = sessionUser?.role ? ROLE_LABEL[sessionUser.role] ?? sessionUser.role : '';
  const hour = currentTime ? Number(currentTime.slice(0, 2)) : null;
  const greeting = hour === null ? 'Selamat datang,'
    : hour >= 4 && hour < 11 ? 'Selamat pagi,'
    : hour >= 11 && hour < 15 ? 'Selamat siang,'
    : hour >= 15 && hour < 18 ? 'Selamat sore,'
    : 'Selamat malam,';

  const quickActions: { label: string; href: string; icon: React.ReactElement<{ className?: string }>; tone: Tone; perm: string }[] = [
    { label: 'Tambah Pelanggan', href: '/admin/pppoe/users/new', icon: <UserPlus />, tone: 'blue', perm: 'customers.create' },
    { label: 'Tagihan', href: '/admin/invoices', icon: <FilePlus2 />, tone: 'violet', perm: 'invoices.view' },
    { label: 'Pembayaran Manual', href: '/admin/manual-payments', icon: <CreditCard />, tone: 'emerald', perm: 'invoices.edit' },
    { label: 'Registrasi Baru', href: '/admin/pppoe/registrations', icon: <ClipboardCheck />, tone: 'amber', perm: 'registrations.view' },
    { label: 'Sesi PPPoE', href: '/admin/sessions/pppoe', icon: <Activity />, tone: 'sky', perm: 'sessions.view' },
    { label: 'Monitoring OLT', href: '/admin/olt/monitoring', icon: <Server />, tone: 'blue', perm: 'network.view' },
    { label: 'Tiket', href: '/admin/tickets', icon: <MessageSquare />, tone: 'amber', perm: 'customers.view' },
    { label: 'Laporan', href: '/admin/laporan', icon: <BarChart3 />, tone: 'violet', perm: 'reports.view' },
  ];
  const visibleActions = quickActions.filter((a) => can(a.perm));

  const refreshAll = () => { dashboardQuery.refetch(); analyticsQuery.refetch(); newCustomersQuery.refetch(); paymentActivityQuery.refetch(); };
  const isCurrentMonth = dashboardMonth >= formatWIB(nowWIB(), 'yyyy-MM');

  const methodTone: Record<PaymentActivity['methodLabel'], Tone> = {
    online: 'sky', collector: 'emerald', transfer: 'amber', admin: 'violet', other: 'slate',
  };
  const methodLabel: Record<PaymentActivity['methodLabel'], string> = {
    online: 'Online', collector: 'Kolektor', transfer: 'Transfer', admin: 'Admin', other: 'Lainnya',
  };

  return (
    <div className="relative mx-auto w-full max-w-[1600px] space-y-5 pb-8">
      {/* Welcome */}
      <section className="ao-hero ao-card px-5 py-5 sm:px-6 sm:py-6">
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{greeting}</p>
            <h1 className="mt-0.5 truncate text-[1.625rem] font-bold leading-tight tracking-tight text-foreground sm:text-3xl" title={displayName}>{displayName}</h1>
            {(roleLabel || sessionUser?.username) && (
              <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {roleLabel && <StatusPill tone="blue" dot={false}>{roleLabel}</StatusPill>}
                {sessionUser?.username && <span className="font-mono">@{sessionUser.username}</span>}
              </p>
            )}
            <p className="mt-1.5 text-sm text-muted-foreground">Kelola pelanggan, jaringan, tagihan, dan operasional ISP di satu tempat.</p>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />{currentDate}</span>
              <span aria-hidden>·</span><span className="tabular-nums" title={tzInfo.name}>{currentTime} {tzInfo.abbreviation}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-11 items-center gap-1 rounded-xl border border-border bg-card px-1 shadow-[var(--ao-shadow-sm)]" role="group" aria-label="Periode">
              <button onClick={() => shiftMonth(-1)} className="ao-focus flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground" aria-label={t('dashboard.prevMonth')}>
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[132px] px-1 text-center text-sm">
                <span className="text-muted-foreground">Periode: </span>
                <span className="font-semibold text-foreground">{periodLabel || '…'}</span>
              </span>
              <button onClick={() => shiftMonth(1)} disabled={isCurrentMonth} className="ao-focus flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30" aria-label={t('dashboard.nextMonth')}>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <button
              onClick={refreshAll}
              disabled={loading || analyticsLoading}
              className="ao-focus flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-[var(--ao-shadow-sm)] transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${(loading || analyticsLoading) ? 'animate-spin' : ''}`} />
              {t('common.refresh')}
            </button>
          </div>
        </div>
      </section>

      {/* Key metrics */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
        <StatCard title="Total Pelanggan" value={stats?.totalPppoeUsers.toLocaleString('id-ID') ?? '—'} icon={<Users />} tone="blue" href="/admin/pppoe/users" loading={loading} hint="Semua pelanggan PPPoE" />
        <StatCard title="Pelanggan Aktif" value={stats?.activePppoeUsers.toLocaleString('id-ID') ?? '—'} icon={<Wifi />} tone="emerald" loading={loading} hint="Status PPPoE aktif" />
        <StatCard title="Tagihan Belum Dibayar" value={stats?.unpaidInvoicesCount.toLocaleString('id-ID') ?? '—'} icon={<Receipt />} tone="red" href="/admin/invoices" loading={loading} hint="Pending dan lewat jatuh tempo" />
        <StatCard title="Pendapatan" value={stats ? fmtIDR(totalMonthRevenue) : '—'} icon={<TrendingUp />} tone="violet" loading={loading} hint={`Invoice + voucher · ${period}`} className="order-last col-span-2 lg:order-none lg:col-span-1" />
        <StatCard title="Registrasi Menunggu" value={stats?.newRegistrations.toLocaleString('id-ID') ?? '—'} icon={<UserPlus />} tone="amber" href="/admin/pppoe/registrations" loading={loading} hint="Registrasi online baru" />
      </div>

      {/* Secondary metrics */}
      {stats && (
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-6">
          <MiniStat label={t('dashboard.activePppoeSessions')} value={stats.activeSessionsPPPoE.toLocaleString('id-ID')} icon={<Activity />} tone="sky" href="/admin/sessions/pppoe" />
          <MiniStat label={t('dashboard.activeHotspotSessions')} value={stats.activeSessionsHotspot.toLocaleString('id-ID')} icon={<Wifi />} tone="sky" href="/admin/sessions/hotspot" />
          <MiniStat label={t('dashboard.unusedVouchers')} value={stats.unusedVouchers.toLocaleString('id-ID')} icon={<Ticket />} tone="blue" />
          <MiniStat label={t('dashboard.isolatedCustomers')} value={stats.isolatedCount.toLocaleString('id-ID')} icon={<ShieldBan />} tone="amber" />
          <MiniStat label={t('dashboard.suspendedCustomers')} value={stats.suspendedCount.toLocaleString('id-ID')} icon={<UserX />} tone="red" />
          <MiniStat label={`${t('dashboard.invoiceRevenue')} hari ini`} value={`${stats.invoiceRevenueTodayFormatted} (${stats.invoiceCountToday})`} icon={<DollarSign />} tone="emerald" />
        </div>
      )}

      {/* Revenue trend + customer status */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SectionCard
          className="xl:col-span-2"
          title="Tren Keuangan"
          description={trendPeriod === 'months' ? 'Pemasukan dan pengeluaran 6 bulan terakhir' : `Pemasukan dan pengeluaran ${trendPeriod} hari terakhir`}
          icon={<LineChartIcon />}
          tone="blue"
          action={
            <div className="flex rounded-xl border border-border bg-muted/60 p-0.5" role="tablist" aria-label="Periode tren">
              {TREND_OPTIONS.map((o) => (
                <button
                  key={String(o.value)}
                  role="tab"
                  aria-selected={trendPeriod === o.value}
                  onClick={() => setTrendPeriod(o.value)}
                  className={`ao-focus rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3 ${trendPeriod === o.value ? 'ao-gradient-primary text-white shadow-[0_4px_10px_-4px_rgb(70_95_255/0.6)]' : 'text-muted-foreground hover:text-foreground'}`}
                >
                  {o.label}
                </button>
              ))}
            </div>
          }
        >
          {trendPeriod === 'months' ? (
            <>
              {stats && (
                <div className="mb-3 flex flex-wrap items-end gap-x-6 gap-y-2">
                  <div>
                    <p className="text-xs text-muted-foreground">{t('dashboard.invoiceRevenue')} · {period}</p>
                    <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{stats.invoiceRevenueFormatted}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('dashboard.voucherRevenue')} · {period}</p>
                    <p className="text-base font-semibold tabular-nums text-foreground">{stats.voucherRevenueFormatted}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Omzet sepanjang waktu</p>
                    <p className="text-base font-semibold tabular-nums text-foreground">{stats.totalAllTimeRevenueFormatted}</p>
                  </div>
                </div>
              )}
              <RevenueTrendChart data={trend} loading={analyticsLoading && trend.length === 0} height={250} />
            </>
          ) : (
            <>
              <div className="mb-3 flex flex-wrap items-end gap-x-6 gap-y-2">
                <div>
                  <p className="text-xs text-muted-foreground">Pemasukan {trendPeriod} hari</p>
                  <div className="flex items-center gap-2">
                    <p className="text-xl font-bold tabular-nums text-foreground sm:text-2xl">{daily ? fmtIDR(daily.totals.income) : '—'}</p>
                    {incomeChange !== null && (
                      <StatusPill tone={incomeChange >= 0 ? 'emerald' : 'red'} dot={false}>
                        {incomeChange >= 0 ? '▲' : '▼'} {Math.abs(incomeChange).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%
                      </StatusPill>
                    )}
                  </div>
                  {incomeChange !== null && <p className="text-xs text-muted-foreground">dibanding {trendPeriod} hari sebelumnya</p>}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Pengeluaran {trendPeriod} hari</p>
                  <p className="text-base font-semibold tabular-nums text-foreground">{daily ? fmtIDR(daily.totals.expense) : '—'}</p>
                </div>
              </div>
              {dailyTrendQuery.isError ? (
                <EmptyState compact icon={<LineChartIcon />} title="Tren harian belum tersedia" description="Perbarui server agar data harian bisa dimuat." />
              ) : (
                <RevenueTrendChart data={daily?.series ?? []} xKey="label" loading={dailyTrendQuery.isPending} height={250} />
              )}
            </>
          )}
        </SectionCard>

        <SectionCard title={t('dashboard.customerStatus')} description="Distribusi status layanan pelanggan" icon={<PieChartIcon />} tone="violet">
          <StatusDonut data={statusData} loading={analyticsLoading && statusData.length === 0} height={168} centerLabel="Pelanggan" colors={statusColors} />
        </SectionCard>
      </div>

      {/* Network + payments + due soon */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <SectionCard title="Ringkasan Jaringan" description="Kondisi layanan dari data sesi dan RADIUS" icon={<Network />} tone="sky">
          <ul className="divide-y divide-border">
            <li className="flex items-center gap-3 py-2.5 first:pt-0">
              <span className="ao-tone-sky ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><Activity className="h-4 w-4" /></span>
              <span className="flex-1 text-sm font-medium text-foreground">Sesi PPPoE</span>
              <span className="text-sm tabular-nums text-muted-foreground">{stats?.activeSessionsPPPoE.toLocaleString('id-ID') ?? '—'} online</span>
            </li>
            <li className="flex items-center gap-3 py-2.5">
              <span className="ao-tone-sky ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><Wifi className="h-4 w-4" /></span>
              <span className="flex-1 text-sm font-medium text-foreground">Sesi Hotspot</span>
              <span className="text-sm tabular-nums text-muted-foreground">{stats?.activeSessionsHotspot.toLocaleString('id-ID') ?? '—'} online</span>
            </li>
            <li className="flex items-center gap-3 py-2.5">
              <span className="ao-tone-amber ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><ShieldBan className="h-4 w-4" /></span>
              <span className="flex-1 text-sm font-medium text-foreground">Pelanggan terisolir</span>
              <span className="text-sm tabular-nums text-muted-foreground">{stats?.isolatedCount.toLocaleString('id-ID') ?? '—'}</span>
            </li>
            {can('settings.view') && (
              <li className="flex items-center gap-3 py-2.5 last:pb-0">
                <span className="ao-tone-blue ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"><Server className="h-4 w-4" /></span>
                <span className="flex-1 text-sm font-medium text-foreground">FreeRADIUS</span>
                {radiusQuery.isPending ? (
                  <span className="h-5 w-16 animate-pulse rounded-full bg-muted" />
                ) : radius ? (
                  <StatusPill tone={radius.running ? 'emerald' : 'red'}>{radius.running ? 'Berjalan' : 'Berhenti'}</StatusPill>
                ) : (
                  <StatusPill tone="slate">Tidak diketahui</StatusPill>
                )}
              </li>
            )}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            {can('routers.view') && <Link href="/admin/network/routers" className="ao-focus inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary"><RouterIcon className="h-3.5 w-3.5" />Router/NAS</Link>}
            {can('network.view') && <Link href="/admin/olt/monitoring" className="ao-focus inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary"><Server className="h-3.5 w-3.5" />OLT/ONU</Link>}
            {can('settings.view') && <Link href="/admin/freeradius/status" className="ao-focus inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary"><Server className="h-3.5 w-3.5" />FreeRADIUS</Link>}
          </div>
        </SectionCard>

        <SectionCard
          title={t('dashboard.paymentActivity')}
          description={t('dashboard.paymentActivitySubtitle')}
          icon={<Wallet />}
          tone="emerald"
          bodyClassName="pt-2 sm:pt-2"
        >
          {paymentActivityLoading && paymentActivities.length === 0 ? (
            <SkeletonRows rows={4} />
          ) : paymentActivities.length === 0 ? (
            <EmptyState compact icon={<Wallet />} title={t('dashboard.noPaymentActivity')} />
          ) : (
            <ul className="-mx-1 max-h-[296px] divide-y divide-border overflow-y-auto px-1">
              {paymentActivities.map((activity) => (
                <li key={activity.id} className="flex items-center gap-3 py-2.5">
                  <span className={`ao-tone-${methodTone[activity.methodLabel]} ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg`}>
                    <Wallet className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-foreground">{activity.customerName}</p>
                    <p className="truncate text-xs text-muted-foreground">{methodLabel[activity.methodLabel]} · {activity.actorLabel}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-semibold tabular-nums text-foreground">{fmtIDR(activity.amount)}</p>
                    <p className="text-xs tabular-nums text-muted-foreground">{formatWIB(new Date(activity.paidAt), 'dd MMM, HH:mm')}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          className="lg:col-span-2 xl:col-span-1"
          title="Perlu Tindakan"
          description={stats?.upcomingInvoices?.length ? `${stats.upcomingInvoices.length} pelanggan (H-7 s/d jatuh tempo)` : 'Pelanggan dengan tagihan mendekati jatuh tempo'}
          icon={<CalendarClock />}
          tone="red"
          action={<Link href="/admin/invoices" className="ao-focus rounded text-xs font-semibold text-primary hover:underline dark:text-[#a5b4fc]">Lihat semua</Link>}
          bodyClassName="pt-2 sm:pt-2"
        >
          {!stats ? (
            <SkeletonRows rows={4} />
          ) : stats.upcomingInvoices.length === 0 ? (
            <EmptyState compact icon={<CheckCircle2 />} title="Tidak ada tagihan mendekati jatuh tempo" />
          ) : (
            <ul className="-mx-1 max-h-[296px] divide-y divide-border overflow-y-auto px-1">
              {stats.upcomingInvoices.map((inv) => {
                const isOverdue = inv.status === 'OVERDUE';
                const isUrgent = !isOverdue && inv.daysUntilDue <= 3;
                const tone: Tone = isOverdue ? 'red' : isUrgent ? 'amber' : 'slate';
                const labelText = isOverdue ? `Terlambat ${Math.abs(inv.daysUntilDue)} hari` : inv.daysUntilDue === 0 ? 'Hari ini' : `${inv.daysUntilDue} hari lagi`;
                return (
                  <li key={inv.invoiceNumber} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-foreground">{inv.customerName}</p>
                      <p className="truncate text-xs text-muted-foreground">{inv.invoiceNumber} · {inv.customerUsername}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-semibold tabular-nums text-foreground">{fmtIDR(inv.amount)}</span>
                      <StatusPill tone={tone} dot={false}>{labelText}</StatusPill>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>

      {/* Quick actions */}
        <SectionCard title="Aksi Cepat" description="Menu yang sering dipakai" icon={<Zap />} tone="amber">
          {visibleActions.length === 0 ? (
            <EmptyState compact icon={<Zap />} title="Belum ada aksi untuk akun ini" />
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 xl:grid-cols-8">
              {visibleActions.map((a) => <QuickActionCard key={a.href} label={a.label} href={a.href} icon={a.icon} tone={a.tone} />)}
            </div>
          )}
        </SectionCard>

      {/* Agent sales + new customers */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">

        <SectionCard
          title={t('dashboard.agentVoucherSales')}
          description={t('dashboard.agentVoucherSalesSubtitle')}
          icon={<Store />}
          tone="violet"
          action={<StatusPill tone="violet" dot={false}>{agentSalesTotal.count} {t('dashboard.agentVouchersSold')}</StatusPill>}
          bodyClassName="pt-2 sm:pt-2"
        >
          {agentSales.length === 0 ? (
            <EmptyState compact icon={<Store />} title={t('dashboard.noAgentSales')} />
          ) : (
            <>
              <ul className="divide-y divide-border">
                {agentSales.map((agent, i) => (
                  <li key={agent.agentId} className="flex items-center gap-3 py-2.5">
                    <span className="ao-gradient-primary flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold text-white">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-foreground">{agent.agentName}</span>
                    <span className="w-16 text-right text-sm tabular-nums text-muted-foreground">{agent.sold.toLocaleString('id-ID')}</span>
                    <span className="w-28 text-right text-sm font-semibold tabular-nums text-foreground">{fmtIDR(agent.revenue)}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-2 flex items-center justify-between border-t border-border pt-3">
                <span className="text-xs text-muted-foreground">{t('dashboard.agentTotalRevenue')}</span>
                <span className="text-sm font-bold tabular-nums text-foreground">{fmtIDR(agentSalesTotal.revenue)}</span>
              </div>
            </>
          )}
        </SectionCard>
        <SectionCard
          className="xl:col-span-2"
          title={t('dashboard.newCustomers')}
          description={periodLabel}
          icon={<UserPlus />}
          tone="blue"
          action={<StatusPill tone="blue" dot={false}>{newCustomers.length} {t('dashboard.customers')}</StatusPill>}
          bodyClassName="px-0 pb-0 sm:px-0 sm:pb-0"
        >
          {newCustomersLoading ? (
            <div className="px-4 pb-4 sm:px-5"><SkeletonRows rows={3} /></div>
          ) : newCustomers.length === 0 ? (
            <EmptyState compact icon={<UserPlus />} title={t('dashboard.noNewCustomers')} />
          ) : (
            <div className="overflow-x-auto">
              <table className="ao-table w-full text-left">
                <thead>
                  <tr className="border-y border-border">
                    {[t('dashboard.customerName'), 'Username', t('dashboard.package'), 'Area', t('dashboard.registeredAt'), 'Status'].map((h) => (
                      <th key={h} className="whitespace-nowrap px-4 py-2.5 sm:px-5">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {newCustomers.map((c) => {
                    const key = c.status.toLowerCase();
                    const tone: Tone = key === 'active' ? 'emerald' : key === 'isolated' || key === 'suspended' ? 'amber' : key === 'blocked' || key === 'stop' ? 'red' : 'slate';
                    return (
                      <tr key={c.id}>
                        <td className="whitespace-nowrap px-4 py-3 text-sm font-medium text-foreground sm:px-5">{c.name}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-muted-foreground sm:px-5">{c.username}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-muted-foreground sm:px-5">{c.profile?.name || '-'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm text-muted-foreground sm:px-5">{c.area?.name || '-'}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-sm tabular-nums text-muted-foreground sm:px-5">{formatWIB(new Date(c.createdAt), 'dd MMM yyyy')}</td>
                        <td className="whitespace-nowrap px-4 py-3 sm:px-5"><StatusPill tone={tone}>{STATUS_DISPLAY[key]?.label ?? c.status}</StatusPill></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </SectionCard>
      </div>

    </div>
  );
}
