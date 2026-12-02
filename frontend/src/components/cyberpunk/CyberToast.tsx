'use client';

import * as React from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X, CheckCircle, AlertCircle, AlertTriangle, Info, ShieldAlert } from 'lucide-react';

// Toast Types
type ToastType = 'success' | 'error' | 'warning' | 'info';

interface Toast {
  id: string;
  type: ToastType;
  title: string;
  description?: string;
  duration?: number;
}

// ─── Confirm Dialog Types ──────────────────────────────────────────────────────

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  /** 'danger' = red, 'warning' = orange, 'info' = cyan. Default: 'warning' */
  variant?: 'danger' | 'warning' | 'info';
}

type ConfirmState = {
  visible: boolean;
  options: ConfirmOptions;
  resolve: ((value: boolean) => void) | null;
};

// ─── Toast Context ─────────────────────────────────────────────────────────────

interface ToastContextValue {
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  /** Drop-in async replacement for Swal confirm dialogs.
   *  Returns true if user clicked Confirm, false if cancelled. */
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ToastContext = React.createContext<ToastContextValue | null>(null);

export function useToast() {
  const context = React.useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a CyberToastProvider');
  }
  return context;
}

// ─── Toast Provider ────────────────────────────────────────────────────────────

export function CyberToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  const [confirmState, setConfirmState] = React.useState<ConfirmState>({
    visible: false,
    options: { title: '', message: '' },
    resolve: null,
  });

  const addToast = React.useCallback((toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, toast.duration || 5000);
  }, []);

  const removeToast = React.useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const confirm = React.useCallback((options: ConfirmOptions): Promise<boolean> => {
    return new Promise<boolean>((resolve) => {
      setConfirmState({ visible: true, options, resolve });
    });
  }, []);

  const handleConfirmClose = React.useCallback((result: boolean) => {
    setConfirmState((prev) => {
      prev.resolve?.(result);
      return { ...prev, visible: false, resolve: null };
    });
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, addToast, removeToast, confirm }}>
      {children}
      <CyberToastContainer />
      {confirmState.visible && (
        <CyberConfirmModal options={confirmState.options} onClose={handleConfirmClose} />
      )}
    </ToastContext.Provider>
  );
}

// Toast Container
function CyberToastContainer() {
  const { toasts, removeToast } = useToast();

  return (
    <div className="fixed bottom-4 right-4 z-[99999] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => (
        <CyberToastItem
          key={toast.id}
          toast={toast}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </div>
  );
}

// Single Toast Item
interface CyberToastItemProps {
  toast: Toast;
  onClose: () => void;
}

function CyberToastItem({ toast, onClose }: CyberToastItemProps) {
  const config = {
    success: { icon: CheckCircle, color: 'ao-tone-emerald', bar: 'bg-emerald-500' },
    error: { icon: AlertCircle, color: 'ao-tone-red', bar: 'bg-red-500' },
    warning: { icon: AlertTriangle, color: 'ao-tone-amber', bar: 'bg-amber-500' },
    info: { icon: Info, color: 'ao-tone-blue', bar: 'bg-primary' },
  };

  const { icon: Icon, color, bar } = config[toast.type];


  return (
    <div
      className={cn(
        'pointer-events-auto relative overflow-hidden',
        'bg-card text-card-foreground rounded-2xl',
        'border border-border',
        'shadow-[0_16px_40px_-16px_rgb(15_23_42/0.35)]',
        'animate-in slide-in-from-right-full fade-in duration-200'
      )}
    >
      {/* Content */}
      <div className="relative flex items-start gap-3 p-4">
        <div className={cn('flex-shrink-0 p-1.5 rounded-lg ao-tone-icon', color)}>
          <Icon className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">{toast.title}</p>
          {toast.description && (
            <p className="text-xs text-muted-foreground mt-1">{toast.description}</p>
          )}
        </div>
        <button
          onClick={onClose}
          className={cn(
            'flex-shrink-0 p-1 rounded-lg',
            'text-muted-foreground hover:text-foreground',
            'hover:bg-muted/50 transition-colors'
          )}
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      
      {/* Progress bar */}
      <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-muted/50">
        <div
          className={cn(
            'h-full', bar,
            'animate-shrink-width'
          )}
          style={{
            animationDuration: `${toast.duration || 5000}ms`,
          }}
        />
      </div>
    </div>
  );
}

// ─── Confirm Modal ─────────────────────────────────────────────────────────────

interface CyberConfirmModalProps {
  options: ConfirmOptions;
  onClose: (result: boolean) => void;
}

function CyberConfirmModal({ options, onClose }: CyberConfirmModalProps) {
  const { title, message, confirmText = 'Konfirmasi', cancelText = 'Batal', variant = 'warning' } = options;

  const variantConfig = {
    danger: { icon: AlertCircle, tone: 'ao-tone-red', confirmBg: 'bg-red-600 hover:bg-red-700' },
    warning: { icon: AlertTriangle, tone: 'ao-tone-amber', confirmBg: 'bg-amber-600 hover:bg-amber-700' },
    info: { icon: ShieldAlert, tone: 'ao-tone-blue', confirmBg: 'ao-gradient-primary hover:brightness-110' },
  };

  const { icon: Icon, tone, confirmBg } = variantConfig[variant];


  // Trap focus and allow Esc key
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose(false);
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(false); }}
    >
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm" />

      {/* Modal */}
      <div
        className={cn(
          'relative z-10 w-full max-w-sm rounded-[20px] border border-border p-6',
          'bg-card text-card-foreground shadow-[0_24px_60px_-20px_rgb(15_23_42/0.35)]',
          'animate-in fade-in zoom-in-95 duration-200'
        )}
      >
        {/* Icon + Title */}
        <div className="flex items-center gap-3 mb-3">
          <div className={cn('p-2.5 rounded-xl ao-tone-icon', tone)}>
            <Icon className="w-5 h-5" />
          </div>
          <h3 className="text-base font-semibold text-foreground">{title}</h3>
        </div>

        {/* Message */}
        <p className="text-sm text-muted-foreground dark:text-muted-foreground/80 mb-6 leading-relaxed">{message}</p>

        {/* Actions */}
        <div className="flex gap-3 justify-end">
          <button
            onClick={() => onClose(false)}
            className="min-h-10 px-4 py-2 text-sm font-semibold rounded-xl border border-border bg-card text-foreground hover:border-primary/40 hover:text-primary transition-colors"
          >
            {cancelText}
          </button>
          <button
            onClick={() => onClose(true)}
            className={cn(
              'min-h-10 px-4 py-2 text-sm font-semibold rounded-xl text-white transition',
              confirmBg
            )}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ─── Standalone Alert Component ───────────────────────────────────────────────

// Standalone Alert Component
interface CyberAlertProps {
  type: ToastType;
  title: string;
  description?: string;
  onClose?: () => void;
  className?: string;
}

function CyberAlert({ type, title, description, onClose, className }: CyberAlertProps) {
  const config = {
    success: { icon: CheckCircle, tone: 'ao-tone-emerald' },
    error: { icon: AlertCircle, tone: 'ao-tone-red' },
    warning: { icon: AlertTriangle, tone: 'ao-tone-amber' },
    info: { icon: Info, tone: 'ao-tone-blue' },
  };

  const { icon: Icon, tone } = config[type];


  return (
    <div
      className={cn(
        'relative rounded-2xl p-4 ao-stat',
        tone,
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0 mt-0.5 ao-tone-text">
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">{title}</p>
          {description && (
            <p className="text-sm text-muted-foreground mt-1">{description}</p>
          )}
        </div>
        {onClose && (
          <button
            onClick={onClose}
            className="flex-shrink-0 p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export { CyberAlert };
