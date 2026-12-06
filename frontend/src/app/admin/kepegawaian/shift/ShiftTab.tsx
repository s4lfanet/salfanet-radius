'use client';

import { useState } from 'react';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { Panel, Sheet, StatusPill, EmptyState, LoadingBlock, KV, btnPrimary, btnSecondary, btnDanger, btnIcon, inputCls, labelCls, hintCls } from '@/components/kepegawaian/ui';
import type { WorkShift, WorkLocation } from '@/types/api/kepegawaian';

const emptyForm = {
  name: '',
  isOnCall: false,
  startTime: '08:00',
  endTime: '17:00',
  lateGraceMinutes: '15',
  earlyGraceMinutes: '15',
  checkInOpenMinutes: '60',
  requirePhoto: true,
  requireGeofence: false,
  workLocationId: '',
};

export function ShiftTab() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission(PERMISSIONS.ATTENDANCE_MANAGE);

  const { data, isLoading } = useApiQuery<{ shifts?: WorkShift[] }>('/api/admin/shifts', { staleTime: 30000 });
  const { data: locData } = useApiQuery<{ locations?: WorkLocation[] }>('/api/admin/work-locations', { staleTime: 30000 });
  const shifts = data?.shifts || [];
  const locations = (locData?.locations || []).filter((l) => l.isActive);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<WorkShift | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/shifts') });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModal(true);
  };

  const openEdit = (s: WorkShift) => {
    setEditing(s);
    setForm({
      name: s.name,
      isOnCall: s.isOnCall,
      startTime: s.startTime,
      endTime: s.endTime,
      lateGraceMinutes: String(s.lateGraceMinutes),
      earlyGraceMinutes: String(s.earlyGraceMinutes),
      checkInOpenMinutes: String(s.checkInOpenMinutes),
      requirePhoto: s.requirePhoto,
      requireGeofence: s.requireGeofence,
      workLocationId: s.workLocationId || '',
    });
    setModal(true);
  };

  const submit = async () => {
    if (!form.name.trim()) {
      showError('Nama shift wajib diisi');
      return;
    }
    if (form.requireGeofence && !form.workLocationId) {
      showError('Geofence butuh lokasi kerja. Pilih lokasinya.');
      return;
    }
    const body = {
      name: form.name.trim(),
      isOnCall: form.isOnCall,
      startTime: form.startTime,
      endTime: form.isOnCall ? form.startTime : form.endTime,
      lateGraceMinutes: Number(form.lateGraceMinutes),
      earlyGraceMinutes: Number(form.earlyGraceMinutes),
      checkInOpenMinutes: Number(form.checkInOpenMinutes),
      requirePhoto: form.requirePhoto,
      requireGeofence: form.requireGeofence,
      workLocationId: form.workLocationId || null,
    };
    setSaving(true);
    try {
      await apiAdmin(editing ? `/api/admin/shifts/${editing.id}` : '/api/admin/shifts', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      showSuccess(editing ? 'Shift diperbarui' : 'Shift dibuat');
      setModal(false);
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menyimpan shift');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s: WorkShift) => {
    if (!canManage) return;
    try {
      await apiAdmin(`/api/admin/shifts/${s.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !s.isActive }),
      });
      showSuccess(s.isActive ? 'Shift dinonaktifkan' : 'Shift diaktifkan');
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal mengubah status shift');
    }
  };

  const remove = async (s: WorkShift) => {
    const ok = await showConfirm(`Hapus shift "${s.name}"? Shift yang sudah dipakai tidak bisa dihapus, hanya dinonaktifkan.`, 'Hapus Shift');
    if (!ok) return;
    try {
      await apiAdmin(`/api/admin/shifts/${s.id}`, { method: 'DELETE' });
      showSuccess('Shift dihapus');
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menghapus shift');
    }
  };

  const timeLabel = (s: WorkShift) =>
    s.isOnCall ? `24 jam, mulai ${s.startTime}` : `${s.startTime} - ${s.endTime}${s.crossesMidnight ? ' (hari berikutnya)' : ''}`;

  const statusBtn = (s: WorkShift) => (
    <button onClick={() => toggleActive(s)} disabled={!canManage} title={canManage ? (s.isActive ? 'Nonaktifkan' : 'Aktifkan') : undefined} className="-mx-1 rounded-md px-1 py-0.5 hover:bg-muted disabled:pointer-events-none">
      <StatusPill tone={s.isActive ? 'good' : 'neutral'}>{s.isActive ? 'Aktif' : 'Nonaktif'}</StatusPill>
    </button>
  );
  const rule = (s: WorkShift) =>
    `Toleransi terlambat ${s.lateGraceMinutes} mnt, pulang cepat ${s.earlyGraceMinutes} mnt. Dibuka ${s.checkInOpenMinutes} mnt sebelum shift. ${s.requirePhoto ? 'Foto wajib.' : 'Tanpa foto.'} ${s.workLocationName ? `Radius: ${s.workLocationName}${s.workLocationRadius ? ` (${s.workLocationRadius} m)` : ''}.` : 'Tanpa lokasi kerja, absen tidak dibatasi radius.'}`;

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <button onClick={openCreate} className={btnPrimary}><Plus className="h-4 w-4" /> Tambah shift</button>
        </div>
      )}

      {isLoading ? (
        <LoadingBlock />
      ) : shifts.length === 0 ? (
        <Panel><EmptyState title="Belum ada shift" hint="Buat shift kantor, pagi, siang, malam, atau Siaga 24 jam untuk teknisi jaga." /></Panel>
      ) : (
        <>
          <Panel className="hidden overflow-x-auto md:block">
            <table className="ao-table w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="px-4 py-2.5">Shift</th>
                  <th className="px-4 py-2.5">Jam</th>
                  <th className="px-4 py-2.5">Aturan absen</th>
                  <th className="px-4 py-2.5">Dipakai</th>
                  <th className="px-4 py-2.5">Status</th>
                  {canManage && <th className="w-24 px-2 py-2.5"><span className="sr-only">Aksi</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {shifts.map((s) => (
                  <tr key={s.id} className="align-top">
                    <td className="px-4 py-3 font-medium text-foreground">
                      {s.name}
                      {s.isOnCall && <div className="mt-0.5 text-xs font-normal text-sky-700 dark:text-sky-400">Siaga 24 jam</div>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{timeLabel(s)}</td>
                    <td className="max-w-xs px-4 py-3 text-xs text-muted-foreground">{rule(s)}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{s.employeeCount} karyawan, {s.rosterCount} jadwal</td>
                    <td className="px-4 py-3">{statusBtn(s)}</td>
                    {canManage && (
                      <td className="px-2 py-2">
                        <div className="flex justify-end">
                          <button onClick={() => openEdit(s)} aria-label={`Edit ${s.name}`} className={btnIcon}><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => remove(s)} aria-label={`Hapus ${s.name}`} className={`${btnIcon} hover:text-red-600!`}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <ul className="space-y-2 md:hidden">
            {shifts.map((s) => (
              <li key={s.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">{s.name}</div>
                    <div className="text-xs text-muted-foreground">{timeLabel(s)}</div>
                  </div>
                  {statusBtn(s)}
                </div>
                {s.isOnCall && <p className="mt-1 text-xs text-sky-700 dark:text-sky-400">Siaga 24 jam</p>}
                <dl className="mt-3 grid grid-cols-2 gap-x-4">
                  <KV label="Karyawan">{s.employeeCount}</KV>
                  <KV label="Jadwal">{s.rosterCount}</KV>
                </dl>
                <p className="mt-2 text-xs text-muted-foreground">{rule(s)}</p>
                {canManage && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button onClick={() => openEdit(s)} className={btnSecondary}><Pencil className="h-4 w-4" /> Edit</button>
                    <button onClick={() => remove(s)} className={btnDanger}><Trash2 className="h-4 w-4" /> Hapus</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <Sheet
        open={modal}
        onClose={() => setModal(false)}
        title={editing ? 'Edit shift' : 'Tambah shift'}
        footer={
          <>
            <button onClick={() => setModal(false)} className={btnSecondary}>Batal</button>
            <button disabled={saving} onClick={submit} className={btnPrimary}>{saving ? 'Menyimpan...' : editing ? 'Simpan' : 'Tambah'}</button>
          </>
        }
      >
        <div>
          <label className={labelCls}>Nama shift</label>
          <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Contoh: Pagi, Siaga 24 jam" className={inputCls} />
        </div>
        <label className="flex items-start gap-3 rounded-lg border border-border p-3 text-sm text-foreground">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.isOnCall} onChange={(e) => setForm((f) => ({ ...f, isOnCall: e.target.checked }))} />
          <span>
            Siaga 24 jam
            <span className="mt-0.5 block text-xs text-muted-foreground">Satu absen masuk dan satu absen pulang untuk 24 jam penuh, dihitung dari jam mulai.</span>
          </span>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Jam mulai</label>
            <input type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Jam selesai</label>
            <input type="time" value={form.isOnCall ? form.startTime : form.endTime} disabled={form.isOnCall} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} className={inputCls} />
          </div>
        </div>
        <p className={`${hintCls} -mt-2`}>Jam selesai lebih kecil dari jam mulai berarti shift berakhir keesokan harinya.</p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className={labelCls}>Toleransi terlambat (mnt)</label>
            <input type="number" inputMode="numeric" min={0} max={240} value={form.lateGraceMinutes} onChange={(e) => setForm((f) => ({ ...f, lateGraceMinutes: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Toleransi pulang cepat (mnt)</label>
            <input type="number" inputMode="numeric" min={0} max={240} value={form.earlyGraceMinutes} onChange={(e) => setForm((f) => ({ ...f, earlyGraceMinutes: e.target.value }))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Absen dibuka sebelum (mnt)</label>
            <input type="number" inputMode="numeric" min={0} max={720} value={form.checkInOpenMinutes} onChange={(e) => setForm((f) => ({ ...f, checkInOpenMinutes: e.target.value }))} className={inputCls} />
          </div>
        </div>
        <label className="flex items-center gap-3 text-sm text-foreground">
          <input type="checkbox" className="h-4 w-4" checked={form.requirePhoto} onChange={(e) => setForm((f) => ({ ...f, requirePhoto: e.target.checked }))} />
          Foto selfie wajib saat absen
        </label>
        <label className="flex items-start gap-3 text-sm text-foreground">
          <input type="checkbox" className="mt-0.5 h-4 w-4" checked={form.requireGeofence} onChange={(e) => setForm((f) => ({ ...f, requireGeofence: e.target.checked }))} />
          <span>
            Absen hanya di dalam radius lokasi kerja
            <span className="mt-0.5 block text-xs text-muted-foreground">Radius selalu berlaku untuk semua karyawan selama shift punya lokasi kerja.</span>
          </span>
        </label>
        <div>
          <label className={labelCls}>Lokasi kerja</label>
          <select value={form.workLocationId} onChange={(e) => setForm((f) => ({ ...f, workLocationId: e.target.value }))} className={inputCls}>
            <option value="">Tanpa lokasi</option>
            {locations.map((l) => <option key={l.id} value={l.id}>{l.name} (radius {l.radiusMeters} m)</option>)}
          </select>
          <p className={hintCls}>Tanpa lokasi kerja, absen tidak dibatasi radius. Pilih lokasi agar karyawan hanya bisa absen di dalam radiusnya.</p>
        </div>
      </Sheet>
    </div>
  );
}
