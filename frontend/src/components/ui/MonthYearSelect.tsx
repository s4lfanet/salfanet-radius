'use client';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

interface Props {
  /** Period as `YYYY-MM`. */
  value: string;
  onChange: (period: string) => void;
  /** How many years ahead of the current year can be picked (default 3). */
  yearsAhead?: number;
  /** How many years back from the current year can be picked (default 5). */
  yearsBack?: number;
  className?: string;
}

const selectCls =
  'ao-focus h-9 rounded-lg border border-border bg-card px-2 text-sm font-semibold text-foreground';

/** Month + year dropdowns, so a period in a later month or year (e.g. Januari 2027) can be picked directly. */
export default function MonthYearSelect({ value, onChange, yearsAhead = 3, yearsBack = 5, className }: Props) {
  const [y, m] = value.split('-').map(Number);
  const nowYear = new Date().getFullYear();
  const from = Math.min(nowYear - yearsBack, y);
  const to = Math.max(nowYear + yearsAhead, y);
  const years: number[] = [];
  for (let i = from; i <= to; i++) years.push(i);
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className={`flex items-center gap-1 ${className ?? ''}`}>
      <select aria-label="Bulan" value={m} onChange={(e) => onChange(`${y}-${pad(Number(e.target.value))}`)} className={selectCls}>
        {MONTHS.map((name, i) => (
          <option key={name} value={i + 1}>{name}</option>
        ))}
      </select>
      <select aria-label="Tahun" value={y} onChange={(e) => onChange(`${Number(e.target.value)}-${pad(m)}`)} className={selectCls}>
        {years.map((yr) => (
          <option key={yr} value={yr}>{yr}</option>
        ))}
      </select>
    </div>
  );
}
