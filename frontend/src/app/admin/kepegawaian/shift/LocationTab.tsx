'use client';

import { useState } from 'react';
import { Plus, Pencil, Trash2, X, Loader2, MapPin } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import type { WorkLocation } from '@/types/api/kepegawaian';

const inputCls = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground disabled:opacity-60';
const labelCls = 'text-xs font-semibold text-muted-foreground mb-1 block';
const emptyForm = { name: '', latitude: '', longitude: '', radiusMeters: '100' };

export function LocationTab() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission(PERMISSIONS.ATTENDANCE_MANAGE);

  const { data, isLoading } = useApiQuery<{ locations?: WorkLocation[] }>('/api/admin/work-locations', { staleTime: 30000 });
  const locations = data?.locations || [];

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<WorkLocation | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/work-locations') });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModal(true);
  };

  const openEdit = (l: WorkLocation) => {
    setEditing(l);
    setForm({ name: l.name, latitude: String(l.latitude), longitude: String(l.longitude), radiusMeters: String(l.radiusMeters) });
    setModal(true);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      showError('Peramban ini tidak mendukung lokasi');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocating(false);
      },
      () => {
        showError('Lokasi tidak bisa dibaca. Izinkan akses lokasi di peramban, atau isi koordinat manual.');
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const submit = async () => {
    if (!form.name.trim()) {
      showError('Nama lokasi wajib diisi');
      return;
    }
    const lat = Number(form.latitude);
    const lng = Number(form.longitude);
    if (form.latitude.trim() === '' || form.longitude.trim() === '' || !Number.isFinite(lat) || !Number.isFinite(lng)) {
      showError('Koordinat wajib diisi dengan angka');
      return;
    }
    setSaving(true);
    try {
      await apiAdmin(editing ? `/api/admin/work-locations/${editing.id}` : '/api/admin/work-locations', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: form.name.trim(), latitude: lat, longitude: lng, radiusMeters: Number(form.radiusMeters) }),
      });
      showSuccess(editing ? 'Lokasi diperbarui' : 'Lokasi dibuat');
      setModal(false);
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menyimpan lokasi');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (l: WorkLocation) => {
    if (!canManage) return;
    try {
      await apiAdmin(`/api/admin/work-locations/${l.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !l.isActive }),
      });
      showSuccess(l.isActive ? 'Lokasi dinonaktifkan' : 'Lokasi diaktifkan');
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal mengubah status lokasi');
    }
  };

  const remove = async (l: WorkLocation) => {
    const ok = await showConfirm(`Hapus lokasi "${l.name}"? Lokasi yang dipakai shift tidak bisa dihapus, hanya dinonaktifkan.`, 'Hapus Lokasi');
    if (!ok) return;
    try {
      await apiAdmin(`/api/admin/work-locations/${l.id}`, { method: 'DELETE' });
      showSuccess('Lokasi dihapus');
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menghapus lokasi');
    }
  };

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <button onClick={openCreate} className="h-8 px-3 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded-xl transition-colors flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Tambah Lokasi
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : locations.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">
          <MapPin className="w-10 h-10 mx-auto mb-2 opacity-30" />
          Belum ada lokasi kerja. Tambahkan titik kantor bila absen karyawan kantor perlu dibatasi radius.
        </div>
      ) : (
        <div className="overflow-auto bg-card border border-border rounded-2xl">
          <table className="ao-table w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 font-semibold text-muted-foreground">Lokasi</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Koordinat</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Radius</th>
                <th className="hidden md:table-cell px-4 py-3 font-semibold text-muted-foreground">Dipakai</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Status</th>
                {canManage && <th className="px-4 py-3 font-semibold text-muted-foreground">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {locations.map((l) => (
                <tr key={l.id} className="border-b border-border/50">
                  <td className="px-4 py-3 font-medium text-foreground">{l.name}</td>
                  <td className="px-4 py-3 text-xs">
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=18/${l.latitude}/${l.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline"
                    >
                      {l.latitude.toFixed(5)}, {l.longitude.toFixed(5)}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{l.radiusMeters} m</td>
                  <td className="hidden md:table-cell px-4 py-3 text-xs text-muted-foreground">{l.shiftCount} shift</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(l)}
                      disabled={!canManage}
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold transition ${l.isActive ? 'bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20' : 'bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'} disabled:cursor-default`}
                    >
                      {l.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEdit(l)} title="Edit" aria-label="Edit" className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors">
                          <Pencil className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Edit</span>
                        </button>
                        <button onClick={() => remove(l)} title="Hapus" aria-label="Hapus" className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors">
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
          <div className="bg-card rounded-2xl p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">{editing ? 'Edit Lokasi' : 'Tambah Lokasi'}</h2>
              <button onClick={() => setModal(false)} aria-label="Tutup"><X className="w-5 h-5 text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className={labelCls}>Nama lokasi</label>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Contoh: Kantor pusat" className={inputCls} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Latitude</label>
                  <input inputMode="decimal" value={form.latitude} onChange={(e) => setForm((f) => ({ ...f, latitude: e.target.value }))} placeholder="-6.200000" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Longitude</label>
                  <input inputMode="decimal" value={form.longitude} onChange={(e) => setForm((f) => ({ ...f, longitude: e.target.value }))} placeholder="106.816666" className={inputCls} />
                </div>
              </div>
              <button type="button" onClick={useMyLocation} disabled={locating} className="inline-flex items-center gap-1.5 h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md transition-colors disabled:opacity-60">
                {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MapPin className="w-3.5 h-3.5" />} Pakai lokasi saya sekarang
              </button>
              <div>
                <label className={labelCls}>Radius (meter)</label>
                <input type="number" min={10} max={5000} value={form.radiusMeters} onChange={(e) => setForm((f) => ({ ...f, radiusMeters: e.target.value }))} className={inputCls} />
                <p className="text-[11px] text-muted-foreground mt-1">Antara 10 dan 5000 meter. Beri ruang untuk akurasi GPS di dalam gedung.</p>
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
