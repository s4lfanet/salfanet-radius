'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { showSuccess, showError } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import {
  EMPLOYEE_TYPE_LABEL,
  type EmployeeListResponse,
  type RosterEntry,
  type WorkShift,
} from '@/types/api/kepegawaian';

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const inputCls = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground';
const labelCls = 'text-xs font-semibold text-muted-foreground mb-1 block';

/** Today's date in Asia/Jakarta as YYYY-MM-DD. */
function todayWIB(): string {
  return new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function weekday(date: string): number {
  return new Date(`${date}T00:00:00.000Z`).getUTCDay();
}

export function RosterTab() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission(PERMISSIONS.ATTENDANCE_MANAGE);

  const [from, setFrom] = useState(todayWIB());
  const [span, setSpan] = useState(7);
  const to = addDays(from, span - 1);
  const dates = useMemo(() => Array.from({ length: span }, (_, i) => addDays(from, i)), [from, span]);

  const { data: empData, isLoading: empLoading } = useApiQuery<EmployeeListResponse>('/api/admin/employees', { staleTime: 30000 });
  const { data: shiftData } = useApiQuery<{ shifts?: WorkShift[] }>('/api/admin/shifts', { staleTime: 30000 });
  const { data: rosterData, isLoading: rosterLoading } = useApiQuery<{ roster?: RosterEntry[] }>('/api/admin/shift-roster', {
    params: { from, to },
    staleTime: 15000,
  });

  const employees = (empData?.employees || []).filter((e) => e.isActive);
  const shifts = (shiftData?.shifts || []).filter((s) => s.isActive);
  const shiftById = useMemo(() => new Map((shiftData?.shifts || []).map((s) => [s.id, s])), [shiftData]);
  const cell = useMemo(() => {
    const m = new Map<string, RosterEntry>();
    for (const r of rosterData?.roster || []) m.set(`${r.employeeId}|${r.workDate}`, r);
    return m;
  }, [rosterData]);

  // Assign panel
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [shiftId, setShiftId] = useState('');
  const [applyFrom, setApplyFrom] = useState(from);
  const [applyTo, setApplyTo] = useState(to);
  const [weekdays, setWeekdays] = useState<Set<number>>(new Set([0, 1, 2, 3, 4, 5, 6]));
  const [saving, setSaving] = useState(false);

  const togglePick = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const toggleDay = (d: number) =>
    setWeekdays((p) => {
      const n = new Set(p);
      if (n.has(d)) n.delete(d);
      else n.add(d);
      return n;
    });

  const apply = async () => {
    if (picked.size === 0) {
      showError('Pilih minimal satu karyawan');
      return;
    }
    if (weekdays.size === 0) {
      showError('Pilih minimal satu hari');
      return;
    }
    setSaving(true);
    try {
      const res = await apiAdmin<{ set?: number; cleared?: number }>('/api/admin/shift-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employeeIds: Array.from(picked),
          shiftId: shiftId || null,
          from: applyFrom,
          to: applyTo,
          weekdays: weekdays.size === 7 ? [] : Array.from(weekdays),
        }),
      });
      showSuccess(shiftId ? `${res.set ?? 0} jadwal diatur` : `${res.cleared ?? 0} jadwal dihapus`);
      queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/shift-roster') });
      queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/shifts') });
    } catch (err: any) {
      showError(err?.message || 'Gagal mengatur jadwal');
    } finally {
      setSaving(false);
    }
  };

  const move = (days: number) => {
    const next = addDays(from, days);
    setFrom(next);
    setApplyFrom(next);
    setApplyTo(addDays(next, span - 1));
  };

  const loading = empLoading || rosterLoading;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => move(-span)} aria-label="Sebelumnya" className="h-8 w-8 inline-flex items-center justify-center bg-muted hover:bg-muted/70 rounded-md"><ChevronLeft className="w-4 h-4" /></button>
        <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} aria-label="Mulai dari tanggal" className="px-3 py-1.5 bg-card border border-border rounded-lg text-sm text-foreground" />
        <button onClick={() => move(span)} aria-label="Berikutnya" className="h-8 w-8 inline-flex items-center justify-center bg-muted hover:bg-muted/70 rounded-md"><ChevronRight className="w-4 h-4" /></button>
        <select value={span} onChange={(e) => setSpan(Number(e.target.value))} aria-label="Lama tampilan" className="px-3 py-1.5 bg-card border border-border rounded-lg text-sm text-foreground">
          <option value={7}>7 hari</option>
          <option value={14}>14 hari</option>
          <option value={31}>31 hari</option>
        </select>
        <button onClick={() => { const t = todayWIB(); setFrom(t); setApplyFrom(t); setApplyTo(addDays(t, span - 1)); }} className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md">Hari ini</button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : employees.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">Belum ada karyawan aktif. Tambahkan dulu di halaman Karyawan.</div>
      ) : (
        <div className="overflow-auto bg-card border border-border rounded-2xl">
          <table className="ao-table w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="sticky left-0 bg-card px-3 py-2 font-semibold text-muted-foreground min-w-[9rem]">Karyawan</th>
                {dates.map((d) => (
                  <th key={d} className={`px-2 py-2 font-semibold text-center min-w-[3.5rem] ${weekday(d) === 0 ? 'text-red-600 dark:text-red-400' : 'text-muted-foreground'}`}>
                    <div>{DAY_NAMES[weekday(d)]}</div>
                    <div className="font-normal">{d.slice(8)}/{d.slice(5, 7)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {employees.map((e) => (
                <tr key={e.id} className="border-b border-border/50">
                  <td className="sticky left-0 bg-card px-3 py-2 font-medium text-foreground">
                    {e.name}
                    <div className="text-[10px] text-muted-foreground font-normal">{EMPLOYEE_TYPE_LABEL[e.employeeType]}</div>
                  </td>
                  {dates.map((d) => {
                    const entry = cell.get(`${e.id}|${d}`);
                    const s = entry ? shiftById.get(entry.shiftId) : undefined;
                    return (
                      <td key={d} className="px-1 py-1 text-center">
                        {s ? (
                          <span title={`${s.name} (${s.startTime}-${s.endTime})`} className={`inline-block max-w-[3.5rem] truncate px-1.5 py-0.5 rounded text-[10px] font-bold ${s.isOnCall ? 'bg-sky-500/10 text-sky-600 dark:text-sky-400' : 'bg-primary/10 text-primary'}`}>
                            {s.name}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canManage && employees.length > 0 && (
        <div className="bg-card border border-border rounded-2xl p-4 space-y-4">
          <h2 className="text-sm font-bold text-foreground">Atur jadwal</h2>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className={labelCls + ' mb-0'}>Karyawan ({picked.size} dipilih)</span>
              <div className="flex gap-2 text-xs">
                <button type="button" onClick={() => setPicked(new Set(employees.map((e) => e.id)))} className="text-primary hover:underline">Pilih semua</button>
                <button type="button" onClick={() => setPicked(new Set())} className="text-muted-foreground hover:underline">Kosongkan</button>
              </div>
            </div>
            <div className="max-h-40 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 border border-border rounded-lg p-2">
              {employees.map((e) => (
                <label key={e.id} className="flex items-center gap-2 text-sm text-foreground">
                  <input type="checkbox" checked={picked.has(e.id)} onChange={() => togglePick(e.id)} />
                  {e.name}
                </label>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className={labelCls}>Shift</label>
              <select value={shiftId} onChange={(e) => setShiftId(e.target.value)} className={inputCls}>
                <option value="">Kosongkan jadwal (hapus)</option>
                {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}-{s.endTime})</option>)}
              </select>
            </div>
            <div>
              <label className={labelCls}>Dari tanggal</label>
              <input type="date" value={applyFrom} onChange={(e) => e.target.value && setApplyFrom(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Sampai tanggal</label>
              <input type="date" value={applyTo} onChange={(e) => e.target.value && setApplyTo(e.target.value)} className={inputCls} />
            </div>
          </div>

          <div>
            <span className={labelCls}>Hari</span>
            <div className="flex flex-wrap gap-1.5">
              {DAY_NAMES.map((n, d) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => toggleDay(d)}
                  aria-pressed={weekdays.has(d)}
                  className={`h-8 px-3 rounded-md text-xs font-medium transition-colors ${weekdays.has(d) ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-muted-foreground">Jadwal yang sudah ada pada tanggal itu diganti. Rentang maksimal 62 hari.</p>
            <button disabled={saving} onClick={apply} className="h-9 px-4 ao-gradient-primary hover:brightness-110 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition shrink-0">
              {saving ? 'Menyimpan...' : shiftId ? 'Terapkan jadwal' : 'Hapus jadwal'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
