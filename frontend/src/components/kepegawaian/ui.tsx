'use client';

import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Loader2, X } from 'lucide-react';

/**
 * Blok bangun bersama untuk halaman Kepegawaian.
 * Sengaja polos: permukaan netral, garis tipis, satu warna aksen hanya untuk aksi utama dan status.
 */

export const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(' ');

export const inputCls =
  'h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60';
export const textareaCls =
  'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring disabled:opacity-60';
export const labelCls = 'mb-1.5 block text-xs font-medium text-muted-foreground';
export const hintCls = 'mt-1.5 text-xs text-muted-foreground';

const btnBase =
  'inline-flex h-10 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 sm:h-9';
export const btnPrimary = `${btnBase} bg-primary text-primary-foreground hover:bg-primary/90`;
export const btnSecondary = `${btnBase} border border-border bg-card text-foreground hover:bg-muted`;
export const btnGhost = `${btnBase} text-muted-foreground hover:bg-muted hover:text-foreground`;
export const btnDanger = `${btnBase} border border-red-500/40 text-red-600 hover:bg-red-500/10 dark:text-red-400`;
export const btnIcon =
  'inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:h-9 sm:w-9';

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ children, className, title, action }: { children: React.ReactNode; className?: string; title?: string; action?: React.ReactNode }) {
  return (
    <section className={cx('rounded-xl border border-border bg-card', className)}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          {title && <h2 className="text-sm font-semibold text-foreground">{title}</h2>}
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

type Tone = 'neutral' | 'good' | 'warn' | 'bad' | 'info' | 'violet';
const TONE: Record<Tone, { text: string; dot: string }> = {
  neutral: { text: 'text-muted-foreground', dot: 'bg-slate-400' },
  good: { text: 'text-emerald-700 dark:text-emerald-400', dot: 'bg-emerald-500' },
  warn: { text: 'text-amber-700 dark:text-amber-400', dot: 'bg-amber-500' },
  bad: { text: 'text-red-700 dark:text-red-400', dot: 'bg-red-500' },
  info: { text: 'text-sky-700 dark:text-sky-400', dot: 'bg-sky-500' },
  violet: { text: 'text-violet-700 dark:text-violet-400', dot: 'bg-violet-500' },
};

/** Status ditandai titik dan teks, bukan hanya warna. */
export function StatusPill({ tone = 'neutral', children }: { tone?: Tone; children: React.ReactNode }) {
  const t = TONE[tone];
  return (
    <span className={cx('inline-flex items-center gap-1.5 text-xs font-medium', t.text)}>
      <span aria-hidden className={cx('h-1.5 w-1.5 rounded-full', t.dot)} />
      {children}
    </span>
  );
}

/** Ringkasan angka dalam satu panel berpetak, bukan deretan kartu berwarna. */
export function StatStrip({ items, className }: { items: Array<{ label: string; value: React.ReactNode; tone?: Tone }>; className?: string }) {
  return (
    <dl className={cx('grid grid-cols-2 overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4 lg:grid-cols-[repeat(var(--cols),minmax(0,1fr))]', 'gap-px', className)} style={{ ['--cols' as string]: items.length }}>
      {items.map((it) => (
        <div key={it.label} className="bg-card px-4 py-3">
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {it.tone && <span aria-hidden className={cx('h-1.5 w-1.5 rounded-full', TONE[it.tone].dot)} />}
            {it.label}
          </dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums text-foreground">{it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Pilihan satu dari beberapa (rentang cepat, filter jenis). */
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: Array<{ value: T; label: string }>; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-9 rounded-md px-3 text-sm font-medium transition-colors sm:h-8',
            value === o.value ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      {hint && <p className="mt-1 max-w-md text-sm text-muted-foreground">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function LoadingBlock() {
  return (
    <div className="flex items-center justify-center py-16" role="status" aria-label="Memuat">
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );
}

/**
 * Formulir/dialog. Di layar sempit tampil sebagai lembar dari bawah dengan footer menempel,
 * di desktop sebagai dialog di tengah.
 */
export function Sheet({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  width = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: 'md' | 'lg';
}) {
  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[9998] bg-slate-950/50 backdrop-blur-[2px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cx(
            'fixed z-[9999] flex flex-col border border-border bg-card shadow-xl focus:outline-none',
            'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-2xl',
            'sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[88vh] sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-xl',
            width === 'lg' ? 'sm:max-w-2xl' : 'sm:max-w-md',
          )}
        >
          <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="text-base font-semibold text-foreground">{title}</Dialog.Title>
              {subtitle && <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>}
            </div>
            <Dialog.Close className={btnIcon} aria-label="Tutup">
              <X className="h-5 w-5" />
            </Dialog.Close>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">{children}</div>
          {footer && (
            <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">{footer}</div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Kolom kecil berlabel untuk daftar kartu di layar sempit. */
export function KV({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate text-sm text-foreground">{children}</dd>
    </div>
  );
}
