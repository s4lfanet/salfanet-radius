'use client';

import { CalendarRange, X } from 'lucide-react';

export interface DueRange {
  /** YYYY-MM-DD, kosong = tanpa batas awal */
  from: string;
  /** YYYY-MM-DD, kosong = tanpa batas akhir */
  to: string;
}

export const EMPTY_DUE_RANGE: DueRange = { from: '', to: '' };

/** Query string untuk API daftar pelanggan, mis. "&dueFrom=2026-12-01&dueTo=2026-12-31". */
export function dueRangeQuery(v: DueRange): string {
  const p = new URLSearchParams();
  if (v.from) p.set('dueFrom', v.from);
  if (v.to) p.set('dueTo', v.to);
  const s = p.toString();
  return s ? `&${s}` : '';
}

/**
 * Rentang tanggal jatuh tempo tagihan: dari tanggal sampai tanggal, dipilih
 * sendiri. Daftar hanya memuat pelanggan yang punya tagihan jatuh tempo di
 * rentang itu. Kosongkan salah satu untuk rentang terbuka.
 */
export function DueDateRangeFilter({ value, onChange }: { value: DueRange; onChange: (v: DueRange) => void }) {
  const input = 'h-[40px] pointer-coarse:h-[44px] w-full min-w-0 rounded-xl border border-border bg-card px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-blue-600/60';
  const active = Boolean(value.from || value.to);
  return (
    <div className="mb-4 rounded-xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <CalendarRange className="h-4 w-4" aria-hidden="true" />
          Jatuh tempo tagihan
        </span>
        {active && (
          <button type="button" onClick={() => onChange(EMPTY_DUE_RANGE)} className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Hapus
          </button>
        )}
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="block text-xs text-muted-foreground">
          Dari tanggal
          <input type="date" value={value.from} max={value.to || undefined} onChange={(e) => onChange({ ...value, from: e.target.value })} className={`${input} mt-1`} />
        </label>
        <label className="block text-xs text-muted-foreground">
          Sampai tanggal
          <input type="date" value={value.to} min={value.from || undefined} onChange={(e) => onChange({ ...value, to: e.target.value })} className={`${input} mt-1`} />
        </label>
      </div>
    </div>
  );
}
