'use client';

import { useState } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { showConfirm } from '@/lib/sweetalert';
import { Bell, Check, CheckCheck, Trash2, Loader2, AlertCircle, UserPlus, DollarSign, Clock, AlertTriangle, Briefcase, Wallet, Receipt, CreditCard } from 'lucide-react';
import { formatWIB } from '@/lib/timezone';
import Link from 'next/link';
import { useToast } from '@/components/ui/use-toast';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: Date;
}

// Category definitions - will be translated in component
const NOTIFICATION_CATEGORIES = [
  { type: 'all', key: 'notifications.categories.all', icon: Bell },
  { type: 'unread', key: 'notifications.categories.unread', icon: AlertCircle },
  { type: 'invoice_overdue', key: 'notifications.categories.invoice_overdue', icon: DollarSign },
  { type: 'invoice_generated', key: 'notifications.categories.invoice_generated', icon: Receipt },
  { type: 'payment_received', key: 'notifications.categories.payment_received', icon: CheckCheck },
  { type: 'manual_payment_submitted', key: 'notifications.categories.manual_payment_submitted', icon: CreditCard },
  { type: 'manual_payment_approved', key: 'notifications.categories.manual_payment_approved', icon: CheckCheck },
  { type: 'manual_payment_rejected', key: 'notifications.categories.manual_payment_rejected', icon: AlertCircle },
  { type: 'new_registration', key: 'notifications.categories.new_registration', icon: UserPlus },
  { type: 'user_expired', key: 'notifications.categories.user_expired', icon: Clock },
  { type: 'package_change_request', key: 'notifications.categories.package_change_request', icon: Briefcase },
  { type: 'agent_deposit', key: 'notifications.categories.agent_deposit', icon: Wallet },
  { type: 'agent_voucher_generated', key: 'notifications.categories.agent_voucher_generated', icon: Receipt },
  { type: 'agent_balance_adjustment', key: 'notifications.categories.agent_balance_adjustment', icon: DollarSign },
  { type: 'system_alert', key: 'notifications.categories.system_alert', icon: AlertTriangle },
];

export default function NotificationsPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [filter, _setFilter] = useState<'all' | 'unread'>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // ─── React Query: Notifications (filter + category) ──────────────────────────
  const notifParams: Record<string, unknown> = {
    limit: 100,
    unreadOnly: filter === 'unread' ? 'true' : undefined,
    type: categoryFilter !== 'all' && categoryFilter !== 'unread' ? categoryFilter : undefined,
  };
  const { data: notifData, isLoading: loading } = useApiQuery<{ success: boolean; notifications: Notification[]; unreadCount: number; categoryCounts?: Record<string, number> }>(
    '/api/notifications',
    { params: notifParams, staleTime: 30000 }
  );
  const notifications = notifData?.notifications || [];
  const unreadCount = notifData?.unreadCount || 0;
  const categoryCounts = notifData?.categoryCounts || {};

  const invalidateNotifications = () => {
    queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/notifications') });
  };

  const markAsRead = async (notificationIds: string[]) => {
    try {
      await apiAdmin('/api/notifications', {
        method: 'PUT',
        body: JSON.stringify({ notificationIds }),
      });

      toast({
        title: "" + t('notifications.markedAsRead'),
        description: `${notificationIds.length} ${t('notifications.notificationMarked')}`,
      });

      invalidateNotifications();
    } catch (error: unknown) {
      console.error('Mark as read error:', error);
      toast({
        variant: "destructive",
        title: "" + t('common.error'),
        description: t('notifications.markReadFailed'),
      });
    }
  };

  const markAllAsRead = async () => {
    try {
      await apiAdmin('/api/notifications', {
        method: 'PUT',
        body: JSON.stringify({ markAll: true }),
      });

      toast({
        title: "" + t('notifications.allMarkedAsRead'),
        description: t('notifications.allNotificationsMarked'),
      });

      invalidateNotifications();
    } catch (error: unknown) {
      console.error('Mark all as read error:', error);
      toast({
        variant: "destructive",
        title: "" + t('common.error'),
        description: t('notifications.markAllFailed'),
      });
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await apiAdmin(`/api/notifications?id=${id}`, {
        method: 'DELETE',
      });

      toast({
        title: "🗑️ " + t('notifications.deleted'),
        description: t('notifications.notificationDeleted'),
      });

      invalidateNotifications();
    } catch (error: unknown) {
      console.error('Delete notification error:', error);
      toast({
        variant: "destructive",
        title: "" + t('common.error'),
        description: t('notifications.deleteFailed'),
      });
    }
  };

  const deleteRead = async () => {
    if (!(await showConfirm(t('notifications.deleteReadConfirm'), t('notifications.deleteRead'), t('common.delete')))) return;
    try {
      await apiAdmin('/api/notifications?read=true', { method: 'DELETE' });
      toast({ title: t('notifications.deleted'), description: t('notifications.readDeleted') });
      setSelectedIds([]);
      invalidateNotifications();
    } catch (error: unknown) {
      console.error('Delete read error:', error);
      toast({ variant: 'destructive', title: t('common.error'), description: t('notifications.deleteFailed') });
    }
  };

  const deleteSelected = async () => {
    if (selectedIds.length === 0) return;

    try {
      await apiAdmin(`/api/notifications?ids=${selectedIds.join(',')}`, {
        method: 'DELETE',
      });

      toast({
        title: "🗑️ " + t('notifications.deleted'),
        description: `${selectedIds.length} ${t('notifications.notificationsDeleted')}`,
      });

      setSelectedIds([]);
      invalidateNotifications();
    } catch (error: unknown) {
      console.error('Delete selected error:', error);
      toast({
        variant: "destructive",
        title: "" + t('common.error'),
        description: t('notifications.deleteFailed'),
      });
    }
  };

  const markSelectedAsRead = async () => {
    if (selectedIds.length === 0) return;

    try {
      await apiAdmin('/api/notifications', {
        method: 'PUT',
        body: JSON.stringify({ notificationIds: selectedIds }),
      });
      
      toast({
        title: "" + t('notifications.markedAsRead'),
        description: `${selectedIds.length} ${t('notifications.notificationsMarked')}`,
      });
      
      setSelectedIds([]);
      invalidateNotifications();
    } catch (error) {
      console.error('Mark selected as read error:', error);
      toast({
        variant: "destructive",
        title: "" + t('common.error'),
        description: t('notifications.markReadFailed'),
      });
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === notifications.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(notifications.map(n => n.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const getNotificationStyle = (type: string) => {
    switch (type) {
      case 'invoice_overdue':
        return 'border-l-destructive bg-destructive/10';
      case 'manual_payment_rejected':
        return 'border-l-destructive bg-destructive/10';
      case 'new_registration':
        return 'border-l-info bg-info/10';
      case 'package_change_request':
        return 'border-l-info bg-info/10';
      case 'payment_received':
        return 'border-l-success bg-success/10';
      case 'manual_payment_approved':
        return 'border-l-success bg-success/10';
      case 'invoice_generated':
        return 'border-l-success bg-success/10';
      case 'user_expired':
        return 'border-l-warning bg-warning/10';
      case 'manual_payment_submitted':
        return 'border-l-warning bg-warning/10';
      case 'agent_deposit':
        return 'border-l-warning bg-warning/10';
      case 'agent_balance_adjustment':
        return 'border-l-warning bg-warning/10';
      case 'agent_voucher_generated':
        return 'border-l-primary bg-primary/10';
      case 'system_alert':
        return 'border-l-primary bg-primary/10';
      default:
        return 'border-l-border bg-muted/50';
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'invoice_overdue': return '💸';
      case 'invoice_generated': return '🧾';
      case 'new_registration': return '👤';
      case 'payment_received': return '';
      case 'manual_payment_submitted': return '';
      case 'manual_payment_approved': return '';
      case 'manual_payment_rejected': return '';
      case 'package_change_request': return '';
      case 'agent_deposit': return '💰';
      case 'agent_voucher_generated': return '🎟️';
      case 'agent_balance_adjustment': return '💳';
      case 'user_expired': return '';
      case 'system_alert': return '';
      default: return '📢';
    }
  };

  return (
    <div className="bg-background relative">
      <div className="relative z-10 space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm sm:inline-flex"><Bell className="h-5 w-5" /></span>
            <div>
              <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground tracking-tight">{t('notifications.title')}</h1>
              <p className="text-sm text-muted-foreground mt-1">{t('notifications.manageAll')}</p>
            </div>
          </div>
          {unreadCount > 0 && (
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
              {unreadCount} {t('notifications.unread')}
            </span>
          )}
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="ao-card p-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-2">
          {NOTIFICATION_CATEGORIES.map((category) => {
            const Icon = category.icon;
            let count = 0;
            
            if (category.type === 'all') {
              count = notifications.length;
            } else if (category.type === 'unread') {
              count = unreadCount;
            } else {
              count = categoryCounts[category.type] || 0;
            }
            
            const isActive = categoryFilter === category.type;

            return (
              <button
                key={category.type}
                onClick={() => setCategoryFilter(category.type)}
                className={`p-2.5 rounded-lg border-2 transition ${
                  isActive 
                    ? 'bg-primary/20 border-violet-500 ' 
                    : 'bg-card border-border hover:border-border hover:bg-card'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-brand-500 drop-' : 'text-muted-foreground'}`} />
                  <div className="flex-1 text-left min-w-0">
                    <p className={`text-[11px] font-semibold line-clamp-1 ${isActive ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {t(category.key)}
                    </p>
                    <p className={`text-sm font-bold ${isActive ? 'text-brand-500' : 'text-foreground/60'}`}>
                      {count}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-4 pt-4 border-t border-border flex justify-end">
          <button
            onClick={deleteRead}
            className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-destructive border border-destructive/40 rounded-lg hover:bg-destructive/10 transition"
          >
            <Trash2 className="w-4 h-4" />
            {t('notifications.deleteRead')}
          </button>
        </div>

        {/* Tombol Tandai Semua Dibaca (prominent) */}
        {unreadCount > 0 && (
          <div className="mt-4 pt-4 border-t border-border">
            <button
              onClick={markAllAsRead}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-green-500 hover:bg-green-500/90 text-[#0a0118] text-sm font-bold rounded-lg transition "
            >
              <CheckCheck className="w-5 h-5" />
              {t('notifications.markAllRead')} ({unreadCount})
            </button>
          </div>
        )}
      </div>

      {/* Bulk Actions Bar */}
      {selectedIds.length > 0 && (
        <div className="bg-primary/20 rounded-lg border border-primary/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2 py-1 bg-primary/20 text-primary text-xs font-semibold rounded">
                {selectedIds.length} {t('common.selected')}
              </span>
              <button
                onClick={() => setSelectedIds([])}
                className="text-xs text-muted-foreground hover:text-foreground transition underline"
              >
                {t('common.clearSelection')}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={markSelectedAsRead}
                className="flex items-center gap-1 px-2.5 py-1 bg-success hover:bg-success/90 text-success-foreground text-xs font-medium rounded-lg transition"
              >
                <Check className="w-3.5 h-3.5" />
                {t('notifications.markRead')}
              </button>
              <button
                onClick={deleteSelected}
                className="flex items-center gap-1 px-2.5 py-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground text-xs font-medium rounded-lg transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notifications List */}
      <div className="ao-card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <Bell className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm font-medium">{t('notifications.noNotifications')}</p>
            <p className="text-[11px] mt-0.5">
              {filter === 'unread' ? t('notifications.allRead') : t('notifications.noNotificationsYet')}
            </p>
          </div>
        ) : (
          <>
            {/* Table Header with Select All */}
            {notifications.length > 0 && (
              <div className="p-3 bg-muted/50 border-b border-border flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={notifications.length > 0 && selectedIds.length === notifications.length}
                  onChange={toggleSelectAll}
                  className="w-4 h-4 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer"
                />
                <span className="text-xs font-medium text-muted-foreground">
                  {selectedIds.length === notifications.length
                    ? t('common.deselectAll')
                    : t('common.selectAll')}
                </span>
              </div>
            )}
            
            <div className="divide-y divide-border">
            {notifications.map((notif) => (
              <div
                key={notif.id}
                className={`p-3 border-l-3 transition-colors ${getNotificationStyle(notif.type)} ${!notif.isRead ? '' : 'opacity-60'}`}
              >
                <div className="flex items-start gap-2.5">
                  {/* Checkbox */}
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(notif.id)}
                    onChange={() => toggleSelect(notif.id)}
                    className="w-4 h-4 mt-0.5 rounded border-border text-primary focus:ring-primary focus:ring-offset-0 cursor-pointer flex-shrink-0"
                  />
                  
                  <div className="text-lg flex-shrink-0">{getNotificationIcon(notif.type)}</div>
                  
                  <div className="flex-1 min-w-0">
                    {notif.link ? (
                      <Link
                        href={notif.link}
                        onClick={() => {
                          if (!notif.isRead) {
                            markAsRead([notif.id]);
                          }
                        }}
                        className="block group"
                      >
                        <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition line-clamp-1">
                          {notif.title}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                          {notif.message}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {formatWIB(notif.createdAt, 'dd MMM yyyy HH:mm')}
                        </p>
                      </Link>
                    ) : (
                      <>
                        <h3 className="text-sm font-semibold text-foreground line-clamp-1">
                          {notif.title}
                        </h3>
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                          {notif.message}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {formatWIB(notif.createdAt, 'dd MMM yyyy HH:mm')}
                        </p>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!notif.isRead && (
                      <button
                        onClick={() => markAsRead([notif.id])}
                        className="p-1 hover:bg-primary/10 rounded transition"
                        title={t('notifications.markRead')}
                      >
                        <Check className="w-3.5 h-3.5 text-primary" />
                      </button>
                    )}
                    <button
                      onClick={() => deleteNotification(notif.id)}
                      className="p-1 hover:bg-destructive/10 rounded transition"
                      title={t('common.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-destructive" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          </>
        )}
      </div>
      </div>
    </div>
  );
}




