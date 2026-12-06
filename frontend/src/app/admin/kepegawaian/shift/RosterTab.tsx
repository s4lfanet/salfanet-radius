'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { showSuccess, showError } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { Panel, EmptyState, LoadingBlock, btnPrimary, btnSecondary, btnIcon, inputCls, labelCls, hintCls } from '@/components/kepegawaian/ui';
import {
  EMPLOYEE_TYPE_LABEL,
  type EmployeeListResponse,
  type RosterEntry,
  type WorkShift,
} from '@/types/api/kepegawaian';

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <button onClick={() => move(-span)} aria-label="Sebelumnya" className={`${btnIcon} border border-border`}><ChevronLeft className="h-4 w-4" /></button>
        <input type="date" value={from} onChange={(e) => e.target.value && setFrom(e.target.value)} aria-label="Mulai dari tanggal" className={`${inputCls} w-auto flex-1 sm:flex-none`} />
        <button onClick={() => move(span)} aria-label="Berikutnya" className={`${btnIcon} border border-border`}><ChevronRight className="h-4 w-4" /></button>
        <select value={span} onChange={(e) => setSpan(Number(e.target.value))} aria-label="Lama tampilan" className={`${inputCls} w-auto`}>
          <option value={7}>7 hari</option>
          <option value={14}>14 hari</option>
          <option value={31}>31 hari</option>
        </select>
        <button onClick={() => { const t = todayWIB(); setFrom(t); setApplyFrom(t); setApplyTo(addDays(t, span - 1)); }} className={btnSecondary}>Hari ini</button>
      </div>

      {loading ? (
        <LoadingBlock />
      ) : employees.length === 0 ? (
        <Panel><EmptyState title="Belum ada karyawan aktif" hint="Tambahkan dulu di halaman Karyawan." /></Panel>
      ) : (
        <Panel className="overflow-auto">
          <table className="ao-table w-full text-xs">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="sticky left-0 z-10 min-w-[8.5rem] border-r border-border bg-card px-3 py-2.5 font-semibold text-muted-foreground">Karyawan</th>
                {dates.map((d) => (
                  <th key={d} className={`min-w-[3.5rem] px-2 py-2.5 text-center font-semibold ${weekday(d) === 0 ? 'text-red-700 dark:text-red-400' : 'text-muted-foreground'}`}>
                    <div>{DAY_NAMES[weekday(d)]}</div>
                    <div className="font-normal tabular-nums">{d.slice(8)}/{d.slice(5, 7)}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {employees.map((e) => (
                <tr key={e.id}>
                  <td className="sticky left-0 z-10 border-r border-border bg-card px-3 py-2 text-sm font-medium text-foreground">
                    {e.name}
                    <div className="text-xs font-normal text-muted-foreground">{EMPLOYEE_TYPE_LABEL[e.employeeType]}</div>
                  </td>
                  {dates.map((d) => {
                    const entry = cell.get(`${e.id}|${d}`);
                    const s = entry ? shiftById.get(entry.shiftId) : undefined;
                    return (
                      <td key={d} className="px-1 py-1.5 text-center">
                        {s ? (
                          <span title={`${s.name} (${s.startTime}-${s.endTime})`} className={`inline-block max-w-[3.5rem] truncate rounded px-1.5 py-0.5 text-[11px] font-medium ${s.isOnCall ? 'bg-sky-500/10 text-sky-700 dark:text-sky-400' : 'bg-primary/10 text-primary'}`}>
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
        </Panel>
      )}

      {canManage && employees.length > 0 && (
        <Panel title="Atur jadwal">
          <div className="space-y-5 p-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">Karyawan ({picked.size} dipilih)</span>
                <div className="flex gap-3 text-sm">
                  <button type="button" onClick={() => setPicked(new Set(employees.map((e) => e.id)))} className="font-medium text-primary hover:underline">Pilih semua</button>
                  <button type="button" onClick={() => setPicked(new Set())} className="text-muted-foreground hover:underline">Kosongkan</button>
                </div>
              </div>
              <div className="grid max-h-48 grid-cols-1 gap-x-4 overflow-y-auto rounded-lg border border-border p-1 sm:grid-cols-2 lg:grid-cols-3">
                {employees.map((e) => (
                  <label key={e.id} className="flex min-h-10 items-center gap-3 rounded-md px-2 text-sm text-foreground hover:bg-muted/50">
                    <input type="checkbox" className="h-4 w-4" checked={picked.has(e.id)} onChange={() => togglePick(e.id)} />
                    {e.name}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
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
                    className={`h-10 min-w-12 rounded-lg border px-3 text-sm font-medium transition-colors sm:h-9 ${weekdays.has(d) ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-muted-foreground hover:bg-muted'}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className={`${hintCls} mt-0!`}>Jadwal yang sudah ada pada tanggal itu diganti. Rentang maksimal 62 hari.</p>
              <button disabled={saving} onClick={apply} className={`${btnPrimary} shrink-0`}>
                {saving ? 'Menyimpan...' : shiftId ? 'Terapkan jadwal' : 'Hapus jadwal'}
              </button>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
