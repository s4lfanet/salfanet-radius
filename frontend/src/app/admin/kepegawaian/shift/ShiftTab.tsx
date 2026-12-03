'use client';

import { useState } from 'react';
import { Plus, Pencil, Trash2, X, Loader2 } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import type { WorkShift, WorkLocation } from '@/types/api/kepegawaian';

const inputCls = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground disabled:opacity-60';
const labelCls = 'text-xs font-semibold text-muted-foreground mb-1 block';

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

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <button onClick={openCreate} className="h-8 px-3 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded-xl transition-colors flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Tambah Shift
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : shifts.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">
          Belum ada shift. Buat shift kantor, pagi, siang, malam, atau Siaga 24 jam untuk teknisi jaga.
        </div>
      ) : (
        <div className="overflow-auto bg-card border border-border rounded-2xl">
          <table className="ao-table w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 font-semibold text-muted-foreground">Shift</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Jam</th>
                <th className="hidden md:table-cell px-4 py-3 font-semibold text-muted-foreground">Aturan absen</th>
                <th className="hidden md:table-cell px-4 py-3 font-semibold text-muted-foreground">Dipakai</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Status</th>
                {canManage && <th className="px-4 py-3 font-semibold text-muted-foreground">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {shifts.map((s) => (
                <tr key={s.id} className="border-b border-border/50">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {s.name}
                    {s.isOnCall && <span className="ml-2 inline-flex px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-600 dark:text-sky-400 text-[10px] font-bold">Siaga 24 jam</span>}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{timeLabel(s)}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-xs text-muted-foreground">
                    Toleransi terlambat {s.lateGraceMinutes} mnt, pulang cepat {s.earlyGraceMinutes} mnt
                    <br />
                    Dibuka {s.checkInOpenMinutes} mnt sebelum shift. {s.requirePhoto ? 'Foto wajib.' : 'Tanpa foto.'}{' '}
                    {s.requireGeofence ? `Radius: ${s.workLocationName || '-'}.` : 'Tanpa radius.'}
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-xs text-muted-foreground">
                    {s.employeeCount} karyawan, {s.rosterCount} jadwal
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(s)}
                      disabled={!canManage}
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold transition ${s.isActive ? 'bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20' : 'bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'} disabled:cursor-default`}
                    >
                      {s.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(s)} title="Edit" aria-label="Edit" className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors">
                          <Pencil className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Edit</span>
                        </button>
                        <button onClick={() => remove(s)} title="Hapus" aria-label="Hapus" className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Hapus</span>
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 bg-slate-950/45 dark:bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setModal(false)}>
          <div className="bg-card rounded-2xl p-6 w-full max-w-md max-h-[90vh] overflow-y-auto space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">{editing ? 'Edit Shift' : 'Tambah Shift'}</h2>
              <button onClick={() => setModal(false)} aria-label="Tutup"><X className="w-5 h-5 text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className={labelCls}>Nama shift</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Contoh: Pagi, Siaga 24 jam" className={inputCls} />
              </div>
              <label className="flex items-start gap-2 text-sm text-foreground">
                <input type="checkbox" className="mt-1" checked={form.isOnCall} onChange={(e) => setForm((f) => ({ ...f, isOnCall: e.target.checked }))} />
                <span>
                  Siaga 24 jam
                  <span className="block text-[11px] text-muted-foreground">Satu absen masuk dan satu absen pulang untuk 24 jam penuh, dihitung dari jam mulai.</span>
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
              <p className="text-[11px] text-muted-foreground -mt-1">Jam selesai lebih kecil dari jam mulai berarti shift berakhir keesokan harinya.</p>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Toleransi terlambat (mnt)</label>
                  <input type="number" min={0} max={240} value={form.lateGraceMinutes} onChange={(e) => setForm((f) => ({ ...f, lateGraceMinutes: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Toleransi pulang cepat (mnt)</label>
                  <input type="number" min={0} max={240} value={form.earlyGraceMinutes} onChange={(e) => setForm((f) => ({ ...f, earlyGraceMinutes: e.target.value }))} className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Absen dibuka sebelum (mnt)</label>
                  <input type="number" min={0} max={720} value={form.checkInOpenMinutes} onChange={(e) => setForm((f) => ({ ...f, checkInOpenMinutes: e.target.value }))} className={inputCls} />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-foreground">
                <input type="checkbox" checked={form.requirePhoto} onChange={(e) => setForm((f) => ({ ...f, requirePhoto: e.target.checked }))} />
                Foto selfie wajib saat absen
              </label>
              <label className="flex items-start gap-2 text-sm text-foreground">
                <input type="checkbox" className="mt-1" checked={form.requireGeofence} onChange={(e) => setForm((f) => ({ ...f, requireGeofence: e.target.checked }))} />
                <span>
                  Absen hanya di dalam radius lokasi kerja
                  <span className="block text-[11px] text-muted-foreground">Cocok untuk karyawan kantor. Teknisi dan kolektor biasanya tanpa radius.</span>
                </span>
              </label>
              <div>
                <label className={labelCls}>Lokasi kerja</label>
                <select value={form.workLocationId} onChange={(e) => setForm((f) => ({ ...f, workLocationId: e.target.value }))} className={inputCls}>
                  <option value="">Tanpa lokasi</option>
                  {locations.map((l) => <option key={l.id} value={l.id}>{l.name} (radius {l.radiusMeters} m)</option>)}
                </select>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setModal(false)} className="flex-1 px-3 py-2 bg-muted text-muted-foreground text-sm font-bold rounded-lg transition">Batal</button>
              <button disabled={saving} onClick={submit} className="flex-1 px-3 py-2 ao-gradient-primary hover:brightness-110 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition">
                {saving ? 'Menyimpan...' : editing ? 'Simpan' : 'Tambah'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
