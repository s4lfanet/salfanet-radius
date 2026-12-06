'use client';

import { useState } from 'react';
import { Plus, Pencil, Trash2, Loader2, MapPin } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { Panel, Sheet, StatusPill, EmptyState, LoadingBlock, KV, btnPrimary, btnSecondary, btnDanger, btnIcon, inputCls, labelCls, hintCls } from '@/components/kepegawaian/ui';
import type { WorkLocation } from '@/types/api/kepegawaian';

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

  const statusBtn = (l: WorkLocation) => (
    <button onClick={() => toggleActive(l)} disabled={!canManage} title={canManage ? (l.isActive ? 'Nonaktifkan' : 'Aktifkan') : undefined} className="-mx-1 rounded-md px-1 py-0.5 hover:bg-muted disabled:pointer-events-none">
      <StatusPill tone={l.isActive ? 'good' : 'neutral'}>{l.isActive ? 'Aktif' : 'Nonaktif'}</StatusPill>
    </button>
  );
  const coord = (l: WorkLocation) => (
    <a
      href={`https://www.openstreetmap.org/?mlat=${l.latitude}&mlon=${l.longitude}#map=18/${l.latitude}/${l.longitude}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-primary hover:underline tabular-nums"
    >
      {l.latitude.toFixed(5)}, {l.longitude.toFixed(5)}
    </a>
  );

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="flex justify-end">
          <button onClick={openCreate} className={btnPrimary}><Plus className="h-4 w-4" /> Tambah lokasi</button>
        </div>
      )}

      {isLoading ? (
        <LoadingBlock />
      ) : locations.length === 0 ? (
        <Panel><EmptyState title="Belum ada lokasi kerja" hint="Tambahkan titik kantor bila absen karyawan kantor perlu dibatasi radius." /></Panel>
      ) : (
        <>
          <Panel className="hidden overflow-x-auto md:block">
            <table className="ao-table w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="px-4 py-2.5">Lokasi</th>
                  <th className="px-4 py-2.5">Koordinat</th>
                  <th className="px-4 py-2.5">Radius</th>
                  <th className="px-4 py-2.5">Dipakai</th>
                  <th className="px-4 py-2.5">Status</th>
                  {canManage && <th className="w-24 px-2 py-2.5"><span className="sr-only">Aksi</span></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {locations.map((l) => (
                  <tr key={l.id}>
                    <td className="px-4 py-3 font-medium text-foreground">{l.name}</td>
                    <td className="px-4 py-3">{coord(l)}</td>
                    <td className="px-4 py-3 text-muted-foreground tabular-nums">{l.radiusMeters} m</td>
                    <td className="px-4 py-3 text-muted-foreground">{l.shiftCount} shift</td>
                    <td className="px-4 py-3">{statusBtn(l)}</td>
                    {canManage && (
                      <td className="px-2 py-2">
                        <div className="flex justify-end">
                          <button onClick={() => openEdit(l)} aria-label={`Edit ${l.name}`} className={btnIcon}><Pencil className="h-4 w-4" /></button>
                          <button onClick={() => remove(l)} aria-label={`Hapus ${l.name}`} className={`${btnIcon} hover:text-red-600!`}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <ul className="space-y-2 md:hidden">
            {locations.map((l) => (
              <li key={l.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 truncate font-medium text-foreground">{l.name}</div>
                  {statusBtn(l)}
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                  <KV label="Koordinat">{coord(l)}</KV>
                  <KV label="Radius">{l.radiusMeters} m</KV>
                  <KV label="Dipakai">{l.shiftCount} shift</KV>
                </dl>
                {canManage && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button onClick={() => openEdit(l)} className={btnSecondary}><Pencil className="h-4 w-4" /> Edit</button>
                    <button onClick={() => remove(l)} className={btnDanger}><Trash2 className="h-4 w-4" /> Hapus</button>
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
        title={editing ? 'Edit lokasi' : 'Tambah lokasi'}
        footer={
          <>
            <button onClick={() => setModal(false)} className={btnSecondary}>Batal</button>
            <button disabled={saving} onClick={submit} className={btnPrimary}>{saving ? 'Menyimpan...' : editing ? 'Simpan' : 'Tambah'}</button>
          </>
        }
      >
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
        <button type="button" onClick={useMyLocation} disabled={locating} className={btnSecondary}>
          {locating ? <Loader2 className="h-4 w-4 animate-spin" /> : <MapPin className="h-4 w-4" />} Pakai lokasi saya sekarang
        </button>
        <div>
          <label className={labelCls}>Radius (meter)</label>
          <input type="number" inputMode="numeric" min={10} max={5000} value={form.radiusMeters} onChange={(e) => setForm((f) => ({ ...f, radiusMeters: e.target.value }))} className={inputCls} />
          <p className={hintCls}>Antara 10 dan 5000 meter. Beri ruang untuk akurasi GPS di dalam gedung.</p>
        </div>
      </Sheet>
    </div>
  );
}
