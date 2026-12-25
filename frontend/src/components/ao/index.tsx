'use client';

/**
 * Komponen bersama semua portal. Hanya memakai token tema dan utilitas ao-*
 * dari globals.css. Aturannya di frontend/DESIGN.md.
 */
import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, Inbox, Monitor, Moon, RefreshCw, Search, Sun, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTheme, type ThemeMode } from '@/hooks/useTheme';

export type Tone = 'blue' | 'emerald' | 'red' | 'violet' | 'amber' | 'sky' | 'slate';

const toneClass: Record<Tone, string> = {
  blue: 'ao-tone-blue',
  emerald: 'ao-tone-emerald',
  red: 'ao-tone-red',
  violet: 'ao-tone-violet',
  amber: 'ao-tone-amber',
  sky: 'ao-tone-sky',
  slate: 'ao-tone-slate',
};

type IconEl = React.ReactElement<{ className?: string }>;

// ── PageHeader ───────────────────────────────────────────────────────────────
export function PageHeader({
  title,
  description,
  actions,
  icon,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  icon?: IconEl;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between', className)}>
      <div className="flex min-w-0 items-start gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-foreground sm:text-2xl">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ── SectionCard ──────────────────────────────────────────────────────────────
export function SectionCard({
  title,
  description,
  icon,
  tone = 'blue',
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  icon?: IconEl;
  tone?: Tone;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn('ao-card flex min-w-0 flex-col', className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="flex min-w-[12rem] flex-1 items-start gap-2.5">
            {icon && (
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-muted-foreground" aria-hidden>
                {React.cloneElement(icon, { className: 'h-[18px] w-[18px]' })}
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-base font-semibold text-foreground">{title}</h2>}
              {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={cn('flex-1 p-4 sm:p-5', title && 'pt-3 sm:pt-4', bodyClassName)}>{children}</div>
    </section>
  );
}

// Hanya nada yang berarti keadaan yang diberi tanda; angka biasa tetap netral.
const MARK_TONES = new Set<Tone>(['emerald', 'amber', 'red']);

// ── StatCard ─────────────────────────────────────────────────────────────────
export function StatCard({
  title,
  value,
  icon,
  tone = 'blue',
  hint,
  footer,
  href,
  loading,
  className,
}: {
  title: string;
  value: React.ReactNode;
  icon: IconEl;
  tone?: Tone;
  /** Secondary line; only real data, never a made-up trend. */
  hint?: React.ReactNode;
  /** Optional breakdown under a divider (real figures only). */
  footer?: React.ReactNode;
  href?: string;
  loading?: boolean;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start gap-2">
        {MARK_TONES.has(tone) && <span className="ao-mark mt-[6px]" aria-hidden />}
        <p className="min-w-0 flex-1 text-table font-medium text-muted-foreground">{title}</p>
        <span className="hidden shrink-0 text-muted-foreground sm:block" aria-hidden>{React.cloneElement(icon, { className: 'h-[18px] w-[18px]' })}</span>
      </div>
      {loading ? (
        <span className="mt-1.5 block h-7 w-28 animate-pulse rounded-md bg-muted" />
      ) : (
        <p className="mt-1.5 text-xl font-semibold whitespace-nowrap tabular-nums text-foreground sm:text-2xl lg:text-xl 2xl:text-2xl" title={typeof value === 'string' ? value : undefined}>{value}</p>
      )}
      {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
      {footer && <div className="mt-3 border-t border-border pt-3 text-xs">{footer}</div>}
    </>
  );
  const cls = cn(
    'ao-stat relative flex min-w-0 flex-col p-4 transition-colors duration-150 lg:px-5',
    toneClass[tone],
    href && 'hover:bg-muted ao-focus',
    className,
  );
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

// ── MiniStat (compact secondary metric) ──────────────────────────────────────
export function MiniStat({ label, value, icon, tone = 'slate', href }: { label: string; value: React.ReactNode; icon: IconEl; tone?: Tone; href?: string }) {
  const body = (
    <>
      <span className="hidden shrink-0 text-muted-foreground sm:block" aria-hidden>
        {React.cloneElement(icon, { className: 'h-4 w-4' })}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">{MARK_TONES.has(tone) && <span className={cn('ao-mark', toneClass[tone])} aria-hidden />}<span className="min-w-0">{label}</span></p>
        <p className="text-sm font-semibold tabular-nums text-foreground">{value}</p>
      </div>
    </>
  );
  const cls = 'ao-stat flex min-w-0 items-start gap-2.5 px-4 py-3 transition-colors duration-150';
  return href ? <Link href={href} className={cn(cls, 'hover:bg-muted ao-focus')}>{body}</Link> : <div className={cls}>{body}</div>;
}

// ── QuickActionCard ──────────────────────────────────────────────────────────
export function QuickActionCard({ label, href, icon }: { label: string; href: string; icon: IconEl; tone?: Tone }) {
  return (
    <Link
      href={href}
      className={cn(
        'ao-focus group flex min-h-12 items-center gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 text-left transition-colors duration-150 hover:border-[var(--border-strong)] hover:bg-muted',
      )}
    >
      <span className="shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden>
        {React.cloneElement(icon, { className: 'h-[18px] w-[18px]' })}
      </span>
      <span className="min-w-0 text-sm font-medium text-foreground">{label}</span>
    </Link>
  );
}

// ── StatusPill ───────────────────────────────────────────────────────────────
export function StatusPill({ tone = 'emerald', children, dot = true }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={cn('ao-tone-icon inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium', toneClass[tone])}>
      {dot && <span className="ao-mark !h-1.5 !w-1.5" aria-hidden />}
      {children}
    </span>
  );
}

// ── ActionButton (page/toolbar actions) ──────────────────────────────────────
type ActionVariant = 'primary' | 'outline' | 'success' | 'danger' | 'ghost';
const actionVariant: Record<ActionVariant, string> = {
  primary: 'border-transparent bg-primary text-white hover:bg-[var(--primary-hover)]',
  outline: 'border-border bg-card text-foreground hover:border-[var(--border-strong)] hover:bg-muted',
  success: 'border-border bg-card text-success hover:border-[var(--border-strong)] hover:bg-muted',
  danger: 'border-border bg-card text-destructive hover:border-destructive/40 hover:bg-destructive/5',
  ghost: 'border-transparent bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
};

export const ActionButton = React.forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ActionVariant; icon?: IconEl; size?: 'sm' | 'md' }
>(function ActionButton({ variant = 'outline', icon, size = 'md', className, children, type = 'button', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        'ao-focus inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'min-h-8 px-2.5 text-xs' : 'min-h-9 px-3 text-sm',
        actionVariant[variant],
        className,
      )}
      {...rest}
    >
      {icon && React.cloneElement(icon, { className: cn(size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4', icon.props.className) })}
      {children}
    </button>
  );
});

/** Class for selects/date inputs in list toolbars, matching SearchField. */
export const fieldClass =
  'h-9 w-full min-w-0 rounded-lg border border-border bg-card px-2.5 text-table text-foreground transition hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15';

/** Chip (quick filter / segmented option). */
export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'ao-focus inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 text-table font-medium transition-colors',
        active ? 'border-primary/40 bg-[var(--primary-soft)] text-primary' : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
        className,
      )}
    >
      {children}
    </button>
  );
}

// ── SearchField ──────────────────────────────────────────────────────────────
export function SearchField({
  value,
  onChange,
  placeholder,
  className,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div className={cn('relative min-w-0 flex-1', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel || placeholder}
        className="h-9 w-full rounded-lg border border-border bg-card pl-9 pr-8 text-sm text-foreground transition hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Hapus pencarian" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

// ── States ───────────────────────────────────────────────────────────────────
export function EmptyState({ title, description, icon, action, compact }: { title: string; description?: string; icon?: IconEl; action?: React.ReactNode; compact?: boolean }) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center', compact ? 'gap-1.5 py-8' : 'gap-2 py-12')}>
      <span className="text-muted-foreground" aria-hidden>
        {icon ? React.cloneElement(icon, { className: 'h-5 w-5' }) : <Inbox className="h-5 w-5" />}
      </span>
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="max-w-xs text-xs text-muted-foreground">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Data tidak bisa dimuat', description, onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center ao-tone-red">
      <span className="ao-tone-text" aria-hidden>
        <AlertTriangle className="h-5 w-5" />
      </span>
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="max-w-xs text-xs text-muted-foreground">{description}</p>}
      {onRetry && (
        <button onClick={onRetry} className="ao-focus mt-1 inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-card px-3 text-xs font-semibold text-foreground hover:border-primary/40 hover:text-primary">
          <RefreshCw className="h-3.5 w-3.5" /> Coba lagi
        </button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <span className={cn('block animate-pulse rounded-md bg-muted', className)} />;
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-9 w-9 rounded-xl" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  );
}

// ── ThemeSwitcher (Terang / Gelap / Sistem) ──────────────────────────────────
const MODES: { mode: ThemeMode; label: string; icon: IconEl }[] = [
  { mode: 'light', label: 'Terang', icon: <Sun /> },
  { mode: 'dark', label: 'Gelap', icon: <Moon /> },
  { mode: 'system', label: 'Sistem', icon: <Monitor /> },
];

export function ThemeSwitcher({ compact }: { compact?: boolean }) {
  const { mode, isDark, setMode } = useTheme();
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  const current = mode === 'system' ? <Monitor /> : isDark ? <Moon /> : <Sun />;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Pilih tema tampilan"
        title="Tema tampilan"
        className={cn('ao-focus flex h-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:bg-muted hover:text-foreground', compact ? 'w-10' : 'w-10')}
      >
        {React.cloneElement(current, { className: 'h-[18px] w-[18px]' })}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-40 overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-lg">
          {MODES.map((m) => (
            <button
              key={m.mode}
              role="menuitemradio"
              aria-checked={mode === m.mode}
              onClick={() => { setMode(m.mode); setOpen(false); }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors',
                mode === m.mode ? 'bg-primary/10 font-semibold text-primary dark:text-primary' : 'text-foreground hover:bg-muted',
              )}
            >
              {React.cloneElement(m.icon, { className: 'h-4 w-4' })}
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
