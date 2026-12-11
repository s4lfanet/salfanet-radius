'use client';

import { useState, useEffect, useRef } from 'react';
import { Bell, Check, CheckCheck, Trash2, X, AlertTriangle, TrendingUp, TrendingDown } from 'lucide-react';
import { formatWIB, nowWIB } from '@/lib/timezone';
import { useToast } from '@/components/cyberpunk/CyberToast';
import { apiAgent } from '@/lib/api';

interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  link: string | null;
  isRead: boolean;
  createdAt: Date;
}

interface AgentNotificationDropdownProps {
  agentId: string;
  enableToasts?: boolean;
}

// Module-level dedup: prevents two mounted instances from polling simultaneously
let _agentPollingInstance: string | null = null;

export default function AgentNotificationDropdown({ agentId, enableToasts = true }: AgentNotificationDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [_loading, _setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const isFirstLoadRef = useRef(true);
  const shownNotifIdsRef = useRef<Set<string>>(new Set());
  const instanceIdRef = useRef(Math.random().toString(36).slice(2));
  const { addToast } = useToast();

  useEffect(() => {
    if (!agentId) return;
    // Only the first mounted instance polls (prevents double polling from desktop+mobile headers)
    const id = instanceIdRef.current;
    if (_agentPollingInstance && _agentPollingInstance !== id) {
      // Another instance is already polling - just load once for the dropdown UI
      loadNotifications(true);
      return;
    }
    _agentPollingInstance = id;
    loadNotifications();
    const interval = setInterval(loadNotifications, 15000);
    return () => {
      clearInterval(interval);
      if (_agentPollingInstance === id) _agentPollingInstance = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const getToastType = (type: string): 'success' | 'warning' | 'info' | 'error' => {
    switch (type) {
      case 'deposit_success': return 'success';
      case 'deposit_request_submitted': return 'info';
      case 'deposit_rejected': return 'warning';
      case 'voucher_generated': return 'success';
      case 'voucher_sold': return 'success';
      case 'low_balance': return 'warning';
      case 'voucher_deleted': return 'warning';
      default: return 'info';
    }
  };

  const loadNotifications = async (skipToasts = false) => {
    if (!agentId) return;
    const token = typeof window !== 'undefined' ? localStorage.getItem('agentToken') : null;
    if (!token) return;

    try {
      const data = await apiAgent<{
        success: boolean;
        notifications: Notification[];
        unreadCount: number;
      }>('/api/agent/notifications?limit=10');
      if (data.success) {
        if (skipToasts || !enableToasts) {
          // Passive instance - just update dropdown data, no toasts
          data.notifications.forEach((n: Notification) => shownNotifIdsRef.current.add(n.id));
          isFirstLoadRef.current = false;
        } else if (isFirstLoadRef.current) {
          // On first load: show toasts for RECENT unread notifications (created in last 15 min)
          const recentThreshold = new Date(nowWIB().getTime() - 15 * 60 * 1000);
          const recentUnread = (data.notifications as Notification[]).filter(
            (n) => !n.isRead && new Date(n.createdAt) > recentThreshold
          );
          for (const notif of recentUnread.slice(0, 3)) {
            addToast({
              type: getToastType(notif.type),
              title: notif.title,
              description: notif.message,
              duration: 7000,
            });
          }
          data.notifications.forEach((n: Notification) => shownNotifIdsRef.current.add(n.id));
          isFirstLoadRef.current = false;
        } else {
          // On subsequent polls: show toast for unread notifs that haven't been shown yet
          const newUnread = (data.notifications as Notification[]).filter(
            (n) => !n.isRead && !shownNotifIdsRef.current.has(n.id)
          );
          for (const notif of newUnread.slice(0, 3)) {
            addToast({
              type: getToastType(notif.type),
              title: notif.title,
              description: notif.message,
              duration: 7000,
            });
            shownNotifIdsRef.current.add(notif.id);
          }
          // Mark all fetched IDs as seen so they don't toast again
          data.notifications.forEach((n: Notification) => shownNotifIdsRef.current.add(n.id));
        }
        setNotifications(data.notifications);
        setUnreadCount(data.unreadCount);
      }
    } catch (error) {
      console.error('Load notifications error:', error);
    }
  };

  const markAsRead = async (notificationIds: string[]) => {
    try {
      await apiAgent('/api/agent/notifications', {
        method: 'PUT',
        body: JSON.stringify({ notificationIds }),
      });
      loadNotifications();
    } catch (error) {
      console.error('Mark as read error:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await apiAgent('/api/agent/notifications', {
        method: 'PUT',
        body: JSON.stringify({ markAll: true }),
      });
      loadNotifications();
    } catch (error) {
      console.error('Mark all as read error:', error);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      await apiAgent(`/api/agent/notifications?id=${id}`, {
        method: 'DELETE',
      });
      loadNotifications();
    } catch (error) {
      console.error('Delete notification error:', error);
    }
  };

  const deleteRead = async () => {
    if (!window.confirm('Semua notifikasi yang sudah dibaca akan dihapus. Lanjutkan?')) return;
    try {
      await apiAgent('/api/agent/notifications?read=true', { method: 'DELETE' });
      loadNotifications();
    } catch (error) {
      console.error('Delete read notifications error:', error);
    }
  };

  const getNotificationIcon = (type: string) => {
    const iconClass = 'w-5 h-5';
    switch (type) {
      case 'voucher_generated':
        return <Bell className={`${iconClass} text-cyber-cyan drop-`} />;
      case 'deposit_success':
        return <Check className={`${iconClass} text-cyber-green drop-`} />;
      case 'deposit_request_submitted':
        return <Bell className={`${iconClass} text-cyber-cyan drop-`} />;
      case 'deposit_rejected':
        return <X className={`${iconClass} text-cyber-pink drop-`} />;
      case 'low_balance':
        return <AlertTriangle className={`${iconClass} text-cyber-pink drop-`} />;
      case 'voucher_sold':
        return <CheckCheck className={`${iconClass} text-cyber-green drop-`} />;
      case 'voucher_deleted':
        return <Trash2 className={`${iconClass} text-cyber-pink drop-`} />;
      case 'balance_added':
        return <TrendingUp className={`${iconClass} text-cyber-green drop-`} />;
      case 'balance_deducted':
        return <TrendingDown className={`${iconClass} text-cyber-pink drop-`} />;
      default:
        return <Bell className={`${iconClass} text-cyber-purple drop-`} />;
    }
  };

  const getNotificationBg = (type: string) => {
    switch (type) {
      case 'voucher_generated':
        return 'bg-cyber-cyan/30 border-cyber-cyan/70';
      case 'deposit_success':
        return 'bg-cyber-green/30 border-cyber-green/70';
      case 'deposit_request_submitted':
        return 'bg-cyber-cyan/30 border-cyber-cyan/70';
      case 'deposit_rejected':
        return 'bg-cyber-red/30 border-cyber-red/70';
      case 'low_balance':
        return 'bg-cyber-red/30 border-cyber-red/70';
      case 'voucher_sold':
        return 'bg-cyber-green/30 border-cyber-green/70';
      case 'voucher_deleted':
        return 'bg-cyber-red/30 border-cyber-red/70';
      case 'balance_added':
        return 'bg-cyber-green/30 border-cyber-green/70';
      case 'balance_deducted':
        return 'bg-cyber-red/30 border-cyber-red/70';
      default:
        return 'bg-cyber-purple/30 border-cyber-purple/70';
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 rounded-xl hover:bg-primary/10 dark:hover:bg-cyber-purple/10 transition"
      >
        <Bell className="h-5 w-5 text-foreground dark:text-cyber-lavender" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 bg-brand-500 text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center ">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80 md:w-96 bg-card border border-purple-200 dark:border-cyber-cyan/50 rounded-2xl  z-[9999] overflow-hidden">
          <div className="px-4 py-3 bg-cyan-50 dark:bg-brand-500 border-b border-purple-200 dark:border-cyber-cyan/30 flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground">Notifikasi</h3>
            {notifications.length > 0 && (
              <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                <button
                  onClick={markAllAsRead}
                  className="text-xs text-cyber-green hover:text-cyber-cyan transition font-bold"
                >
                  Tandai semua dibaca
                </button>
                <button
                  onClick={deleteRead}
                  className="text-xs text-cyber-pink hover:opacity-80 transition font-bold"
                >
                  Hapus yang dibaca
                </button>
              </div>
            )}
          </div>

          <div className="max-h-[400px] overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-4 sm:p-8 text-center">
                <Bell className="h-12 w-12 text-purple-300 dark:text-cyber-cyan/40 mx-auto mb-3" />
                <p className="text-sm font-medium text-foreground">Belum ada notifikasi</p>
                <p className="text-xs text-slate-500 dark:text-cyber-lavender/60 mt-1">Notifikasi akan muncul di sini</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-cyber-purple/20">
                {notifications.map((notification) => (
                  <div
                    key={notification.id}
                    className={`p-4 hover:bg-purple-50 dark:hover:bg-cyber-purple/10 transition ${
                      !notification.isRead ? 'bg-cyan-50 dark:bg-brand-500 border-l-4 border-purple-400 dark:border-cyber-cyan' : 'bg-card'
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className={`p-2.5 rounded-xl border-2 ${getNotificationBg(notification.type)} `}>
                        {getNotificationIcon(notification.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 min-w-0 mb-1.5">
                          <h4 className="text-sm font-bold text-foreground truncate">
                            {notification.title}
                          </h4>
                          <button
                            onClick={() => deleteNotification(notification.id)}
                            className="p-1.5 hover:bg-cyber-red/30 rounded-lg transition flex-shrink-0 border border-cyber-red/30"
                           aria-label="Hapus">
                            <Trash2 className="h-3.5 w-3.5 text-cyber-pink" />
                          </button>
                        </div>
                        <p className="text-xs text-slate-800 dark:text-cyber-lavender/90 mb-2 line-clamp-2 leading-relaxed">
                          {notification.message}
                        </p>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-slate-600 dark:text-cyber-cyan/80 font-medium">
                            {formatWIB(new Date(notification.createdAt), 'dd MMM HH:mm')}
                          </span>
                          {!notification.isRead && (
                            <button
                              onClick={() => markAsRead([notification.id])}
                              className="text-xs text-cyber-green hover:text-cyber-cyan transition font-bold px-2 py-1 rounded-lg bg-cyber-green/10 hover:bg-cyber-green/20 border border-cyber-green/30"
                            >
                              Tandai dibaca
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
