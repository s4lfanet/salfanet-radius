'use client';

import { useState, useEffect, useCallback, Suspense, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useSession, signOut, SessionProvider } from 'next-auth/react';
import { useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';
import { Smartphone, LayoutDashboard, BookOpen, Users, Wrench, Wifi, Receipt, CreditCard, Wallet, Clock, MessageSquare, Settings, Menu, X, ChevronDown, ChevronRight, Shield, LogOut, Router, AlertTriangle, Timer, Server, Bell, UserCheck, Gift, Globe, BarChart3, FileText, Activity, Cable, GitBranch, Mail, MessageCircle, Send, Inbox, TrendingDown, Landmark, Heart, Search, PanelLeftClose, PanelLeftOpen, Bot, Package } from 'lucide-react';
import { cn } from '@/lib/utils';
import { apiAdmin, onUnauthorized } from '@/lib/api';
import { useAppStore } from '@/lib/store';
import NotificationDropdown from '@/components/NotificationDropdown';
import { PageGuideButton } from '@/components/admin/PageGuide';
import { AdminLoadingGlow } from '@/components/AdminBackgroundGlow';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useTranslation } from '@/hooks/useTranslation';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import { ThemeSwitcher } from '@/components/ao';
import { GlobalSearch, type MenuEntry } from '@/components/ao/GlobalSearch';
import { AdminPermissionsContext } from './admin-context';
import { CyberToastProvider, useToast } from '@/components/cyberpunk/CyberToast';
import SidebarPushToggle from '@/components/push/SidebarPushToggle';
import { registerGlobalToast, registerGlobalConfirm } from '@/lib/sweetalert';
import { formatInTimeZone } from 'date-fns-tz';
import { getCurrentTimezone } from '@/lib/timezone';
import { UpdateAvailableDialog } from '@/components/admin/UpdateAvailableDialog';
import { id as localeId } from 'date-fns/locale';

interface MenuItem {
  titleKey: string;
  icon: React.ReactNode;
  href?: string;
  children?: { titleKey: string; href: string; badge?: string; requiredPermission?: string }[];
  badge?: string;
  requiredPermission?: string;
}

interface MenuGroup {
  titleKey: string;
  items: MenuItem[];
}

const dashboardMenuItem: MenuItem = {
  titleKey: 'nav.dashboard',
  icon: <LayoutDashboard className="w-4 h-4" />,
  href: '/admin',
  requiredPermission: 'dashboard.view',
};

// First-time setup order and every page's guide; open to all admins.
const guideMenuItem: MenuItem = {
  titleKey: 'nav.guideCenter',
  icon: <BookOpen className="w-4 h-4" />,
  href: '/admin/panduan',
};

const menuGroups: MenuGroup[] = [
  {
    titleKey: 'nav.catCustomerAgent',
    items: [
      {
        titleKey: 'nav.pppoe',
        icon: <Users className="w-4 h-4" />,
        requiredPermission: 'customers.view',
        children: [
          { titleKey: 'nav.users', href: '/admin/pppoe/users', requiredPermission: 'customers.view' },
          { titleKey: 'nav.profiles', href: '/admin/pppoe/profiles', requiredPermission: 'customers.view' },
          { titleKey: 'nav.manageAreas', href: '/admin/pppoe/areas', requiredPermission: 'customers.view' },
          { titleKey: 'nav.installers', href: '/admin/pppoe/installers', requiredPermission: 'customers.view' },
          { titleKey: 'nav.addons', href: '/admin/pppoe/addons', requiredPermission: 'customers.view' },
          { titleKey: 'nav.approvals', href: '/admin/pppoe/approvals', badge: 'pending', requiredPermission: 'registrations.approve' },
          { titleKey: 'nav.registrations', href: '/admin/pppoe/registrations', badge: 'pending', requiredPermission: 'registrations.view' },
          { titleKey: 'nav.suspendRequests', href: '/admin/suspend-requests', requiredPermission: 'customers.view' },
          { titleKey: 'nav.stoppedUsers', href: '/admin/pppoe/stopped', requiredPermission: 'customers.view' },
        ],
      },
      {
        titleKey: 'nav.hotspot',
        icon: <Wifi className="w-4 h-4" />,
        requiredPermission: 'hotspot.view',
        children: [
          { titleKey: 'nav.voucher', href: '/admin/hotspot/voucher', requiredPermission: 'vouchers.view' },
          { titleKey: 'nav.profile', href: '/admin/hotspot/profile', requiredPermission: 'hotspot.view' },
          { titleKey: 'nav.template', href: '/admin/hotspot/template', requiredPermission: 'hotspot.view' },
          { titleKey: 'nav.evoucher', href: '/admin/hotspot/evoucher', requiredPermission: 'invoices.view' },
        ],
      },
      {
        titleKey: 'nav.agent',
        icon: <UserCheck className="w-4 h-4" />,
        requiredPermission: 'hotspot.view',
        children: [
          { titleKey: 'nav.agentList', href: '/admin/hotspot/agent', requiredPermission: 'hotspot.view' },
          { titleKey: 'nav.agentReport', href: '/admin/hotspot/agent-report', requiredPermission: 'reports.view' },
        ],
      },
      {
        titleKey: 'nav.isolation',
        icon: <Shield className="w-4 h-4" />,
        requiredPermission: 'customers.view',
        children: [
          { titleKey: 'nav.isolatedUsers', href: '/admin/isolated-users', requiredPermission: 'customers.view' },
          { titleKey: 'nav.ontRemovalTasks', href: '/admin/ont-removal-tasks', requiredPermission: 'customers.isolate' },
          { titleKey: 'nav.isolationSettings', href: '/admin/settings/isolation', requiredPermission: 'settings.view' },
          { titleKey: 'nav.mikrotikSetup', href: '/admin/settings/isolation/mikrotik', requiredPermission: 'settings.view' },
        ],
      },
      {
        titleKey: 'nav.referral',
        icon: <Gift className="w-4 h-4" />,
        requiredPermission: 'customers.view',
        children: [
          { titleKey: 'nav.referralList', href: '/admin/referrals', requiredPermission: 'customers.view' },
          { titleKey: 'nav.referralSettings', href: '/admin/settings/referral', requiredPermission: 'settings.view' },
        ],
      },
    ],
  },
  {
    titleKey: 'nav.catBillingTransactions',
    items: [
      {
        titleKey: 'nav.invoices',
        icon: <Receipt className="w-4 h-4" />,
        href: '/admin/invoices',
        requiredPermission: 'invoices.view',
      },
      {
        titleKey: 'nav.tunggakan',
        icon: <Clock className="w-4 h-4" />,
        href: '/admin/invoices/tunggakan',
        requiredPermission: 'invoices.view',
      },
      {
        titleKey: 'nav.payment',
        icon: <CreditCard className="w-4 h-4" />,
        // No group permission: Keuangan needs Pembayaran Manual without the
        // gateway settings; each item carries its own.
        children: [
          { titleKey: 'nav.paymentGateway', href: '/admin/payment-gateway', requiredPermission: 'settings.payment' },
          { titleKey: 'nav.manualPayments', href: '/admin/manual-payments', badge: 'manualPayments', requiredPermission: 'invoices.edit' },
          { titleKey: 'nav.bankAccounts', href: '/admin/payment/bank-accounts', requiredPermission: 'settings.payment' },
        ],
      },
      {
        titleKey: 'nav.transaksi',
        icon: <Wallet className="w-4 h-4" />,
        href: '/admin/keuangan',
        requiredPermission: 'keuangan.view',
      },
      {
        titleKey: 'nav.biayaOperasional',
        icon: <TrendingDown className="w-4 h-4" />,
        href: '/admin/keuangan/pengeluaran',
        requiredPermission: 'keuangan.view',
      },
      {
        titleKey: 'nav.kewajibanRegulasi',
        icon: <Landmark className="w-4 h-4" />,
        href: '/admin/keuangan/kewajiban',
        requiredPermission: 'keuangan.view',
      },
      {
        titleKey: 'nav.agentDeposits',
        icon: <Wallet className="w-4 h-4" />,
        href: '/admin/hotspot/agent/deposits',
        requiredPermission: 'invoices.approve',
      },
      {
        titleKey: 'nav.topupRequests',
        icon: <Wallet className="w-4 h-4" />,
        href: '/admin/topup-requests',
        requiredPermission: 'invoices.approve',
      },
      {
        titleKey: 'nav.rekapVoucher',
        icon: <BarChart3 className="w-4 h-4" />,
        href: '/admin/hotspot/rekap-voucher',
        requiredPermission: 'reports.view',
      },
      {
        titleKey: 'nav.collectorSettlements',
        icon: <Wallet className="w-4 h-4" />,
        href: '/admin/collector-settlements',
        requiredPermission: 'keuangan.view',
      },
      {
        titleKey: 'nav.paymentProofs',
        icon: <Inbox className="w-4 h-4" />,
        href: '/admin/payment-proofs',
        requiredPermission: 'keuangan.view',
      },
      {
        titleKey: 'nav.laporanData',
        icon: <BarChart3 className="w-4 h-4" />,
        href: '/admin/laporan',
        requiredPermission: 'reports.view',
      },
    ],
  },
  {
    titleKey: 'nav.catNetwork',
    items: [
      {
        titleKey: 'nav.sessions',
        icon: <Clock className="w-4 h-4" />,
        requiredPermission: 'sessions.view',
        children: [
          { titleKey: 'nav.pppoeSessions', href: '/admin/sessions/pppoe', requiredPermission: 'sessions.view' },
          { titleKey: 'nav.hotspotSessions', href: '/admin/sessions/hotspot', requiredPermission: 'sessions.view' },
        ],
      },
      {
        titleKey: 'nav.router',
        icon: <Router className="w-4 h-4" />,
        requiredPermission: 'routers.view',
        children: [
          { titleKey: 'nav.routerNas', href: '/admin/network/routers', requiredPermission: 'routers.view' },
          { titleKey: 'nav.vpnServer', href: '/admin/network/vpn-server', requiredPermission: 'routers.view' },
          { titleKey: 'nav.vpnClient', href: '/admin/network/vpn-client', requiredPermission: 'routers.view' },
        ],
      },
      {
        titleKey: 'nav.oltAndOnu',
        icon: <Server className="w-4 h-4" />,
        requiredPermission: 'network.view',
        children: [
          { titleKey: 'nav.oltManagement', href: '/admin/network/olts', requiredPermission: 'network.view' },
          { titleKey: 'nav.oltMonitoring', href: '/admin/olt/monitoring', requiredPermission: 'network.view' },
          { titleKey: 'nav.oltAlerts', href: '/admin/olt/alerts', requiredPermission: 'network.view' },
        ],
      },
      {
        titleKey: 'nav.genieacs',
        icon: <Router className="w-4 h-4" />,
        requiredPermission: 'settings.genieacs',
        // Hanya Devices + Settings yang tampil; item lain tetap ada
        // (halaman masih bisa dibuka lewat URL).
        children: [
          { titleKey: 'nav.devices', href: '/admin/genieacs/devices', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.tasks', href: '/admin/genieacs/tasks', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.virtualParameters', href: '/admin/genieacs/virtual-parameters', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.parameterConfig', href: '/admin/genieacs/parameter-config', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.presets', href: '/admin/genieacs/presets', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.vpScripts', href: '/admin/genieacs/vp-scripts', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.provisions', href: '/admin/genieacs/provisions', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.faults', href: '/admin/genieacs/faults', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.config', href: '/admin/genieacs/config', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.autoProvision', href: '/admin/genieacs/auto-provision', requiredPermission: 'settings.genieacs' },
          { titleKey: 'nav.genieacsSettings', href: '/admin/genieacs/settings', requiredPermission: 'settings.genieacs' },
          // { titleKey: 'nav.guide', href: '/admin/genieacs/guide', requiredPermission: 'settings.genieacs' },
        ],
      },
      {
        titleKey: 'nav.freeradius',
        icon: <Server className="w-4 h-4" />,
        requiredPermission: 'settings.view',
        children: [
          { titleKey: 'nav.radiusStatus', href: '/admin/freeradius/status', requiredPermission: 'settings.view' },
          { titleKey: 'nav.radiusConfig', href: '/admin/freeradius/config', requiredPermission: 'settings.view' },
          { titleKey: 'nav.radTest', href: '/admin/freeradius/radtest', requiredPermission: 'settings.view' },
          { titleKey: 'nav.radCheck', href: '/admin/freeradius/radcheck', requiredPermission: 'settings.view' },
          { titleKey: 'nav.radiusLogs', href: '/admin/freeradius/logs', requiredPermission: 'settings.view' },
          { titleKey: 'nav.radiusAuthLog', href: '/admin/freeradius/auth-log', requiredPermission: 'settings.view' },
          { titleKey: 'nav.radiusBackup', href: '/admin/freeradius/backup', requiredPermission: 'settings.view' },
          { titleKey: 'nav.ipPool', href: '/admin/ippool', requiredPermission: 'settings.view' },
        ],
      },
    ],
  },
  {
    titleKey: 'nav.catInfrastruktur',
    items: [
      {
        titleKey: 'nav.topology',
        icon: <Globe className="w-4 h-4" />,
        requiredPermission: 'network.view',
        children: [
          // Peta Jaringan = satu-satunya peta; Infrastruktur = daftar OTB/JC/ODC/ODP.
          // Halaman lama (Peta Jaringan, ODC, ODP) tetap ada via URL tapi tidak
          // lagi di sidebar karena datanya duplikat dengan dua menu ini.
          { titleKey: 'nav.unifiedMap', href: '/admin/network/unified-map', requiredPermission: 'network.view' },
          { titleKey: 'nav.infrastructure', href: '/admin/network/infrastruktur', requiredPermission: 'network.view' },
          { titleKey: 'nav.splitterDiagrams', href: '/admin/network/diagrams', requiredPermission: 'network.view' },
          { titleKey: 'nav.networkTrace', href: '/admin/network/trace', requiredPermission: 'network.view' },
          { titleKey: 'nav.networkHealth', href: '/admin/network/health', requiredPermission: 'network.view' },
          { titleKey: 'nav.networkIncidents', href: '/admin/network/incidents', requiredPermission: 'network.view' },
          { titleKey: 'nav.networkLossBudget', href: '/admin/network/loss-budget', requiredPermission: 'network.view' },
        ],
      },
      {
        titleKey: 'nav.fiberManagement',
        icon: <Cable className="w-4 h-4" />,
        requiredPermission: 'network.view',
        children: [
          { titleKey: 'nav.fiberCables', href: '/admin/network/fiber-cables', requiredPermission: 'network.view' },
          { titleKey: 'nav.fiberCores', href: '/admin/network/fiber-cores', requiredPermission: 'network.view' },
          { titleKey: 'nav.splicePoints', href: '/admin/network/splice-points', requiredPermission: 'network.view' },
        ],
      },
    ],
  },
  {
    titleKey: 'nav.catManagement',
    items: [
      {
        titleKey: 'nav.tickets',
        icon: <MessageSquare className="w-4 h-4" />,
        requiredPermission: 'customers.view',
        children: [
          { titleKey: 'nav.allTickets', href: '/admin/tickets', requiredPermission: 'customers.view' },
          { titleKey: 'nav.ticketCategories', href: '/admin/tickets/categories', requiredPermission: 'settings.view' },
        ],
      },
      {
        titleKey: 'nav.activityLogs',
        icon: <Activity className="w-4 h-4" />,
        href: '/admin/logs/activity',
        requiredPermission: 'settings.view',
      },
      {
        titleKey: 'nav.management',
        icon: <Shield className="w-4 h-4" />,
        href: '/admin/management',
        requiredPermission: 'users.view',
      },
      {
        titleKey: 'nav.manageTechnicians',
        icon: <Wrench className="w-4 h-4" />,
        href: '/admin/technicians',
        requiredPermission: 'users.view',
      },
      {
        titleKey: 'nav.manageCollectors',
        icon: <Users className="w-4 h-4" />,
        href: '/admin/collectors',
        requiredPermission: 'users.view',
      },
      {
        titleKey: 'nav.ppob',
        icon: <Smartphone className="w-4 h-4" />,
        href: '/admin/ppob',
        requiredPermission: 'digiflazz.view',
      },
      {
        titleKey: 'nav.inventory',
        icon: <Package className="w-4 h-4" />,
        href: '/admin/inventory',
        requiredPermission: 'inventory.view',
      },
      {
        titleKey: 'nav.kepegawaian',
        icon: <UserCheck className="w-4 h-4" />,
        requiredPermission: 'attendance.view',
        children: [
          { titleKey: 'nav.employees', href: '/admin/kepegawaian/karyawan', requiredPermission: 'attendance.view' },
          { titleKey: 'nav.shiftSchedule', href: '/admin/kepegawaian/shift', requiredPermission: 'attendance.view' },
          { titleKey: 'nav.attendance', href: '/admin/kepegawaian/absensi', requiredPermission: 'attendance.view' },
          { titleKey: 'nav.tracking', href: '/admin/kepegawaian/pelacakan', requiredPermission: 'tracking.view' },
          { titleKey: 'nav.attendanceReport', href: '/admin/kepegawaian/laporan', requiredPermission: 'attendance.view' },
          { titleKey: 'nav.payroll', href: '/admin/kepegawaian/gaji', requiredPermission: 'payroll.view' },
          { titleKey: 'nav.cashAdvance', href: '/admin/kepegawaian/kasbon', requiredPermission: 'payroll.view' },
        ],
      },
      {
        titleKey: 'nav.aiAssistant',
        icon: <Bot className="w-4 h-4" />,
        href: '/admin/asisten-ai',
        requiredPermission: 'settings.view',
      },
      {
        titleKey: 'nav.settingsMenu',
        icon: <Settings className="w-4 h-4" />,
        requiredPermission: 'settings.view',
        children: [
          { titleKey: 'nav.company', href: '/admin/settings/company', requiredPermission: 'settings.company' },
          { titleKey: 'nav.footerSettings', href: '/admin/settings/footer', requiredPermission: 'settings.company' },
          { titleKey: 'nav.promoBanner', href: '/admin/settings/promo-banner', requiredPermission: 'settings.company' },
          { titleKey: 'nav.aiSettings', href: '/admin/settings/ai', requiredPermission: 'settings.view' },
          { titleKey: 'nav.database', href: '/admin/settings/database', requiredPermission: 'settings.view' },
          { titleKey: 'nav.security', href: '/admin/settings/security', requiredPermission: 'settings.view' },
          { titleKey: 'nav.cronJobs', href: '/admin/settings/cron', requiredPermission: 'settings.cron' },
          { titleKey: 'nav.systemUpdate', href: '/admin/system', requiredPermission: 'settings.view' },
          { titleKey: 'nav.cloudflare_tunnel', href: '/admin/settings/cloudflare-tunnel', requiredPermission: 'settings.view' },
          { titleKey: 'nav.downloadApk', href: '/admin/download-apk', requiredPermission: 'settings.view' },
        ],
      },
    ],
  },
  {
    titleKey: 'nav.catNotifikasi',
    items: [
      {
        titleKey: 'nav.notifications',
        icon: <Bell className="w-4 h-4" />,
        href: '/admin/notifications',
        badge: 'notifications',
        requiredPermission: 'dashboard.view',
      },
      {
        titleKey: 'nav.pushNotifications',
        icon: <Bell className="w-4 h-4" />,
        href: '/admin/notifications/push',
        requiredPermission: 'notifications.manage',
      },
      {
        titleKey: 'nav.whatsapp',
        icon: <MessageCircle className="w-4 h-4" />,
        href: '/admin/settings/whatsapp',
        requiredPermission: 'whatsapp.view',
        children: [
          { titleKey: 'nav.providers', href: '/admin/settings/whatsapp?tab=providers', requiredPermission: 'whatsapp.providers' },
          { titleKey: 'nav.templates', href: '/admin/settings/whatsapp?tab=templates', requiredPermission: 'whatsapp.templates' },
          { titleKey: 'nav.notifications', href: '/admin/settings/whatsapp?tab=notifications', requiredPermission: 'whatsapp.view' },
          { titleKey: 'nav.send', href: '/admin/settings/whatsapp?tab=send', requiredPermission: 'whatsapp.send' },
          { titleKey: 'nav.history', href: '/admin/settings/whatsapp?tab=history', requiredPermission: 'whatsapp.view' },
        ],
      },
      {
        titleKey: 'nav.email',
        icon: <Mail className="w-4 h-4" />,
        href: '/admin/settings/email',
        requiredPermission: 'settings.view',
      },
      {
        titleKey: 'nav.telegram',
        icon: <Send className="w-4 h-4" />,
        href: '/admin/settings/telegram',
        requiredPermission: 'settings.view',
      },
      {
        titleKey: 'nav.telegramBot',
        icon: <Send className="w-4 h-4" />,
        href: '/admin/settings/telegram-bot',
        requiredPermission: 'settings.view',
      },
      {
        titleKey: 'nav.isolationTemplates',
        icon: <FileText className="w-4 h-4" />,
        href: '/admin/settings/isolation/templates',
        requiredPermission: 'settings.view',
      },
    ],
  },
];

type TFn = (key: string, params?: Record<string, string | number>) => string;

/** Icon colour per menu, so each area is recognisable at a glance in both themes. */
const NAV_TONE: Record<string, string> = {
  'nav.dashboard': 'ao-tone-blue',
  'nav.guideCenter': 'ao-tone-sky',
  'nav.pppoe': 'ao-tone-blue',
  'nav.hotspot': 'ao-tone-sky',
  'nav.agent': 'ao-tone-violet',
  'nav.isolation': 'ao-tone-amber',
  'nav.referral': 'ao-tone-red',
  'nav.invoices': 'ao-tone-violet',
  'nav.payment': 'ao-tone-emerald',
  'nav.transaksi': 'ao-tone-emerald',
  'nav.biayaOperasional': 'ao-tone-red',
  'nav.kewajibanRegulasi': 'ao-tone-amber',
  'nav.agentDeposits': 'ao-tone-violet',
  'nav.topupRequests': 'ao-tone-sky',
  'nav.rekapVoucher': 'ao-tone-blue',
  'nav.collectorSettlements': 'ao-tone-emerald',
  'nav.paymentProofs': 'ao-tone-amber',
  'nav.laporanData': 'ao-tone-violet',
  'nav.sessions': 'ao-tone-sky',
  'nav.router': 'ao-tone-blue',
  'nav.oltAndOnu': 'ao-tone-violet',
  'nav.genieacs': 'ao-tone-emerald',
  'nav.freeradius': 'ao-tone-red',
  'nav.topology': 'ao-tone-sky',
  'nav.fiberManagement': 'ao-tone-amber',
  'nav.tickets': 'ao-tone-amber',
  'nav.activityLogs': 'ao-tone-sky',
  'nav.management': 'ao-tone-violet',
  'nav.manageTechnicians': 'ao-tone-amber',
  'nav.manageCollectors': 'ao-tone-emerald',
  'nav.kepegawaian': 'ao-tone-sky',
  'nav.inventory': 'ao-tone-amber',
  'nav.ppob': 'ao-tone-emerald',
  'nav.settingsMenu': 'ao-tone-slate',
  'nav.notifications': 'ao-tone-red',
  'nav.pushNotifications': 'ao-tone-violet',
  'nav.whatsapp': 'ao-tone-emerald',
  'nav.email': 'ao-tone-amber',
  'nav.telegram': 'ao-tone-sky',
  'nav.telegramBot': 'ao-tone-sky',
  'nav.isolationTemplates': 'ao-tone-blue',
};

function filterByPermission(items: MenuItem[], userPermissions: string[]): MenuItem[] {
  return items
    .filter(item => !item.requiredPermission || userPermissions.includes(item.requiredPermission))
    .map(item => ({
      ...item,
      children: item.children?.filter(child => !child.requiredPermission || userPermissions.includes(child.requiredPermission)),
    }))
    .filter(item => !item.children || item.children.length > 0);
}

function CategoryItem({ titleKey, items, pendingCount, manualPaymentsCount, unreadNotifications, userPermissions, collapsed, query, t, onNavigate, onExpand }: {
  titleKey: string;
  items: MenuItem[];
  pendingCount: number;
  manualPaymentsCount: number;
  unreadNotifications: number;
  userPermissions: string[];
  collapsed?: boolean;
  query?: string;
  t: TFn;
  onNavigate?: () => void;
  onExpand?: () => void;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const q = (query || '').trim().toLowerCase();

  let visibleItems = filterByPermission(items, userPermissions);
  if (q) {
    visibleItems = visibleItems
      .map(item => {
        if (t(item.titleKey).toLowerCase().includes(q)) return item;
        if (!item.children) return null;
        const children = item.children.filter(c => t(c.titleKey).toLowerCase().includes(q));
        return children.length ? { ...item, children } : null;
      })
      .filter((x): x is MenuItem => x !== null);
  }

  if (visibleItems.length === 0) return null;
  const open = isOpen || !!q;

  return (
    <div className="pt-3 first:pt-1">
      {collapsed ? (
        <div className="mx-auto my-1 h-px w-8 bg-sidebar-border" aria-hidden />
      ) : (
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="ao-focus group flex w-full items-center justify-between rounded-lg px-3 py-1.5"
          aria-expanded={open}
        >
          <span className="text-xs font-semibold text-muted-foreground/80 transition-colors group-hover:text-foreground">
            {t(titleKey)}
          </span>
          <ChevronDown className={cn('h-3.5 w-3.5 text-muted-foreground/70 transition-transform duration-200', open ? '' : '-rotate-90')} />
        </button>
      )}
      <div className={cn('space-y-0.5', !collapsed && !open && 'hidden')}>
        {visibleItems.map(item => (
          <NavItem
            key={item.titleKey}
            item={item}
            pendingCount={pendingCount}
            manualPaymentsCount={manualPaymentsCount}
            unreadNotifications={unreadNotifications}
            collapsed={collapsed}
            forceOpen={!!q}
            t={t}
            onNavigate={onNavigate}
            onExpand={onExpand}
          />
        ))}
      </div>
    </div>
  );
}

function NavBadge({ count, tone = 'red' }: { count: number; tone?: 'red' | 'amber' }) {
  if (count <= 0) return null;
  return (
    <span className={cn(
      'ml-auto min-w-[20px] shrink-0 rounded-full px-1.5 py-0.5 text-center text-xs font-semibold leading-none tabular-nums',
      tone === 'red' ? 'bg-red-500 text-white' : 'bg-amber-400 text-amber-950',
    )}>
      {count > 99 ? '99+' : count}
    </span>
  );
}

function NavItem({ item, pendingCount, manualPaymentsCount, unreadNotifications, collapsed, forceOpen, t, onNavigate, onExpand }: { item: MenuItem; pendingCount: number; manualPaymentsCount: number; unreadNotifications: number; collapsed?: boolean; forceOpen?: boolean; t: TFn; onNavigate?: () => void; onExpand?: () => void }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const fullPath = searchParams.toString() ? `${pathname}?${searchParams.toString()}` : pathname;
  const isActive = item.href === pathname || item.href === fullPath || item.children?.some(c => c.href === pathname || c.href === fullPath);
  const [isOpen, setIsOpen] = useState(isActive);
  const open = isOpen || !!forceOpen;
  const label = t(item.titleKey);

  const childBadge = (badge?: string) =>
    badge === 'pending' ? pendingCount : badge === 'manualPayments' ? manualPaymentsCount : 0;
  const groupBadge = item.children?.reduce((sum, c) => sum + childBadge(c.badge), 0) ?? 0;

  const rowCls = (active: boolean) => cn(
    'ao-focus group relative flex w-full items-center gap-3 rounded-xl text-sm font-medium transition-colors duration-150',
    collapsed ? 'h-11 justify-center px-0' : 'h-11 px-2',
    active
      ? 'ao-nav-active'
      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
  );
  const tone = NAV_TONE[item.titleKey] ?? 'ao-tone-blue';
  const iconCls = (active: boolean) => cn(
    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors [&_svg]:h-[17px] [&_svg]:w-[17px]',
    active ? 'bg-white/20 text-white' : cn('ao-tone-icon', tone),
  );

  if (item.children) {
    return (
      <div>
        <button
          onClick={() => {
            if (collapsed) { onExpand?.(); setIsOpen(true); return; }
            setIsOpen(!isOpen);
          }}
          aria-expanded={collapsed ? undefined : open}
          title={collapsed ? label : undefined}
          aria-label={collapsed ? label : undefined}
          className={cn(rowCls(false), isActive && !collapsed && 'text-primary dark:text-[#a5b4fc] bg-primary/[0.07]', isActive && collapsed && 'bg-primary/10 text-primary')}
        >
          <span className={iconCls(false)}>{item.icon}</span>
          {!collapsed && (
            <>
              <span className="flex-1 truncate text-left">{label}</span>
              {!open && <NavBadge count={groupBadge} />}
              <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
            </>
          )}
          {collapsed && groupBadge > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" aria-hidden />}
        </button>
        {!collapsed && open && (
          <div className="ml-[22px] mt-0.5 space-y-0.5 border-l border-sidebar-border pl-3">
            {item.children.map((child) => {
              const active = pathname === child.href || fullPath === child.href;
              const count = childBadge(child.badge);
              return (
                <Link
                  key={child.href}
                  href={child.href}
                  onClick={onNavigate}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'ao-focus flex min-h-9 items-center gap-2 rounded-lg px-3 py-1.5 text-table transition-colors duration-150',
                    active
                      ? 'bg-primary/10 font-semibold text-primary dark:bg-primary/15 dark:text-[#a5b4fc]'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                  )}
                >
                  <span className="truncate">{t(child.titleKey)}</span>
                  <NavBadge count={count} tone={child.badge === 'manualPayments' ? 'amber' : 'red'} />
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const badgeCount = item.badge === 'notifications' ? unreadNotifications : 0;
  const active = pathname === item.href;

  return (
    <Link
      href={item.href!}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? label : undefined}
      className={rowCls(active)}
    >
      <span className={iconCls(active)}>{item.icon}</span>
      {!collapsed && (
        <>
          <span className="truncate">{label}</span>
          {badgeCount > 0 && (active
            ? <span className="ml-auto rounded-full bg-white/25 px-1.5 py-0.5 text-xs font-semibold leading-none text-white tabular-nums">{badgeCount > 99 ? '99+' : badgeCount}</span>
            : <NavBadge count={badgeCount} />)}
        </>
      )}
      {collapsed && badgeCount > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" aria-hidden />}
    </Link>
  );
}

/** Breadcrumb trail for the current admin page, from the same menu tree. */
function useAdminBreadcrumb(t: TFn): string[] {
  const pathname = usePathname();
  if (pathname === '/admin') return [t('nav.dashboard')];
  let best: { trail: string[]; len: number } | null = null;
  const consider = (href: string | undefined, trail: string[]) => {
    if (!href) return;
    const base = href.split('?')[0];
    if ((pathname === base || pathname.startsWith(base + '/')) && (!best || base.length > best.len)) best = { trail, len: base.length };
  };
  consider(guideMenuItem.href, [t(guideMenuItem.titleKey)]);
  for (const g of menuGroups) {
    for (const item of g.items) {
      consider(item.href, [t(g.titleKey), t(item.titleKey)]);
      for (const c of item.children ?? []) consider(c.href, [t(g.titleKey), t(item.titleKey), t(c.titleKey)]);
    }
  }
  return (best as { trail: string[] } | null)?.trail ?? [];
}

function AdminLayoutContent({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sidebarOpen, setSidebarOpen] = useState(false); // Default FALSE untuk mobile
  const [mounted, setMounted] = useState(false);
  const [pendingRegistrations, setPendingRegistrations] = useState(0);
  const [pendingManualPayments, setPendingManualPayments] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const { addToast, confirm } = useToast();
  // Persist lastChecked to sessionStorage so navigating between admin pages
  // doesn't re-show already-toasted notifications
  const adminNotifLastCheckedRef = useRef<string>(
    (typeof window !== 'undefined' && sessionStorage.getItem('adminNotifLastChecked'))
      ? sessionStorage.getItem('adminNotifLastChecked')!
      : new Date().toISOString()
  );
  // Track which notification IDs have already been shown as toasts (per browser session)
  // This prevents the same notification from ever re-appearing as a toast
  const toastedNotifIdsRef = useRef<Set<string>>(
    new Set(
      typeof window !== 'undefined' && sessionStorage.getItem('adminToastedNotifIds')
        ? JSON.parse(sessionStorage.getItem('adminToastedNotifIds')!)
        : []
    )
  );
  // Stable ref so pollNotifications useEffect doesn't need addToast as dependency
  const addToastRef = useRef(addToast);
  useEffect(() => { addToastRef.current = addToast; }, [addToast]);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  // Live clock
  useEffect(() => {
    setNow(new Date());
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Bridge global showSuccess/showError/showConfirm helpers to CyberToast
  useEffect(() => {
    registerGlobalToast(addToast);
    registerGlobalConfirm(confirm);
  }, [addToast, confirm]);

  const [userPermissions, setUserPermissions] = useState<string[]>([]);
  const [showIdleWarning, setShowIdleWarning] = useState(false);
  const [idleCountdown, setIdleCountdown] = useState(60);
  const { company, setCompany } = useAppStore();
  const { t } = useTranslation();
  const breadcrumb = useAdminBreadcrumb(t);
  const headerSearchRef = useRef<HTMLInputElement>(null);
  const mobileSearchRef = useRef<HTMLInputElement>(null);
  const [mobileSearch, setMobileSearch] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menuQuery, setMenuQuery] = useState('');
  const menuSearchRef = useRef<HTMLInputElement>(null);

  // Desktop collapse is remembered per browser.
  useEffect(() => {
    try { setCollapsed(localStorage.getItem('adminSidebarCollapsed') === '1'); } catch { /* ignore */ }
  }, []);
  const toggleCollapsed = useCallback(() => {
    setCollapsed(prev => {
      const next = !prev;
      try { localStorage.setItem('adminSidebarCollapsed', next ? '1' : '0'); } catch { /* ignore */ }
      return next;
    });
  }, []);

  // Ctrl/Cmd+K focuses the menu search (opens the drawer on mobile).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth >= 768 && headerSearchRef.current) {
          headerSearchRef.current.focus();
          return;
        }
        setCollapsed(false);
        setSidebarOpen(true);
        setTimeout(() => menuSearchRef.current?.focus(), 50);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isLoginPage = pathname === '/admin/login';

  useEffect(() => {
    const handleResize = () => {
      // Open sidebar by default on desktop (lg breakpoint = 1024px)
      if (window.innerWidth >= 1024) {
        setSidebarOpen(true);
      } else {
        setSidebarOpen(false);
      }
    };

    handleResize();

    // Listen for resize events
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Idle timeout - 30 minutes with 1 minute warning
  const handleIdleWarning = useCallback(() => {
    setShowIdleWarning(true);
    setIdleCountdown(60);
  }, []);

  const handleIdleTimeout = useCallback(() => {
    setShowIdleWarning(false);
  }, []);

  const { extendSession } = useIdleTimeout({
    timeout: 30 * 60 * 1000, // 30 minutes
    warningTime: 60 * 1000, // 1 minute warning
    enabled: !isLoginPage && status === 'authenticated',
    onWarning: handleIdleWarning,
    onTimeout: handleIdleTimeout,
  });

  // Countdown timer for idle warning
  useEffect(() => {
    if (!showIdleWarning) return;

    const interval = setInterval(() => {
      setIdleCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [showIdleWarning]);

  const handleStayLoggedIn = useCallback(() => {
    setShowIdleWarning(false);
    setIdleCountdown(60);
    extendSession();
  }, [extendSession]);

  // Handle logout - use redirect: false to avoid NEXTAUTH_URL issues
  const handleLogout = useCallback(async () => {
    // Log logout activity before signing out
    if (session?.user) {
      try {
        await apiAdmin('/api/auth/logout-log', {
          method: 'POST',
          body: JSON.stringify({
            userId: session.user.id,
            username: session.user.username,
            role: session.user.role,
          }),
        });
      } catch (error) {
        console.error('Failed to log logout:', error);
      }
    }

    await signOut({ redirect: false });
    queryClient.clear();
    // Manual redirect to current origin
    window.location.href = `${window.location.origin}/admin/login`;
  }, [session, queryClient]);

  useEffect(() => {
    setMounted(true);
    // Register global 401 handler - redirect to login on any API 401
    onUnauthorized(() => {
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/admin/login')) {
        router.push('/admin/login');
      }
    });
  }, [router]);

  // Delayed unauthenticated redirect - avoids spurious full-page reload during
  // the brief window after signIn() where the outer SessionProvider hasn't yet
  // received the session broadcast and status is momentarily 'unauthenticated'.
  const unauthRedirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (status === 'unauthenticated' && !isLoginPage) {
      unauthRedirectTimerRef.current = setTimeout(() => {
        router.push('/admin/login');
      }, 600);
    } else {
      if (unauthRedirectTimerRef.current) {
        clearTimeout(unauthRedirectTimerRef.current);
        unauthRedirectTimerRef.current = null;
      }
    }
    return () => {
      if (unauthRedirectTimerRef.current) {
        clearTimeout(unauthRedirectTimerRef.current);
        unauthRedirectTimerRef.current = null;
      }
    };
  }, [status, isLoginPage, router]);

  useEffect(() => {
    if (status !== 'authenticated' || !session?.user) return;

    const userId = session.user.id;
    if (userId) {
      apiAdmin<{ success: boolean; permissions: string[] }>(`/api/admin/users/${userId}/permissions`)
        .then((data) => {
          if (data.success) {
            setUserPermissions(data.permissions);
          }
        })
        .catch(console.error);
    }
  }, [session, status]);

  // Load company data (use public endpoint - works before login)
  // Throttled: only fetch once per 5 minutes (matches server Cache-Control)
  useEffect(() => {
    const lastFetch = (window as any).__companyInfoLastFetch || 0;
    if (Date.now() - lastFetch < 5 * 60 * 1000) return;
    (window as any).__companyInfoLastFetch = Date.now();
    apiAdmin<{ data?: { name?: string; email?: string; phone?: string; address?: string; baseUrl?: string; logo?: string }; name?: string; email?: string; phone?: string; address?: string; baseUrl?: string; logo?: string }>('/api/company/info')
      .then((data) => {
        const c = data.data || data;
        if (c.name) {
          setCompany({
            name: c.name,
            email: c.email,
            phone: c.phone,
            address: c.address,
            baseUrl: c.baseUrl || window.location.origin,
            adminPhone: c.phone,
            logo: c.logo || '',
          });
        }
      })
      .catch(console.error);
  }, [setCompany]);

  // Badge counts load only for accounts allowed to read them; otherwise
  // every page polled an endpoint that answered 403.
  const canSeeRegistrations = userPermissions.includes('registrations.view');
  const canCheckTransfers = userPermissions.includes('invoices.edit');

  useEffect(() => {
    if (status !== 'authenticated' || !canSeeRegistrations) return;

    const loadPending = () => {
      apiAdmin<{ stats?: { pending?: number } }>('/api/admin/registrations?status=PENDING')
        .then((data) => {
          if (data.stats) setPendingRegistrations(data.stats.pending || 0);
        })
        .catch(console.error);
    };

    loadPending();
    const interval = setInterval(loadPending, 30000);
    return () => clearInterval(interval);
  }, [status, canSeeRegistrations]);

  useEffect(() => {
    if (status !== 'authenticated' || !canCheckTransfers) return;

    const loadPendingPayments = () => {
      apiAdmin<{ success: boolean; data?: unknown[] }>('/api/manual-payments?status=PENDING')
        .then((data) => {
          if (data.success) setPendingManualPayments(data.data?.length || 0);
        })
        .catch(console.error);
    };

    loadPendingPayments();
    const interval = setInterval(loadPendingPayments, 30000);
    return () => clearInterval(interval);
  }, [status, canCheckTransfers]);

  useEffect(() => {
    if (status !== 'authenticated') return;

    const pollNotifications = async () => {
      try {
        // Get unread count (badge)
        const countData = await apiAdmin<{ success: boolean; unreadCount?: number }>('/api/notifications?limit=1');
        if (countData.success) setUnreadNotifications(countData.unreadCount || 0);

        // Get new notifications since last check (for toasts)
        const since = encodeURIComponent(adminNotifLastCheckedRef.current);
        const newData = await apiAdmin<{ success: boolean; notifications?: Array<{ id: string; title: string; message: string; type?: string }> }>(`/api/notifications?since=${since}&limit=20`);
        if (newData.success && Array.isArray(newData.notifications) && newData.notifications.length > 0) {
          adminNotifLastCheckedRef.current = new Date().toISOString();
          sessionStorage.setItem('adminNotifLastChecked', adminNotifLastCheckedRef.current);
          for (const notif of newData.notifications) {
            // Skip if this notification was already toasted in this session
            if (toastedNotifIdsRef.current.has(notif.id)) continue;
            toastedNotifIdsRef.current.add(notif.id);
            // Persist toasted IDs (keep last 200 to avoid unbounded growth)
            const idsArray = Array.from(toastedNotifIdsRef.current).slice(-200);
            sessionStorage.setItem('adminToastedNotifIds', JSON.stringify(idsArray));

            const toastType =
              notif.type === 'new_ticket' ? 'info' :
              notif.type === 'manual_payment_submitted' ? 'info' :
              notif.type === 'agent_deposit_request' ? 'info' :
              notif.type === 'agent_deposit_approved' ? 'success' :
              notif.type === 'agent_deposit_rejected' ? 'warning' :
              notif.type === 'payment_received' ? 'success' :
              notif.type === 'new_registration' ? 'info' :
              notif.type === 'user_expired' ? 'warning' :
              notif.type === 'system_alert' ? 'error' : 'info';
            addToastRef.current({ type: toastType, title: notif.title, description: notif.message, duration: 8000 });
          }
        }
      } catch {
        // silently ignore
      }
    };

    pollNotifications();
    const interval = setInterval(pollNotifications, 30000);
    return () => clearInterval(interval);
  // addToast intentionally excluded - we use addToastRef to prevent re-runs
  }, [status]);



  // Show login page without layout
  if (isLoginPage) {
    return <>{children}</>;
  }

  // Show loading while checking session
  if (status === 'loading' || !mounted) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center relative overflow-hidden">
        {/* Background effects */}
        <AdminLoadingGlow />

        <div className="flex flex-col items-center gap-4 relative z-10">
          <div className="relative">
            <div className="w-12 h-12 border-3 border-brand-500/30 border-t-brand-400 rounded-full animate-spin" />
            <div className="absolute inset-0 w-12 h-12 border-3 border-blue-500/20 border-b-blue-400 rounded-full animate-spin animate-reverse" style={{ animationDuration: '1.5s' }} />
          </div>
          <p className="text-sm text-muted-foreground font-medium">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  // Redirect to login if not authenticated (actual redirect handled by useEffect above)
  if (status === 'unauthenticated' && !isLoginPage) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center relative overflow-hidden">
        {/* Background effects */}
        <AdminLoadingGlow />

        <div className="flex flex-col items-center gap-4 relative z-10">
          <div className="relative">
            <div className="w-12 h-12 border-3 border-brand-500/30 border-t-brand-400 rounded-full animate-spin" />
            <div className="absolute inset-0 w-12 h-12 border-3 border-blue-500/20 border-b-blue-400 rounded-full animate-spin animate-reverse" style={{ animationDuration: '1.5s' }} />
          </div>
          <p className="text-sm text-muted-foreground font-medium">{t('common.redirectingToLogin')}</p>
        </div>
      </div>
    );
  }

  const can = (p?: string) => !p || userPermissions.includes(p);
  const menuEntries: MenuEntry[] = [
    { label: t(dashboardMenuItem.titleKey), trail: 'Admin', href: '/admin' },
    { label: t(guideMenuItem.titleKey), trail: 'Admin', href: guideMenuItem.href! },
    ...menuGroups.flatMap(g => g.items.filter(it => can(it.requiredPermission)).flatMap(it =>
      it.children
        ? it.children.filter(c => can(c.requiredPermission)).map(c => ({ label: t(c.titleKey), trail: `${t(g.titleKey)} › ${t(it.titleKey)}`, href: c.href }))
        : it.href ? [{ label: t(it.titleKey), trail: t(g.titleKey), href: it.href }] : [],
    )),
  ];
  const isCollapsed = collapsed; // desktop only; the mobile drawer is always full width
  const closeDrawer = () => setSidebarOpen(false);
  const userName = session?.user?.name || 'Admin';
  const userInitial = userName.charAt(0).toUpperCase() || 'A';

  return (
    <AdminPermissionsContext.Provider value={userPermissions}>
    <div className="min-h-dvh relative overflow-x-hidden">
      {/* Mobile overlay - tap or swipe to close */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-200"
          onClick={closeDrawer}
          onTouchStart={(e) => {
            const touch = e.touches[0];
            (e.currentTarget as unknown as HTMLDivElement & { touchStartX: number }).touchStartX = touch.clientX;
          }}
          onTouchEnd={(e) => {
            const touchStartX = (e.currentTarget as unknown as HTMLDivElement & { touchStartX: number }).touchStartX;
            const touchEndX = e.changedTouches[0].clientX;
            if (touchStartX - touchEndX > 50) closeDrawer();
          }}
        />
      )}

      {/* Sidebar */}
      <aside
        data-sidebar="sidebar"
        aria-label="Navigasi admin"
        className={cn(
          'salfanet-portal-sidebar',
          'fixed top-0 left-0 z-50 h-dvh w-[264px] bg-sidebar border-r border-sidebar-border',
          'transition-[transform,width] duration-200 ease-out safe-area-inset-left',
          isCollapsed && 'lg:w-[76px]',
          sidebarOpen ? 'translate-x-0 shadow-lg lg:shadow-none' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Brand + tenant */}
          <div className={cn('flex-shrink-0 flex items-center gap-3 px-4 pt-4 pb-3', isCollapsed && 'lg:justify-center lg:px-2')}>
            {company.logo ? (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-sidebar-border bg-white p-1">
                <Image unoptimized src={company.logo} alt={company.name || 'Logo perusahaan'} width={44} height={44} className="max-h-full max-w-full h-auto w-auto object-contain" />
              </div>
            ) : (
              <div className="ao-gradient-primary flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-bold text-white shadow-sm">
                {company.name?.charAt(0) || 'S'}
              </div>
            )}
            <div className={cn('min-w-0 flex-1', isCollapsed && 'lg:hidden')}>
              <p className="truncate text-base font-bold leading-tight text-foreground">{company.name || 'Salfanet Radius'}</p>
              <p className="truncate text-xs text-muted-foreground">{t('common.billingSystem')}</p>
            </div>
            <button
              onClick={closeDrawer}
              className="ao-focus lg:hidden flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
              aria-label="Tutup menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Menu search */}
          <div className={cn('flex-shrink-0 px-3 pb-2', isCollapsed && 'lg:hidden')}>
            <label className="relative block">
              <span className="sr-only">Cari menu</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                ref={menuSearchRef}
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setMenuQuery(''); }}
                placeholder="Cari menu…"
                className="h-10 w-full rounded-xl border border-sidebar-border bg-background/60 pl-9 pr-16 text-sm text-foreground placeholder:text-muted-foreground/80 outline-none transition-[border-color,box-shadow] focus:border-primary focus:ring-4 focus:ring-primary/15"
              />
              <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded-md border border-sidebar-border px-1.5 py-0.5 text-xs font-medium text-muted-foreground sm:block">Ctrl K</kbd>
            </label>
          </div>

          {/* Navigation */}
          <nav aria-label="Menu utama" className={cn('flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 pb-3 custom-scrollbar touch-pan-y', isCollapsed && 'lg:px-2')}>
            {!menuQuery && (
              <div className="space-y-0.5">
                <NavItem item={dashboardMenuItem} pendingCount={pendingRegistrations} manualPaymentsCount={pendingManualPayments} unreadNotifications={unreadNotifications} collapsed={isCollapsed} t={t} onNavigate={closeDrawer} onExpand={() => setCollapsed(false)} />
                <NavItem item={guideMenuItem} pendingCount={pendingRegistrations} manualPaymentsCount={pendingManualPayments} unreadNotifications={unreadNotifications} collapsed={isCollapsed} t={t} onNavigate={closeDrawer} onExpand={() => setCollapsed(false)} />
              </div>
            )}
            {menuGroups.map(group => (
              <CategoryItem
                key={group.titleKey}
                titleKey={group.titleKey}
                items={group.items}
                pendingCount={pendingRegistrations}
                manualPaymentsCount={pendingManualPayments}
                unreadNotifications={unreadNotifications}
                userPermissions={userPermissions}
                collapsed={isCollapsed}
                query={menuQuery}
                t={t}
                onNavigate={() => { closeDrawer(); setMenuQuery(''); }}
                onExpand={() => setCollapsed(false)}
              />
            ))}
          </nav>

          {/* Footer: version + support links */}
          <div className={cn('flex-shrink-0 border-t border-sidebar-border px-3 py-2', isCollapsed && 'lg:hidden')}>
            <AppVersionBadge systemAccess={userPermissions.includes('settings.view')} />
            {userPermissions.includes('settings.view') && <SupportLinks />}
          </div>
          {/* Collapse control (desktop) */}
          <div className="hidden flex-shrink-0 border-t border-sidebar-border p-2 lg:block">
            <button
              onClick={toggleCollapsed}
              className={cn('ao-focus flex h-10 w-full items-center gap-3 rounded-xl px-3 text-table font-medium text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-foreground', isCollapsed && 'justify-center px-0')}
              aria-label={isCollapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
              title={isCollapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'}
            >
              {isCollapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <><PanelLeftClose className="h-[18px] w-[18px]" /> Ciutkan</>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className={cn('min-h-dvh flex flex-col relative z-10 transition-[padding] duration-200', isCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[264px]')}>
        <header className="salfanet-portal-header sticky top-0 z-30 border-b border-border safe-area-inset-top">
          <div className="flex h-16 items-center gap-2 px-3 sm:gap-3 sm:px-6">
            <button
              onClick={() => setSidebarOpen(true)}
              className="ao-focus lg:hidden flex h-10 w-10 items-center justify-center rounded-xl text-foreground hover:bg-muted"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumb (desktop) / company name (mobile) */}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-foreground sm:hidden">{company.name}</p>
              <nav aria-label="Breadcrumb" className="hidden min-w-0 sm:block">
                <ol className="flex min-w-0 items-center gap-1.5 text-sm">
                  <li className="hidden shrink-0 xl:block"><Link href="/admin" className="ao-focus rounded text-muted-foreground hover:text-foreground">Admin</Link></li>
                  {breadcrumb.map((crumb, i) => (
                    <li key={`${crumb}-${i}`} className={cn('min-w-0 items-center gap-1.5', i === breadcrumb.length - 1 ? 'flex' : 'hidden xl:flex')}>
                      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground/60 max-xl:hidden" aria-hidden />
                      <span className={cn('truncate', i === breadcrumb.length - 1 ? 'font-semibold text-foreground' : 'text-muted-foreground')} aria-current={i === breadcrumb.length - 1 ? 'page' : undefined}>{crumb}</span>
                    </li>
                  ))}
                </ol>
              </nav>
            </div>

            {/* Global search: pages + customers, invoices, tickets */}
            <GlobalSearch ref={headerSearchRef} menu={menuEntries} className="hidden md:block w-64 lg:w-80 xl:w-96" />

            {now && (
              <div className="hidden 2xl:flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-2 text-muted-foreground">
                <Clock className="h-3.5 w-3.5 flex-shrink-0" />
                <span className="text-xs tabular-nums">
                  {formatInTimeZone(now, getCurrentTimezone(), 'EEE, d MMM yyyy  HH:mm:ss', { locale: localeId })}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1">
              <button
                onClick={() => { setMobileSearch(true); setTimeout(() => mobileSearchRef.current?.focus(), 50); }}
                className="ao-focus md:hidden flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label="Cari"
              >
                <Search className="h-[18px] w-[18px]" />
              </button>
              <PageGuideButton />
              <ThemeSwitcher />
              <NotificationDropdown />
            </div>

            {/* User menu */}
            <div className="relative">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                aria-haspopup="menu"
                aria-expanded={showUserMenu}
                className="ao-focus flex h-11 items-center gap-2.5 rounded-xl border border-transparent pl-1 pr-1 sm:pr-2.5 transition-colors hover:border-border hover:bg-card"
              >
                <span className="ao-gradient-primary flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white">{userInitial}</span>
                <span className="hidden min-w-0 text-left lg:block">
                  <span className="block max-w-[140px] truncate text-sm font-semibold leading-tight text-foreground">{userName}</span>
                  <span className="block max-w-[140px] truncate text-xs capitalize leading-tight text-muted-foreground">{session?.user?.role || 'admin'}</span>
                </span>
                <ChevronDown className={cn('hidden h-4 w-4 text-muted-foreground transition-transform lg:block', showUserMenu && 'rotate-180')} />
              </button>
              {showUserMenu && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowUserMenu(false)} aria-hidden />
                  <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95 duration-150">
                    <div className="border-b border-border p-4">
                      <p className="text-xs text-muted-foreground">{t('auth.signedInAs')}</p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-foreground">{session?.user?.username}</p>
                    </div>
                    <div className="border-b border-border p-2">
                      <SidebarPushToggle role="admin" />
                    </div>
                    <div className="p-2">
                      <button
                        onClick={handleLogout}
                        className="ao-focus flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-500/10 dark:text-red-400"
                      >
                        <LogOut className="h-4 w-4" />
                        {t('auth.signOut')}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Mobile search panel */}
        {mobileSearch && (
          <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Cari">
            <button className="absolute inset-0 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm" aria-label="Tutup pencarian" onClick={() => setMobileSearch(false)} />
            <div className="relative border-b border-border bg-background p-3 pt-[calc(0.75rem+env(safe-area-inset-top))]">
              <div className="flex items-center gap-2">
                <GlobalSearch ref={mobileSearchRef} menu={menuEntries} className="flex-1" onNavigate={() => setMobileSearch(false)} />
                <button onClick={() => setMobileSearch(false)} className="ao-focus flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted" aria-label="Tutup">
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Content */}
        <main className="flex-1 p-3 sm:p-5 lg:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:pb-[calc(2rem+env(safe-area-inset-bottom))]">{children}</main>
        {/* Pop-up update dari GitHub, khusus Super Admin; tidak di halaman Sistem yang punya kontrolnya sendiri */}
        <UpdateAvailableDialog enabled={status === 'authenticated' && session?.user?.role === 'SUPER_ADMIN' && !pathname?.startsWith('/admin/system')} />
      </div>

      {/* Idle Timeout Warning Modal — uses the shared Dialog instead of a
          bespoke implementation, but stays a forced choice: no ESC/outside
          click/close-button dismissal, since the user must pick Logout or
          Stay Active. */}
      <Dialog open={showIdleWarning} onOpenChange={() => {}}>
        <DialogContent
          showCloseButton={false}
          onEscapeKeyDown={(e) => e.preventDefault()}
          onPointerDownOutside={(e) => e.preventDefault()}
          onInteractOutside={(e) => e.preventDefault()}
          className="max-w-sm"
        >
          <div>
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 ao-tone-amber ao-tone-icon rounded-xl flex items-center justify-center">
                <Timer className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-foreground">
                  {t('common.sessionTimeout')}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t('common.securityProtocolActive')}
                </p>
              </div>
            </div>

            <div className="mb-8 text-center">
              <p className="text-sm text-muted-foreground mb-4">
                {t('common.autoLogoutInactivity')}
              </p>
              <div className="inline-flex items-center justify-center gap-3 px-6 py-4 ao-tone-amber ao-tone-icon rounded-2xl">
                <AlertTriangle className="w-5 h-5" />
                <span className="text-3xl sm:text-4xl font-bold tabular-nums">
                  {idleCountdown}
                </span>
                <span className="text-xs font-semibold">{t('common.seconds')}</span>
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={handleLogout}
                className="ao-focus flex-1 min-h-11 px-4 py-2.5 text-sm font-semibold text-foreground bg-card border border-border hover:border-destructive/40 hover:text-destructive rounded-xl transition-colors"
              >
                {t('auth.logout')}
              </button>
              <button
                onClick={handleStayLoggedIn}
                className="ao-focus flex-1 min-h-11 px-4 py-2.5 text-sm font-semibold text-white ao-gradient-primary hover:brightness-110 rounded-xl transition"
              >
                {t('common.stayActive')}
              </button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </AdminPermissionsContext.Provider>
  );
}

// ── Version badge in sidebar footer ───────────────────────
// Accounts without settings.view get the version from the public health
// endpoint, as plain text: the System page and its update check are not theirs.
function SupportLinks() {
  const cls = 'ao-focus flex min-h-10 flex-1 items-center gap-2 rounded-xl border border-sidebar-border bg-card px-2.5 py-2 text-xs font-semibold text-foreground transition-colors hover:border-primary/40';
  return (
    <div className="mt-2 flex gap-2">
      <a href="https://saweria.co/salfanetradius" target="_blank" rel="noopener noreferrer" className={cls}>
        <span className="ao-tone-red ao-tone-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"><Heart className="h-4 w-4" aria-hidden /></span>
        <span className="leading-tight">Dukung</span>
      </a>
      <a href="https://t.me/+WLSqwbXk59UxM2I1" target="_blank" rel="noopener noreferrer" className={cls}>
        <span className="ao-tone-sky ao-tone-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"><Send className="h-4 w-4" aria-hidden /></span>
        <span className="leading-tight">Telegram</span>
      </a>
    </div>
  );
}

// ── Version badge in sidebar footer ───────────────────────
// Accounts without settings.view get the version from the public health
// endpoint, as plain text: the System page and its update check are not theirs.
function AppVersionBadge({ systemAccess }: { systemAccess: boolean }) {
  const [info, setInfo] = useState<{ version: string; commit?: string; hasUpdate?: boolean } | null>(null);

  useEffect(() => {
    if (systemAccess) {
      apiAdmin<{ version: string; commit: string; hasUpdate: boolean } | null>('/api/admin/system/info')
        .then(d => { if (d) setInfo(d); })
        .catch(() => {});
    } else {
      fetch('/api/health')
        .then(r => (r.ok ? r.json() : null))
        .then((d: { version?: string } | null) => { if (d?.version) setInfo({ version: d.version }); })
        .catch(() => {});
    }
  }, [systemAccess]);

  if (!info) return null;

  if (!systemAccess) {
    return (
      <div className="flex items-center gap-1.5 w-full px-2.5 py-1.5">
        <GitBranch className="w-3.5 h-3.5 text-muted-foreground" />
        <span className="text-xs font-mono text-muted-foreground">v{info.version}</span>
      </div>
    );
  }

  return (
    <>
    <Link
      href="/admin/system"
      className="ao-focus group flex w-full items-center justify-between gap-2 rounded-xl border border-sidebar-border bg-card px-2.5 py-2 transition-colors hover:border-primary/40"
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="ao-tone-violet ao-tone-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"><GitBranch className="h-4 w-4" /></span>
        <span className="truncate text-xs font-mono text-muted-foreground group-hover:text-foreground">
          v{info.version} · {info.commit}
        </span>
      </div>
      {info.hasUpdate && (
        <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
          UPDATE
        </span>
      )}
    </Link>
    </>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CyberToastProvider>
    <SessionProvider refetchInterval={5 * 60} refetchOnWindowFocus={true}>
      <Suspense fallback={
        <div className="min-h-dvh flex items-center justify-center bg-background relative overflow-hidden">
          {/* Background effects */}
          <AdminLoadingGlow />

          <div className="relative">
            <div className="w-12 h-12 border-3 border-brand-500/30 border-t-brand-400 rounded-full animate-spin" />
          </div>
        </div>
      }>
        <AdminLayoutContent>{children}</AdminLayoutContent>
      </Suspense>
    </SessionProvider>
    </CyberToastProvider>
  );
}
