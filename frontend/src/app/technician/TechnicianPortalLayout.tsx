'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { LayoutDashboard, Ticket, Wifi, WifiOff, UserPlus, LogOut, Menu, X, Wrench, Phone, Sun, Moon, Loader2, ChevronRight, User, Bell, Cpu, Clock, Unplug, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { onUnauthorized, apiAdmin } from '@/lib/api/client';
import { useTranslation } from '@/hooks/useTranslation';
import { useTheme } from '@/hooks/useTheme';
import { useAppStore } from '@/lib/store';
import { CyberToastProvider, useToast } from '@/components/cyberpunk/CyberToast';
import SidebarPushToggle from '@/components/push/SidebarPushToggle';
import { registerGlobalToast, registerGlobalConfirm } from '@/lib/sweetalert';
import { formatInTimeZone } from 'date-fns-tz';
import { getCurrentTimezone } from '@/lib/timezone';
import { id as localeId } from 'date-fns/locale';
import { useQueryClient } from '@tanstack/react-query';
import Image from 'next/image';

interface TechnicianData {
  id: string;
  name: string;
  phoneNumber: string;
  email?: string;
}

interface MenuItem {
  titleKey: string;
  icon: React.ReactNode;
  href: string;
}

const MENU_ITEMS: MenuItem[] = [
  {
    titleKey: 'techPortal.dashboard',
    icon: <LayoutDashboard className="w-4 h-4" />,
    href: '/technician/dashboard',
  },
  {
    titleKey: 'techPortal.tickets',
    icon: <Ticket className="w-4 h-4" />,
    href: '/technician/tickets',
  },
  {
    titleKey: 'techPortal.onlineUsers',
    icon: <Wifi className="w-4 h-4" />,
    href: '/technician/online',
  },
  {
    titleKey: 'techPortal.offlineUsers',
    icon: <WifiOff className="w-4 h-4" />,
    href: '/technician/offline',
  },
  {
    titleKey: 'techPortal.isolatedUsers',
    icon: <AlertCircle className="w-4 h-4" />,
    href: '/technician/isolated',
  },
  {
    titleKey: 'techPortal.ontTasks',
    icon: <Unplug className="w-4 h-4" />,
    href: '/technician/ont-tasks',
  },
  {
    titleKey: 'techPortal.register',
    icon: <UserPlus className="w-4 h-4" />,
    href: '/technician/register',
  },
  {
    titleKey: 'techPortal.genieacs',
    icon: <Cpu className="w-4 h-4" />,
    href: '/technician/genieacs',
  },
];

/* â”€â”€â”€ Notification Bell â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */

function NotificationBell() {
  const { addToast } = useToast();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<{ id: string; title: string; message: string; isRead: boolean; createdAt: string }[]>([]);

  const loadNotifications = async () => {
    try {
      const data = await apiAdmin<{ success?: boolean; notifications?: Array<{ id: string; type: string; title: string; message: string; link: string; createdAt: string; priority: string }> }>('/api/technician/notifications');
      const items = (data.notifications || []).map((n) => ({
        id: n.id,
        title: n.title,
        message: n.message,
        isRead: false,
        createdAt: n.createdAt,
      }));
      setNotifications(prev => {
        // Merge: keep push-injected items (id starts with 'push-') + fresh data
        const pushItems = prev.filter(n => n.id.startsWith('push-'));
        return [...items, ...pushItems].slice(0, 20);
      });
      setCount(items.length);
    } catch (e: unknown) { /* silent - non-critical polling */ console.warn('Failed to load technician notifications:', e); }
  };

  // Listen for push notifications from service worker
  useEffect(() => {
    const playNotifSound = () => {
      try {
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        osc.frequency.setValueAtTime(1100, ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.25, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 0.5);
      } catch (e: unknown) { /* audio not available */ console.warn('Audio playback not available:', e); }
    };

    const handler = (event: MessageEvent) => {
      if (event.data?.type !== 'PUSH_RECEIVED') return;
      const { title, body, tag } = event.data;
      playNotifSound();
      // Add to bell list
      setNotifications(prev => [{
        id: `push-${tag || Date.now()}`,
        title: title || 'Notifikasi Baru',
        message: body || '',
        isRead: false,
        createdAt: new Date().toISOString(),
      }, ...prev].slice(0, 20));
      setCount(prev => prev + 1);
      // Show toast
      addToast({
        type: 'info',
        title: title || 'Notifikasi Baru',
        description: body,
        duration: 7000,
      });
    };
    if (typeof navigator !== 'undefined' && navigator.serviceWorker) {
      navigator.serviceWorker.addEventListener('message', handler);
      return () => navigator.serviceWorker.removeEventListener('message', handler);
    }
  }, [addToast]);

  // Poll for new notifications (tickets + ONT tasks)
  useEffect(() => {
    loadNotifications();
    const iv = setInterval(loadNotifications, 30000);
    return () => clearInterval(iv);
  }, []);

  const handleOpen = () => {
    setOpen(v => !v);
    if (!open) setCount(0); // clear badge when opening
  };

  return (
    <div className="relative">
      <button
        onClick={handleOpen}
        className="relative p-2 rounded-xl bg-muted hover:bg-accent border border-border transition"
        aria-label="Notifications"
      >
        <Bell className="w-4 h-4 text-muted-foreground" />
        {count > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-0.5 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center shadow-md shadow-red-500/20 animate-bounce">
            {count > 9 ? '9+' : count}
          </span>
        )}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-40 touch-none" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-12 w-80 bg-card border border-border rounded-xl shadow-xl z-50 overflow-hidden">
            <div className="px-3 py-2 border-b border-border flex items-center justify-between">
              <p className="text-xs font-bold text-foreground">Notifikasi</p>
              {notifications.length > 0 && (
                <button onClick={() => { setNotifications([]); setCount(0); }} className="text-[10px] text-muted-foreground hover:text-foreground transition">
                  Bersihkan
                </button>
              )}
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-border">
              {notifications.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">Tidak ada notifikasi</p>
              ) : (
                notifications.map((n) => (
                  <Link key={n.id} href="/technician/tickets" onClick={() => setOpen(false)} className="block px-3 py-2.5 hover:bg-accent transition">
                    <div className="flex items-start gap-2">
                      {!n.isRead && <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-brand-400 flex-shrink-0" />}
                      <div className="min-w-0 flex-1">
                        <p className={cn('text-xs font-semibold truncate', n.isRead ? 'text-muted-foreground' : 'text-foreground')}>{n.title}</p>
                        {n.message && <p className="text-[10px] text-muted-foreground/70 truncate">{n.message}</p>}
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </div>
            <div className="px-3 py-2 border-t border-border">
              <Link href="/technician/tickets" onClick={() => setOpen(false)} className="text-[10px] text-brand-500 hover:underline font-medium">
                Lihat semua tiket →
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
function TechSidebar({
  tech,
  sidebarOpen,
  setSidebarOpen,
  onLogout,
}: {
  tech: TechnicianData | null;
  sidebarOpen: boolean;
  setSidebarOpen: (v: boolean) => void;
  onLogout: () => void;
}) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const { company } = useAppStore();

  return (
    <>
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          'salfanet-portal-sidebar',
          'fixed top-0 left-0 h-dvh z-50 transition duration-300 ease-in-out',
          'w-64 bg-sidebar border-r border-sidebar-border',
          'shadow-[5px_0_20px_rgba(0,0,0,0.25)]',
          'overflow-y-auto flex flex-col safe-area-inset-left',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full',
          'lg:translate-x-0',
        )}
      >
        {/* Logo */}
        <div className="p-4 border-b border-sidebar-border bg-sidebar-accent/50 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {company.logo ? (
                <div className="w-12 h-12 rounded-lg bg-white/90 p-1 border border-brand-400/30 flex items-center justify-center overflow-hidden">
                  <Image
                    unoptimized
                    src={company.logo}
                    alt={company.name || 'Company Logo'}
                    width={48}
                    height={48}
                    className="max-w-full max-h-full w-auto h-auto object-contain"
                  />
                </div>
              ) : (
                <div className="w-12 h-12 rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 flex items-center justify-center border border-brand-400/40">
                  <Wrench className="w-6 h-6 text-white" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <h1 className="text-xs font-black tracking-wider text-gray-800 dark:text-transparent dark:bg-clip-text dark:bg-gradient-to-r dark:from-brand-400 dark:via-brand-300 dark:to-blue-400 truncate max-w-[130px]">
                  {company.name || t('techPortal.title')}
                </h1>
                <p className="text-[10px] text-brand-600 dark:text-brand-400/60 tracking-[0.15em] uppercase font-medium">{t('techPortal.subtitle')}</p>
              </div>
            </div>
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 hover:bg-sidebar-accent rounded-lg transition-colors"
              aria-label="Close menu"
            >
              <X className="w-4 h-4 text-sidebar-foreground/60" />
            </button>
          </div>
        </div>

        {/* Technician info card */}
        {tech && (
          <div className="p-4 flex-shrink-0">
            <div className="bg-sidebar-primary/15 rounded-xl p-3 border border-sidebar-primary/30">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-gradient-to-br from-brand-500 to-brand-700 rounded-lg flex-shrink-0 flex items-center justify-center">
                  <User className="w-3 h-3 text-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-sidebar-foreground truncate">{tech.name}</p>
                  <p className="text-[10px] text-gray-500 dark:text-gray-400 flex items-center gap-1 truncate">
                    <Phone className="w-2.5 h-2.5 flex-shrink-0" />
                    {tech.phoneNumber}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <nav aria-label="Main navigation" className="flex-1 px-3 py-1 space-y-0.5 overflow-y-auto">
          {MENU_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-xl transition duration-300 group',
                  isActive
                    ? 'text-brand-500 bg-brand-50 dark:text-brand-400 dark:bg-brand-500/[0.12] border border-brand-200 dark:border-brand-500/30 shadow-sm'
                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-gray-300 border border-transparent hover:border-gray-200 dark:hover:border-white/10',
                )}
              >
                <span
                  className={cn(
                    'p-1.5 rounded-lg transition duration-300 flex-shrink-0 flex items-center justify-center',
                    isActive
                      ? 'text-brand-500 dark:text-brand-400 bg-brand-100 dark:bg-brand-500/20'
                      : 'text-gray-500 group-hover:text-gray-700 dark:text-gray-400 dark:group-hover:text-gray-300',
                  )}
                >
                  {item.icon}
                </span>
                <span className="flex-1 tracking-wide">{t(item.titleKey)}</span>
                {isActive && <ChevronRight className="w-3 h-3 text-brand-500/60 flex-shrink-0" />}
              </Link>
            );
          })}
        </nav>

        {/* Profile Link + Logout */}
        <div className="p-3 border-t border-sidebar-border flex-shrink-0 space-y-2">
          <Link
            href="/technician/profile"
            className="flex items-center gap-3 px-3 py-2.5 text-xs font-bold rounded-xl transition duration-300 text-gray-700 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-300 dark:hover:bg-white/5 dark:hover:text-gray-300 border border-transparent hover:border-gray-200 dark:hover:border-white/10"
          >
            <span className="p-1.5 rounded-lg text-gray-500 dark:text-gray-400">
              <User className="w-4 h-4" />
            </span>
            <span className="tracking-wide">{t('techPortal.profile')}</span>
          </Link>
          {tech && <SidebarPushToggle role="technician" extraBody={{ technicianId: tech.id }} />}
          <button
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-red-400 hover:text-white bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded-xl transition duration-300"
          >
            <LogOut className="w-4 h-4" />
            <span>{t('techPortal.logout')}</span>
          </button>
        </div>
      </aside>
    </>
  );
}

/* â”€â”€â”€ Main Layout Inner â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function TechnicianPortalInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { isDark, toggleTheme } = useTheme();
  const { addToast, confirm } = useToast();
  const { company, initializeTimezone } = useAppStore();

  const [tech, setTech] = useState<TechnicianData | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  // Live clock
  useEffect(() => {
    setNow(new Date());
    const tick = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Initialize company info (logo, name, timezone) from store
  useEffect(() => {
    initializeTimezone();
  }, [initializeTimezone]);

  useEffect(() => {
    registerGlobalToast(addToast);
    registerGlobalConfirm(confirm);
  }, [addToast, confirm]);

  // Register global 401 handler - redirect to technician login on any API 401
  useEffect(() => {
    onUnauthorized(() => {
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/technician/login')) {
        queryClient.clear();
        router.push('/technician/login');
      }
    });
  }, [router, queryClient]);

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        setSidebarOpen(true);
      } else {
        setSidebarOpen(false);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    apiAdmin<{ technician?: TechnicianData }>('/api/technician/auth/session')
      .then((data) => {
        if (data?.technician) setTech(data.technician);
        setLoading(false);
      })
      .catch(() => {
        router.replace('/technician/login');
      });
  }, [router]);

  const handleLogout = async () => {
    try {
      await apiAdmin('/api/technician/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    queryClient.clear();
    router.replace('/technician/login');
  };

  if (loading) {
    return (
      <div data-role="technician" className="min-h-dvh bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="p-3 bg-gradient-to-br from-brand-500 to-brand-700 rounded-2xl flex items-center justify-center">
            <Wrench className="w-8 h-8 text-white" />
          </div>
          <Loader2 className="w-6 h-6 animate-spin text-brand-500" />
          <p className="text-xs text-muted-foreground">{t('techPortal.loading')}</p>
        </div>
      </div>
    );
  }

  const currentMenu = MENU_ITEMS.find((m) => m.href === pathname);

  return (
    <div data-role="technician" className="min-h-dvh bg-background overflow-x-hidden">
      {/* Background blobs - dark only */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none hidden dark:block">
        <div className="absolute top-0 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-brand-500/10 rounded-full blur-3xl" />
        <div className="absolute top-1/3 right-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-blue-500/10 rounded-full blur-3xl" />
        <div className="absolute bottom-0 left-1/2 w-48 h-48 sm:w-96 sm:h-96 bg-sky-500/10 rounded-full blur-3xl" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(70,95,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(70,95,255,0.02)_1px,transparent_1px)] bg-[size:50px_50px]" />
      </div>

      {/* Desktop Sidebar */}
      <div className="hidden lg:block">
        <TechSidebar tech={tech} sidebarOpen={true} setSidebarOpen={() => {}} onLogout={handleLogout} />
      </div>

      {/* Mobile Sidebar */}
      <div className="lg:hidden" aria-hidden={!sidebarOpen}>
        <TechSidebar tech={tech} sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} onLogout={handleLogout} />
      </div>

      {/* Main Content Area */}
      <div className="lg:ml-64 min-h-dvh flex flex-col">
        {/* Desktop Header */}
        <header className="salfanet-portal-header hidden lg:block sticky top-0 z-20 bg-background/80 border-b border-border shadow-theme-sm">
          <div className="px-6 py-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                {currentMenu ? t(currentMenu.titleKey) : t('techPortal.welcome')}
              </h2>
              <p className="text-xs text-muted-foreground">{tech?.name || ''}</p>
            </div>
            <div className="flex items-center gap-3">
              {/* Live datetime */}
              {now && (
                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-card/50 border border-border text-muted-foreground">
                  <Clock className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
                  <span className="text-xs tabular-nums">
                    {formatInTimeZone(now, getCurrentTimezone(), 'EEEE, d MMMM yyyy  HH:mm:ss', { locale: localeId })}
                  </span>
                </div>
              )}
              <button
                onClick={toggleTheme}
                className="flex items-center justify-center w-8 h-8 rounded-lg bg-card/50 hover:bg-card border border-border transition"
                title={isDark ? 'Mode Terang' : 'Mode Gelap'}
              >
                {isDark ? <Sun className="w-4 h-4 text-yellow-500" /> : <Moon className="w-4 h-4 text-muted-foreground" />}
              </button>
              <NotificationBell />
            </div>
          </div>
        </header>

        {/* Mobile Header */}
        <header className="salfanet-portal-header lg:hidden sticky top-0 z-20 bg-background/95 border-b border-border shadow-theme-sm safe-area-inset-top">
          <div className="px-4 py-3 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2.5 hover:bg-card rounded-xl transition"
                aria-label="Open menu"
              >
                <Menu className="w-5 h-5 text-foreground" />
              </button>
              <div>
                <h1 className="text-base font-bold text-foreground">{company.name || t('techPortal.title')}</h1>
                <p className="text-[10px] text-muted-foreground">{tech?.name}</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleTheme}
                className="p-2 bg-card/50 hover:bg-card rounded-xl transition border border-border flex items-center justify-center"
              >
                {isDark ? <Sun className="w-4 h-4 text-yellow-600 dark:text-yellow-400" /> : <Moon className="w-4 h-4 text-muted-foreground" />}
              </button>
              <NotificationBell />
              <button
                onClick={handleLogout}
                className="p-2 bg-card/50 hover:bg-card rounded-xl transition border border-border flex items-center justify-center"
              >
                <LogOut className="w-4 h-4 text-foreground" />
              </button>
            </div>
          </div>
        </header>
        {/* Page Content */}
        <main className="flex-1 relative z-10 safe-area-inset-bottom">
          {children}
        </main>
      </div>
    </div>
  );
}

/* â”€â”€â”€ Toast Bridge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€ */
function TechToastBridge() {
  const { addToast, confirm } = useToast();
  useEffect(() => {
    registerGlobalToast(addToast);
    registerGlobalConfirm(confirm);
  }, [addToast, confirm]);
  return null;
}

export default function TechnicianPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <CyberToastProvider>
      <TechToastBridge />
      <TechnicianPortalInner>{children}</TechnicianPortalInner>
    </CyberToastProvider>
  );
}
