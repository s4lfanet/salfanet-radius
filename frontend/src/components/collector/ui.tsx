'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';

/*
 * Shared pieces for the collector portal, following
 * src/app/collector/DESIGN.md (the admin app's direction): blue #2563EB as the
 * one accent, 1px-bordered cards without shadows, radius 16 / 12 / pill for
 * status only, and the tinted rounded icon box as the repeated motif.
 */

export type Tone = 'blue' | 'green' | 'amber' | 'red' | 'slate';

// Status shades: -700 on light, -400 on dark (contrast holds on both).
const TONE_TEXT: Record<Tone, string> = {
  blue: 'text-blue-700 dark:text-blue-400',
  green: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  red: 'text-red-700 dark:text-red-400',
  slate: 'text-slate-600 dark:text-slate-300',
};
const TONE_BG: Record<Tone, string> = {
  blue: 'bg-blue-600/10',
  green: 'bg-emerald-600/10',
  amber: 'bg-amber-500/10', // 15% left amber-700 text at 4.47:1, under AA
  red: 'bg-red-600/10',
  slate: 'bg-slate-500/10',
};

export const toneText = (t: Tone) => TONE_TEXT[t];

/** Azure Ocean tone class for each collector tone (see globals.css). */
const AO_TONE: Record<Tone, string> = {
  blue: 'ao-tone-blue',
  green: 'ao-tone-emerald',
  amber: 'ao-tone-amber',
  red: 'ao-tone-red',
  slate: 'ao-tone-slate',
};
export const aoTone = (t: Tone) => AO_TONE[t];

export const ui = {
  card: 'ao-card',
  input:
    'w-full h-[40px] pointer-coarse:h-[44px] rounded-xl border border-border bg-card px-3 text-sm text-foreground placeholder:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/60',
  btnPrimary:
    'inline-flex items-center justify-center gap-2 h-[40px] pointer-coarse:h-[44px] px-4 rounded-xl ao-gradient-primary text-white text-[13px] font-semibold shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] hover:brightness-110 disabled:opacity-50 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
  btnSecondary:
    'inline-flex items-center justify-center gap-2 h-[40px] pointer-coarse:h-[44px] px-4 rounded-xl border border-border bg-card text-foreground text-[13px] font-medium shadow-[var(--ao-shadow-sm)] hover:border-primary/40 hover:text-primary disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
  iconBtn:
    'inline-flex items-center justify-center h-[40px] pointer-coarse:h-[44px] w-[40px] pointer-coarse:w-[44px] rounded-xl border border-border bg-card text-foreground hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
};

/** Segmented filter chip: selected one filled blue, the rest bordered. */
export function chipClass(active: boolean) {
  return cn(
    'shrink-0 h-[40px] px-3.5 rounded-xl text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    active ? 'ao-gradient-primary text-white shadow-[0_6px_14px_-6px_rgb(70_95_255/0.55)]' : 'border border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground',
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {/* The top bar already shows the page title on every screen size. */}
        <h2 className="sr-only">{title}</h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** The motif: a tinted rounded square holding a meaningful icon. */
export function IconBox({ tone = 'blue', children, size = 'md' }: { tone?: Tone; children: ReactNode; size?: 'sm' | 'md' }) {
  return (
    <div className={cn('ao-tone-icon flex shrink-0 items-center justify-center rounded-xl', AO_TONE[tone], size === 'md' ? 'h-[40px] w-[40px]' : 'h-8 w-8')}>
      {children}
    </div>
  );
}

export function StatusPill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={cn('inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold', TONE_BG[tone], TONE_TEXT[tone])}>{children}</span>;
}

/** Customer status as the panel shows it everywhere in the portal. */
export function customerStatus(status: string): { tone: Tone; label: string } {
  if (status === 'active') return { tone: 'green', label: 'Aktif' };
  if (status === 'isolated' || status === 'suspended') return { tone: 'red', label: 'Isolir' };
  if (status === 'stop' || status === 'stopped') return { tone: 'slate', label: 'Berhenti' };
  return { tone: 'slate', label: status };
}

export function LoadingState({ label = 'Memuat data...' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground" role="status">
      <Loader2 className="h-4 w-4 animate-spin" /> {label}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className={cn(ui.card, 'flex flex-col items-center gap-3 p-6 text-center')} role="alert">
      <IconBox tone="red"><AlertTriangle className="h-5 w-5" /></IconBox>
      <div>
        <p className="text-sm font-semibold text-foreground">Data gagal dimuat</p>
        <p className="mt-1 text-sm text-muted-foreground">{message}</p>
      </div>
      {onRetry && (
        <button type="button" onClick={onRetry} className={ui.btnSecondary}>
          <RefreshCw className="h-4 w-4" /> Coba lagi
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className={cn(ui.card, 'flex flex-col items-center gap-3 px-6 py-10 text-center')}>
      <IconBox tone="slate">{icon}</IconBox>
      <div>
        <p className="text-sm font-semibold text-foreground">{title}</p>
        {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}

export const fmtRp = (v: number) => `Rp ${Number(v || 0).toLocaleString('id-ID')}`;
