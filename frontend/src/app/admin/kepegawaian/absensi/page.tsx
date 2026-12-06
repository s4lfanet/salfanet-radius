'use client';

import { useMemo, useState } from 'react';
import { RefreshCw, Loader2, Pencil, Image as ImageIcon, MapPin, Plus } from 'lucide-react';
import { showSuccess, showError } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { PageHeader, Panel, Sheet, StatusPill, StatStrip, Segmented, EmptyState, LoadingBlock, KV, btnPrimary, btnSecondary, btnIcon, inputCls, labelCls, hintCls, textareaCls } from '@/components/kepegawaian/ui';
import {
  ATTENDANCE_FLAG_LABEL,
  ATTENDANCE_STATUS_LABEL,
  EMPLOYEE_TYPE_LABEL,
  type AttendanceListResponse,
  type AttendanceRow,
  type AttendanceStatus,
  type EmployeeType,
  type MissingAttendance,
} from '@/types/api/kepegawaian';

const WIB_MS = 7 * 3600000;
const todayWib = () => new Date(Date.now() + WIB_MS).toISOString().slice(0, 10);
const shiftDay = (d: string, n: number) => new Date(new Date(`${d}T00:00:00Z`).getTime() + n * 86400000).toISOString().slice(0, 10);
/** ISO instant -> 'YYYY-MM-DDTHH:mm' on the Jakarta clock, for datetime-local inputs. */
const toLocalInput = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + WIB_MS).toISOString().slice(0, 16) : '');
/** 'YYYY-MM-DDTHH:mm' read as Jakarta time -> ISO instant. */
const fromLocalInput = (v: string) => (v ? new Date(new Date(`${v}:00Z`).getTime() - WIB_MS).toISOString() : null);
const hhmm = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() + WIB_MS).toISOString().slice(11, 16) : '-');
const dateLabel = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString('id-ID', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' });
const hours = (m: number) => (m ? `${Math.floor(m / 60)}j ${m % 60}m` : '-');

const STATUS_TONE: Record<AttendanceStatus, 'good' | 'warn' | 'info' | 'violet' | 'bad' | 'neutral'> = {
  PRESENT: 'good',
  LATE: 'warn',
  LEAVE: 'info',
  SICK: 'violet',
  ABSENT: 'bad',
  OFF: 'neutral',
};
const STATUSES: AttendanceStatus[] = ['PRESENT', 'LATE', 'LEAVE', 'SICK', 'ABSENT', 'OFF'];

interface Editor {
  mode: 'correct' | 'create';
  id?: string;
  employeeId: string;
  employeeName: string;
  workDate: string;
  status: AttendanceStatus;
  checkIn: string;
  checkOut: string;
  note: string;
}

export default function AbsensiPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission(PERMISSIONS.ATTENDANCE_MANAGE);

  const [from, setFrom] = useState(todayWib());
  const [to, setTo] = useState(todayWib());
  const [type, setType] = useState<'ALL' | EmployeeType>('ALL');
  const [onlyFlagged, setOnlyFlagged] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [saving, setSaving] = useState(false);

  const qs = `from=${from}&to=${to}${type !== 'ALL' ? `&type=${type}` : ''}`;
  const { data, isLoading: loading, error } = useApiQuery<AttendanceListResponse>(`/api/admin/attendance?${qs}`, { staleTime: 15000 });
  const rows = useMemo(
    () => (data?.attendance || []).filter((r) => !onlyFlagged || (r.flags && r.flags.length > 0)),
    [data, onlyFlagged],
  );
  const missing = data?.missing || [];
  const summary = data?.summary || {};

  const invalidate = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/attendance') });

  const openCorrect = (r: AttendanceRow) =>
    setEditor({ mode: 'correct', id: r.id, employeeId: r.employeeId, employeeName: r.employeeName, workDate: r.workDate, status: r.status, checkIn: toLocalInput(r.checkInAt), checkOut: toLocalInput(r.checkOutAt), note: '' });
  const openCreate = (m: MissingAttendance) =>
    setEditor({ mode: 'create', employeeId: m.employeeId, employeeName: m.employeeName, workDate: m.workDate, status: 'ABSENT', checkIn: '', checkOut: '', note: '' });

  const save = async () => {
    if (!editor) return;
    if (!editor.note.trim()) {
      showError('Catatan wajib diisi');
      return;
    }
    setSaving(true);
    try {
      if (editor.mode === 'correct') {
        await apiAdmin(`/api/admin/attendance/${editor.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: editor.status, checkInAt: fromLocalInput(editor.checkIn), checkOutAt: fromLocalInput(editor.checkOut), note: editor.note.trim() }),
        });
        showSuccess('Absensi dikoreksi');
      } else {
        await apiAdmin('/api/admin/attendance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ employeeId: editor.employeeId, workDate: editor.workDate, status: editor.status, note: editor.note.trim() }),
        });
        showSuccess('Absensi dicatat');
      }
      setEditor(null);
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menyimpan absensi');
    } finally {
      setSaving(false);
    }
  };

  const today = todayWib();
  const range: 'today' | 'yesterday' | 'week' | 'custom' =
    from === today && to === today ? 'today'
    : from === shiftDay(today, -1) && to === shiftDay(today, -1) ? 'yesterday'
    : from === shiftDay(today, -6) && to === today ? 'week'
    : 'custom';
  const pickRange = (v: string) => {
    if (v === 'today') { setFrom(today); setTo(today); }
    else if (v === 'yesterday') { setFrom(shiftDay(today, -1)); setTo(shiftDay(today, -1)); }
    else if (v === 'week') { setFrom(shiftDay(today, -6)); setTo(today); }
  };

  const evidence = (r: AttendanceRow) => (
    <div className="flex items-center gap-3">
      {r.employeeFacePhoto && <a href={r.employeeFacePhoto} target="_blank" rel="noreferrer" aria-label="Foto wajah terdaftar" title="Foto wajah terdaftar" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"><ImageIcon className="h-4 w-4" />Terdaftar</a>}
      {r.checkInPhoto && <a href={r.checkInPhoto} target="_blank" rel="noreferrer" aria-label="Foto masuk" title="Foto masuk" className="text-primary hover:opacity-80"><ImageIcon className="h-4 w-4" /></a>}
      {r.checkOutPhoto && <a href={r.checkOutPhoto} target="_blank" rel="noreferrer" aria-label="Foto pulang" className="text-primary hover:opacity-80"><ImageIcon className="h-4 w-4" /></a>}
      {r.checkInLat !== null && r.checkInLng !== null && (
        <a href={`https://www.openstreetmap.org/?mlat=${r.checkInLat}&mlon=${r.checkInLng}#map=18/${r.checkInLat}/${r.checkInLng}`} target="_blank" rel="noreferrer" aria-label="Lokasi masuk" className="text-primary hover:opacity-80"><MapPin className="h-4 w-4" /></a>
      )}
      {r.checkInDistance !== null && <span className="text-xs text-muted-foreground">{r.checkInDistance} m</span>}
    </div>
  );

  const flagList = (r: AttendanceRow) =>
    r.flags && r.flags.length > 0 ? (
      <div className="mt-1.5 flex flex-wrap gap-1">
        {r.flags.map((f) => <span key={f} className="rounded border border-violet-500/30 px-1.5 py-0.5 text-[11px] text-violet-700 dark:text-violet-400">{ATTENDANCE_FLAG_LABEL[f] || f}</span>)}
      </div>
    ) : null;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Absensi"
        description="Rekap absen masuk dan pulang. Penanda hanya untuk ditinjau, tidak ada potongan otomatis."
        actions={
          <button onClick={invalidate} aria-label="Muat ulang" className={btnIcon}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      <div className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-center">
        <Segmented
          label="Rentang cepat"
          value={range}
          onChange={pickRange}
          options={[
            { value: 'today', label: 'Hari ini' },
            { value: 'yesterday', label: 'Kemarin' },
            { value: 'week', label: '7 hari' },
          ] as Array<{ value: 'today' | 'yesterday' | 'week' | 'custom'; label: string }>}
        />
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" className={`${inputCls} sm:w-40`} />
          <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" className={`${inputCls} sm:w-40`} />
        </div>
        <select value={type} onChange={(e) => setType(e.target.value as 'ALL' | EmployeeType)} aria-label="Jenis karyawan" className={`${inputCls} lg:w-44`}>
          <option value="ALL">Semua jenis</option>
          {(['TECHNICIAN', 'COLLECTOR', 'OFFICE'] as EmployeeType[]).map((t) => <option key={t} value={t}>{EMPLOYEE_TYPE_LABEL[t]}</option>)}
        </select>
        <label className="flex h-10 items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} className="h-4 w-4" /> Hanya yang bertanda
        </label>
      </div>

      <StatStrip
        items={[
          { label: 'Hadir', value: summary.PRESENT ?? 0, tone: 'good' },
          { label: 'Terlambat', value: summary.LATE ?? 0, tone: 'warn' },
          { label: 'Izin / sakit', value: (summary.LEAVE || 0) + (summary.SICK || 0), tone: 'info' },
          { label: 'Alpha', value: summary.ABSENT ?? 0, tone: 'bad' },
          { label: 'Libur', value: summary.OFF ?? 0, tone: 'neutral' },
          { label: 'Belum absen', value: summary.NO_RECORD ?? 0, tone: 'warn' },
          { label: 'Bertanda', value: summary.FLAGGED ?? 0, tone: 'violet' },
        ]}
      />

      {error ? (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-400">
          Data absensi gagal dimuat. Periksa rentang tanggal (maksimal 62 hari).
        </div>
      ) : loading ? (
        <LoadingBlock />
      ) : (
        <>
          {rows.length === 0 ? (
            <Panel><EmptyState title="Belum ada catatan absensi" hint="Tidak ada data pada rentang tanggal dan filter ini." /></Panel>
          ) : (
            <>
              {/* Desktop */}
              <Panel className="hidden overflow-x-auto md:block">
                <table className="ao-table w-full text-sm">
                  <thead>
                    <tr className="text-left">
                      <th className="px-4 py-2.5">Karyawan</th>
                      <th className="px-4 py-2.5">Tanggal</th>
                      <th className="px-4 py-2.5">Shift</th>
                      <th className="px-4 py-2.5">Masuk</th>
                      <th className="px-4 py-2.5">Pulang</th>
                      <th className="px-4 py-2.5">Durasi</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Bukti</th>
                      {canManage && <th className="w-12 px-2 py-2.5"><span className="sr-only">Aksi</span></th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((r) => (
                      <tr key={r.id} className="align-top">
                        <td className="px-4 py-3">
                          <div className="font-medium text-foreground">{r.employeeName}</div>
                          <div className="text-xs text-muted-foreground">{EMPLOYEE_TYPE_LABEL[r.employeeType]}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{dateLabel(r.workDate)}</td>
                        <td className="whitespace-nowrap px-4 py-3">{r.shiftName || '-'}</td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                          {hhmm(r.checkInAt)}
                          {r.lateMinutes > 0 && <div className="text-xs text-amber-700 dark:text-amber-400">telat {r.lateMinutes} m</div>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                          {hhmm(r.checkOutAt)}
                          {r.earlyLeaveMinutes > 0 && <div className="text-xs text-amber-700 dark:text-amber-400">awal {r.earlyLeaveMinutes} m</div>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 tabular-nums">{hours(r.workMinutes)}</td>
                        <td className="px-4 py-3">
                          <StatusPill tone={STATUS_TONE[r.status]}>{ATTENDANCE_STATUS_LABEL[r.status]}</StatusPill>
                          {r.source === 'ADMIN' && <div className="mt-1 text-xs text-muted-foreground">dicatat admin</div>}
                          {flagList(r)}
                          {r.note && <div className="mt-1 max-w-[220px] whitespace-pre-line text-xs text-muted-foreground">{r.note}</div>}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">{evidence(r)}</td>
                        {canManage && (
                          <td className="px-2 py-2 text-right">
                            <button onClick={() => openCorrect(r)} aria-label={`Koreksi absensi ${r.employeeName}`} className={btnIcon}><Pencil className="h-4 w-4" /></button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>

              {/* Mobile */}
              <ul className="space-y-2 md:hidden">
                {rows.map((r) => (
                  <li key={r.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium text-foreground">{r.employeeName}</div>
                        <div className="text-xs text-muted-foreground">{dateLabel(r.workDate)} · {r.shiftName || 'Tanpa shift'}</div>
                      </div>
                      <StatusPill tone={STATUS_TONE[r.status]}>{ATTENDANCE_STATUS_LABEL[r.status]}</StatusPill>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-x-3">
                      <KV label="Masuk">{hhmm(r.checkInAt)}</KV>
                      <KV label="Pulang">{hhmm(r.checkOutAt)}</KV>
                      <KV label="Durasi">{hours(r.workMinutes)}</KV>
                    </dl>
                    {(r.lateMinutes > 0 || r.earlyLeaveMinutes > 0) && (
                      <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
                        {r.lateMinutes > 0 && `Telat ${r.lateMinutes} m`}{r.lateMinutes > 0 && r.earlyLeaveMinutes > 0 && ' · '}{r.earlyLeaveMinutes > 0 && `Pulang awal ${r.earlyLeaveMinutes} m`}
                      </p>
                    )}
                    {flagList(r)}
                    {r.source === 'ADMIN' && <p className="mt-1.5 text-xs text-muted-foreground">Dicatat admin</p>}
                    {r.note && <p className="mt-1.5 whitespace-pre-line text-xs text-muted-foreground">{r.note}</p>}
                    <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
                      {evidence(r)}
                      {canManage && (
                        <button onClick={() => openCorrect(r)} className={btnSecondary}><Pencil className="h-4 w-4" /> Koreksi</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {missing.length > 0 && (
            <Panel title={`Terjadwal tetapi belum absen (${missing.length})`}>
              <p className="px-4 pt-3 text-sm text-muted-foreground">Catat izin, sakit, atau alpha agar rekap lengkap. Shift hari ini yang belum selesai juga muncul di sini.</p>
              <ul className="mt-2 divide-y divide-border">
                {missing.map((m) => (
                  <li key={`${m.employeeId}-${m.workDate}`} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-foreground">{m.employeeName}</div>
                      <div className="text-xs text-muted-foreground">{dateLabel(m.workDate)} · {m.shiftName} ({m.shiftTime})</div>
                    </div>
                    {canManage && (
                      <button onClick={() => openCreate(m)} className={`${btnSecondary} shrink-0`}><Plus className="h-4 w-4" /> Catat</button>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}

      <Sheet
        open={!!editor}
        onClose={() => setEditor(null)}
        title={editor?.mode === 'correct' ? 'Koreksi absensi' : 'Catat absensi'}
        subtitle={editor ? `${editor.employeeName} · ${dateLabel(editor.workDate)}` : undefined}
        footer={
          <>
            <button onClick={() => setEditor(null)} className={btnSecondary}>Batal</button>
            <button onClick={save} disabled={saving} className={btnPrimary}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
            </button>
          </>
        }
      >
        {editor && (
          <>
            <div>
              <label className={labelCls}>Status</label>
              <select value={editor.status} onChange={(e) => setEditor({ ...editor, status: e.target.value as AttendanceStatus })} className={inputCls}>
                {STATUSES.map((s) => <option key={s} value={s}>{ATTENDANCE_STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            {editor.mode === 'correct' && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls}>Jam masuk (WIB)</label>
                  <input type="datetime-local" value={editor.checkIn} onChange={(e) => setEditor({ ...editor, checkIn: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Jam pulang (WIB)</label>
                  <input type="datetime-local" value={editor.checkOut} onChange={(e) => setEditor({ ...editor, checkOut: e.target.value })} className={inputCls} />
                </div>
              </div>
            )}
            <div>
              <label className={labelCls}>Catatan (wajib)</label>
              <textarea value={editor.note} onChange={(e) => setEditor({ ...editor, note: e.target.value })} rows={3} placeholder="Alasan koreksi atau keterangan izin" className={textareaCls} />
              <p className={hintCls}>Nilai sebelum koreksi tersimpan di log aktivitas.</p>
            </div>
          </>
        )}
      </Sheet>
    </div>
  );
}
