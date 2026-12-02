'use client';

/**
 * Azure Ocean shared building blocks. They only use theme tokens and the
 * ao-* utilities from globals.css, so light/dark stay in step automatically.
 * See docs/AZURE_OCEAN_DESIGN_SYSTEM.md.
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
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="ao-gradient-primary mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:flex">
            {React.cloneElement(icon, { className: 'h-5 w-5' })}
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-[1.375rem] font-bold leading-tight tracking-tight text-foreground sm:text-2xl">{title}</h1>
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
          <div className="flex min-w-[12rem] flex-1 items-start gap-3">
            {icon && (
              <span className={cn('ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl', toneClass[tone])}>
                {React.cloneElement(icon, { className: 'h-[18px] w-[18px]' })}
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="text-[15px] font-semibold leading-snug text-foreground">{title}</h2>}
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
      <span aria-hidden className="ao-tone-watermark pointer-events-none absolute -bottom-3 -right-2">
        {React.cloneElement(icon, { className: 'h-20 w-20' })}
      </span>
      <div className="relative flex items-center gap-3">
        <span className="ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10">
          {React.cloneElement(icon, { className: 'h-5 w-5' })}
        </span>
        <p className="min-w-0 flex-1 line-clamp-2 text-[13px] font-medium leading-snug text-muted-foreground" title={title}>{title}</p>
      </div>
      {loading ? (
        <span className="relative mt-3 block h-7 w-28 animate-pulse rounded-md bg-muted" />
      ) : (
        <p className="relative mt-3 truncate text-lg font-bold leading-tight tabular-nums text-foreground sm:text-xl 2xl:text-2xl" title={typeof value === 'string' ? value : undefined}>{value}</p>
      )}
      {hint && <p className="relative mt-1 truncate text-xs text-muted-foreground">{hint}</p>}
      {footer && <div className="relative mt-3 border-t border-border/70 pt-3 text-xs">{footer}</div>}
    </>
  );
  const cls = cn(
    'ao-stat relative flex min-h-[124px] flex-col overflow-hidden rounded-[18px] p-4 shadow-[var(--ao-shadow-sm)] transition-[box-shadow,border-color] duration-200',
    toneClass[tone],
    href && 'hover:shadow-[var(--ao-shadow-md)] ao-focus',
    className,
  );
  return href ? <Link href={href} className={cls}>{body}</Link> : <div className={cls}>{body}</div>;
}

// ── MiniStat (compact secondary metric) ──────────────────────────────────────
export function MiniStat({ label, value, icon, tone = 'slate', href }: { label: string; value: React.ReactNode; icon: IconEl; tone?: Tone; href?: string }) {
  const body = (
    <>
      <span className={cn('ao-tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', toneClass[tone])}>
        {React.cloneElement(icon, { className: 'h-4 w-4' })}
      </span>
      <div className="min-w-0">
        <p className="truncate text-xs text-muted-foreground" title={label}>{label}</p>
        <p className="truncate text-sm font-semibold tabular-nums text-foreground">{value}</p>
      </div>
    </>
  );
  const cls = 'flex min-w-0 items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors duration-150';
  return href ? <Link href={href} className={cn(cls, 'hover:border-primary/40 ao-focus')}>{body}</Link> : <div className={cls}>{body}</div>;
}

// ── QuickActionCard ──────────────────────────────────────────────────────────
export function QuickActionCard({ label, href, icon, tone = 'blue' }: { label: string; href: string; icon: IconEl; tone?: Tone }) {
  return (
    <Link
      href={href}
      className={cn(
        'ao-focus group flex min-h-[92px] flex-col items-center justify-center gap-2 rounded-2xl border border-border bg-card px-2 py-3 text-center',
        'transition-[border-color,box-shadow] duration-200 hover:border-primary/35 hover:shadow-[var(--ao-shadow-md)]',
        toneClass[tone],
      )}
    >
      <span className="ao-tone-icon flex h-10 w-10 items-center justify-center rounded-xl">
        {React.cloneElement(icon, { className: 'h-5 w-5' })}
      </span>
      <span className="text-xs font-medium leading-tight text-foreground">{label}</span>
    </Link>
  );
}

// ── StatusPill ───────────────────────────────────────────────────────────────
export function StatusPill({ tone = 'emerald', children, dot = true }: { tone?: Tone; children: React.ReactNode; dot?: boolean }) {
  return (
    <span className={cn('ao-tone-icon inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold', toneClass[tone])}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

// ── ActionButton (page/toolbar actions) ──────────────────────────────────────
type ActionVariant = 'primary' | 'outline' | 'success' | 'danger' | 'ghost';
const actionVariant: Record<ActionVariant, string> = {
  primary: 'ao-gradient-primary border-transparent text-white shadow-[0_6px_16px_-8px_rgb(70_95_255/0.6)] hover:brightness-110',
  outline: 'border-border bg-card text-foreground hover:border-primary/40 hover:text-primary',
  success: 'border-emerald-500/40 bg-card text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400',
  danger: 'border-red-500/40 bg-card text-red-700 hover:bg-red-500/10 dark:text-red-400',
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
        'ao-focus inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50',
        size === 'sm' ? 'min-h-8 px-2.5 text-xs' : 'min-h-9 px-3 text-xs sm:text-[13px]',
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
  'h-9 w-full min-w-0 rounded-xl border border-border bg-card px-2.5 text-xs text-foreground transition hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15';

/** Chip (quick filter / segmented option). */
export function Chip({ active, onClick, children, className }: { active?: boolean; onClick?: () => void; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'ao-focus inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors',
        active ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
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
        className="h-9 w-full rounded-xl border border-border bg-card pl-9 pr-8 text-sm text-foreground transition hover:border-primary/40 focus:border-primary focus:outline-none focus:ring-4 focus:ring-primary/15 [&::-webkit-search-cancel-button]:hidden"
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
      <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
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
      <span className="ao-tone-icon flex h-11 w-11 items-center justify-center rounded-2xl">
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
        <div role="menu" className="absolute right-0 top-full z-50 mt-2 w-40 overflow-hidden rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-[0_16px_40px_-16px_rgb(15_23_42/0.35)]">
          {MODES.map((m) => (
            <button
              key={m.mode}
              role="menuitemradio"
              aria-checked={mode === m.mode}
              onClick={() => { setMode(m.mode); setOpen(false); }}
              className={cn(
                'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors',
                mode === m.mode ? 'bg-primary/10 font-semibold text-primary dark:text-[#a5b4fc]' : 'text-foreground hover:bg-muted',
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
