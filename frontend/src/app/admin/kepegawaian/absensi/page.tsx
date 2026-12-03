'use client';

import { useMemo, useState } from 'react';
import { CalendarCheck, RefreshCw, Loader2, X, Pencil, Image as ImageIcon, MapPin, Plus } from 'lucide-react';
import { showSuccess, showError } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import {
  ATTENDANCE_FLAG_LABEL,
  ATTENDANCE_STATUS_LABEL,
  EMPLOYEE_TYPE_LABEL,
  type AttendanceListResponse,
  type AttendanceRow,
  type AttendanceStatus,
  type EmployeeListResponse,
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

const STATUS_TONE: Record<AttendanceStatus, string> = {
  PRESENT: 'bg-emerald-500/10 text-emerald-600',
  LATE: 'bg-amber-500/10 text-amber-600',
  LEAVE: 'bg-sky-500/10 text-sky-600',
  SICK: 'bg-violet-500/10 text-violet-600',
  ABSENT: 'bg-red-500/10 text-red-600',
  OFF: 'bg-muted text-muted-foreground',
};
const STATUSES: AttendanceStatus[] = ['PRESENT', 'LATE', 'LEAVE', 'SICK', 'ABSENT', 'OFF'];

const inputCls = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground';
const labelCls = 'text-xs font-semibold text-muted-foreground mb-1 block';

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
  const { data: empData } = useApiQuery<EmployeeListResponse>('/api/admin/employees', { staleTime: 60000 });
  const rows = useMemo(
    () => (data?.attendance || []).filter((r) => !onlyFlagged || (r.flags && r.flags.length > 0)),
    [data, onlyFlagged],
  );
  const missing = data?.missing || [];
  const summary = data?.summary || {};

  const invalidate = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/attendance') });

  const quick = (label: string, a: string, b: string) => (
    <button
      key={label}
      onClick={() => { setFrom(a); setTo(b); }}
      className={`h-8 px-3 text-xs font-medium rounded-md ${from === a && to === b ? 'ao-gradient-primary text-white' : 'bg-muted text-foreground hover:bg-muted/70'}`}
    >
      {label}
    </button>
  );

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

  const chip = (label: string, n: number | undefined, tone: string) => (
    <div key={label} className={`px-3 py-2 rounded-xl ${tone}`}>
      <div className="text-lg font-bold leading-none">{n ?? 0}</div>
      <div className="text-[11px] mt-1">{label}</div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><CalendarCheck className="h-5 w-5" /></span> Absensi
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">Rekap absen masuk dan pulang. Penanda hanya untuk ditinjau; tidak ada potongan otomatis.</p>
        </div>
        <button onClick={invalidate} aria-label="Muat ulang" className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md flex items-center gap-1.5 self-start">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {quick('Hari ini', todayWib(), todayWib())}
        {quick('Kemarin', shiftDay(todayWib(), -1), shiftDay(todayWib(), -1))}
        {quick('7 hari', shiftDay(todayWib(), -6), todayWib())}
        <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} aria-label="Dari tanggal" className="px-2 py-1.5 bg-card border border-border rounded-lg text-xs text-foreground" />
        <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} aria-label="Sampai tanggal" className="px-2 py-1.5 bg-card border border-border rounded-lg text-xs text-foreground" />
        <select value={type} onChange={(e) => setType(e.target.value as 'ALL' | EmployeeType)} aria-label="Jenis karyawan" className="px-2 py-1.5 bg-card border border-border rounded-lg text-xs text-foreground">
          <option value="ALL">Semua jenis</option>
          {(['TECHNICIAN', 'COLLECTOR', 'OFFICE'] as EmployeeType[]).map((t) => <option key={t} value={t}>{EMPLOYEE_TYPE_LABEL[t]}</option>)}
        </select>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={onlyFlagged} onChange={(e) => setOnlyFlagged(e.target.checked)} /> Hanya yang bertanda
        </label>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2">
        {chip('Hadir', summary.PRESENT, 'bg-emerald-500/10 text-emerald-600')}
        {chip('Terlambat', summary.LATE, 'bg-amber-500/10 text-amber-600')}
        {chip('Izin / sakit', (summary.LEAVE || 0) + (summary.SICK || 0), 'bg-sky-500/10 text-sky-600')}
        {chip('Alpha', summary.ABSENT, 'bg-red-500/10 text-red-600')}
        {chip('Libur', summary.OFF, 'bg-muted text-muted-foreground')}
        {chip('Belum absen', summary.NO_RECORD, 'bg-orange-500/10 text-orange-600')}
        {chip('Bertanda', summary.FLAGGED, 'bg-violet-500/10 text-violet-600')}
      </div>

      {error ? (
        <div className="p-4 rounded-xl bg-red-500/10 text-red-600 text-sm">Data absensi gagal dimuat. Periksa rentang tanggal (maksimal 62 hari).</div>
      ) : loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <>
          <div className="bg-card border border-border rounded-2xl overflow-x-auto">
            <table className="ao-table w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-3 py-2.5">Karyawan</th>
                  <th className="px-3 py-2.5">Tanggal</th>
                  <th className="px-3 py-2.5">Shift</th>
                  <th className="px-3 py-2.5">Masuk</th>
                  <th className="px-3 py-2.5">Pulang</th>
                  <th className="px-3 py-2.5">Durasi</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Bukti</th>
                  {canManage && <th className="px-3 py-2.5">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr><td colSpan={canManage ? 9 : 8} className="px-3 py-10 text-center text-muted-foreground">Belum ada catatan absensi pada rentang ini.</td></tr>
                )}
                {rows.map((r) => (
                  <tr key={r.id} className="border-t border-border align-top">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-foreground">{r.employeeName}</div>
                      <div className="text-[11px] text-muted-foreground">{EMPLOYEE_TYPE_LABEL[r.employeeType]}</div>
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{dateLabel(r.workDate)}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{r.shiftName || '-'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {hhmm(r.checkInAt)}
                      {r.lateMinutes > 0 && <div className="text-[11px] text-amber-600">telat {r.lateMinutes} m</div>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {hhmm(r.checkOutAt)}
                      {r.earlyLeaveMinutes > 0 && <div className="text-[11px] text-amber-600">awal {r.earlyLeaveMinutes} m</div>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{hours(r.workMinutes)}</td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_TONE[r.status]}`}>{ATTENDANCE_STATUS_LABEL[r.status]}</span>
                      {r.source === 'ADMIN' && <div className="text-[11px] text-muted-foreground mt-1">dicatat admin</div>}
                      {r.flags && r.flags.length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {r.flags.map((f) => <span key={f} className="px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-600 text-[10px]">{ATTENDANCE_FLAG_LABEL[f] || f}</span>)}
                        </div>
                      )}
                      {r.note && <div className="text-[11px] text-muted-foreground mt-1 max-w-[220px] whitespace-pre-line">{r.note}</div>}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        {r.checkInPhoto && <a href={r.checkInPhoto} target="_blank" rel="noreferrer" aria-label="Foto masuk" className="text-primary"><ImageIcon className="w-4 h-4" /></a>}
                        {r.checkOutPhoto && <a href={r.checkOutPhoto} target="_blank" rel="noreferrer" aria-label="Foto pulang" className="text-primary"><ImageIcon className="w-4 h-4" /></a>}
                        {r.checkInLat !== null && r.checkInLng !== null && (
                          <a href={`https://www.openstreetmap.org/?mlat=${r.checkInLat}&mlon=${r.checkInLng}#map=18/${r.checkInLat}/${r.checkInLng}`} target="_blank" rel="noreferrer" aria-label="Lokasi masuk" className="text-primary"><MapPin className="w-4 h-4" /></a>
                        )}
                        {r.checkInDistance !== null && <span className="text-[11px] text-muted-foreground">{r.checkInDistance} m</span>}
                      </div>
                    </td>
                    {canManage && (
                      <td className="px-3 py-2.5">
                        <button onClick={() => openCorrect(r)} aria-label="Koreksi absensi" className="p-1.5 rounded-md hover:bg-muted text-muted-foreground"><Pencil className="w-4 h-4" /></button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {missing.length > 0 && (
            <div className="bg-card border border-border rounded-2xl p-4">
              <h2 className="text-sm font-semibold text-foreground mb-1">Terjadwal tetapi belum absen ({missing.length})</h2>
              <p className="text-xs text-muted-foreground mb-3">Catat izin, sakit, atau alpha agar rekap lengkap. Shift hari ini yang belum selesai juga muncul di sini.</p>
              <div className="divide-y divide-border">
                {missing.map((m) => (
                  <div key={`${m.employeeId}-${m.workDate}`} className="py-2 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-foreground truncate">{m.employeeName}</div>
                      <div className="text-[11px] text-muted-foreground">{dateLabel(m.workDate)} · {m.shiftName} ({m.shiftTime})</div>
                    </div>
                    {canManage && (
                      <button onClick={() => openCreate(m)} className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md flex items-center gap-1.5 shrink-0"><Plus className="w-3.5 h-3.5" /> Catat</button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {editor && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">{editor.mode === 'correct' ? 'Koreksi absensi' : 'Catat absensi'}</h2>
                <p className="text-xs text-muted-foreground">{editor.employeeName} · {dateLabel(editor.workDate)}</p>
              </div>
              <button onClick={() => setEditor(null)} aria-label="Tutup" className="p-1 text-muted-foreground"><X className="w-5 h-5" /></button>
            </div>
            <div>
              <label className={labelCls}>Status</label>
              <select value={editor.status} onChange={(e) => setEditor({ ...editor, status: e.target.value as AttendanceStatus })} className={inputCls}>
                {STATUSES.map((s) => <option key={s} value={s}>{ATTENDANCE_STATUS_LABEL[s]}</option>)}
              </select>
            </div>
            {editor.mode === 'correct' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
              <textarea value={editor.note} onChange={(e) => setEditor({ ...editor, note: e.target.value })} rows={3} placeholder="Alasan koreksi atau keterangan izin" className={inputCls} />
              <p className="text-[11px] text-muted-foreground mt-1">Nilai sebelum koreksi tersimpan di log aktivitas.</p>
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setEditor(null)} className="h-9 px-4 bg-muted text-foreground text-sm rounded-lg">Batal</button>
              <button onClick={save} disabled={saving} className="h-9 px-4 ao-gradient-primary text-white text-sm font-medium rounded-xl disabled:opacity-60 flex items-center gap-2">
                {saving && <Loader2 className="w-4 h-4 animate-spin" />} Simpan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
