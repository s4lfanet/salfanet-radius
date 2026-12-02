'use client';
import { useState } from 'react';
import { Plus, Pencil, Trash2, RefreshCw, Package, ToggleLeft, ToggleRight, X } from 'lucide-react';
import { usePermissions } from '@/hooks/usePermissions';
import { useTranslation } from '@/hooks/useTranslation';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { NumberInput } from '@/components/ui/number-input';

interface AddonType {
  id: string;
  name: string;
  description: string | null;
  price: number;
  isRecurring: boolean;
  isActive: boolean;
  createdAt: string;
  _count?: { customerAddons: number };
}

export default function AddonTypesPage() {
  const { hasPermission: _hasPermission, loading: permLoading } = usePermissions();
  const { t: _t } = useTranslation();
  const queryClient = useQueryClient();
  const addonsQueryKey = buildQueryKey('/api/addon-types');
  const { data: addonsData, isLoading: loading, refetch } = useApiQuery<{ addons: AddonType[] }>('/api/addon-types');
  const addons = addonsData?.addons || [];
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<AddonType | null>(null);
  const [form, setForm] = useState({ name: '', description: '', price: '', isRecurring: true });
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', description: '', price: '', isRecurring: true });
    setShowModal(true);
  };

  const openEdit = (addon: AddonType) => {
    setEditing(addon);
    setForm({ name: addon.name, description: addon.description || '', price: String(addon.price), isRecurring: addon.isRecurring });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { await showError('Nama addon wajib diisi'); return; }
    setSaving(true);
    try {
      const body = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        price: parseInt(form.price) || 0,
        isRecurring: form.isRecurring,
      };
      const url = editing ? `/api/addon-types/${editing.id}` : '/api/addon-types';
      const method = editing ? 'PUT' : 'POST';
      await apiAdmin(url, {
        method,
        body: JSON.stringify(body),
      });
      await showSuccess(editing ? 'Addon diperbarui' : 'Addon berhasil dibuat');
      setShowModal(false);
      queryClient.invalidateQueries({ queryKey: addonsQueryKey });
    } catch (err: unknown) { await showError(err instanceof Error ? err.message : String(err)); }
    finally { setSaving(false); }
  };

  const handleToggleActive = async (addon: AddonType) => {
    try {
      await apiAdmin(`/api/addon-types/${addon.id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !addon.isActive }),
      });
      queryClient.invalidateQueries({ queryKey: addonsQueryKey });
    } catch (e: unknown) { await showError((e instanceof Error ? e.message : String(e)) || 'Gagal mengubah status'); }
  };

  const handleDelete = async (addon: AddonType) => {
    const confirmed = await showConfirm(`Hapus layanan "${addon.name}"? Jika masih digunakan pelanggan aktif, addon akan dinonaktifkan.`);
    if (!confirmed) return;
    try {
      const data = await apiAdmin<{ message: string }>(`/api/addon-types/${addon.id}`, { method: 'DELETE' });
      await showSuccess(data.message);
      queryClient.invalidateQueries({ queryKey: addonsQueryKey });
    } catch (err: unknown) { await showError(err instanceof Error ? err.message : String(err)); }
  };

  if (permLoading) return <div className="p-4 sm:p-8 text-center text-muted-foreground">Loading...</div>;

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><Package className="h-5 w-5" /></span>
            Layanan Tambahan
          </h1>
          <p className="text-sm text-muted-foreground mt-1">Kelola jenis layanan add-on (STB, IPTV, dll.) untuk pelanggan</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="p-2 border border-border rounded hover:bg-muted transition" title="Refresh">
            <RefreshCw className="h-4 w-4" />
          </button>
          <button onClick={openCreate} className="inline-flex items-center px-3 py-2 text-sm ao-gradient-primary text-white dark:bg-brand-500 dark:text-card rounded hover:opacity-90 transition">
            <Plus className="h-4 w-4 mr-1" /> Tambah Addon
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="border border-border dark:border-border rounded-lg overflow-hidden">
        {loading ? (
          <div className="p-4 sm:p-8 text-center text-muted-foreground">Memuat...</div>
        ) : addons.length === 0 ? (
          <div className="p-6 sm:p-12 text-center text-muted-foreground">
            <Package className="h-8 w-8 sm:h-10 sm:w-10 mx-auto mb-3 opacity-40" />
            <p>Belum ada layanan tambahan.</p>
            <button onClick={openCreate} className="mt-3 inline-flex items-center px-3 py-2 text-sm ao-gradient-primary text-white dark:bg-brand-500 dark:text-card rounded hover:opacity-90 transition">
              <Plus className="h-4 w-4 mr-1" /> Buat Addon Pertama
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="ao-table w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold text-muted-foreground">Nama Layanan</th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold text-muted-foreground hidden md:table-cell">Keterangan</th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold text-muted-foreground">Harga</th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold text-muted-foreground">Tipe</th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold text-muted-foreground">Status</th>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold text-muted-foreground">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border dark:divide-violet-500/20">
                {addons.map(a => (
                  <tr key={a.id} className={`hover:bg-muted/30 ${!a.isActive ? 'opacity-50' : ''}`}>
                    <td className="px-3 py-2 text-sm font-medium text-foreground dark:text-muted-foreground">{a.name}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground hidden md:table-cell">{a.description || '-'}</td>
                    <td className="px-3 py-2 text-sm font-bold text-primary dark:text-brand-500">Rp {Number(a.price).toLocaleString('id-ID')}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium ${a.isRecurring ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-primary' : 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400'}`}>
                        {a.isRecurring ? 'Bulanan' : 'Sekali'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <button onClick={() => handleToggleActive(a)} className="inline-flex items-center gap-1 text-xs cursor-pointer" style={{ color: a.isActive ? '#10b981' : undefined }}>
                        {a.isActive ? <ToggleRight className="h-4 w-4 text-green-500" /> : <ToggleLeft className="h-4 w-4 text-muted-foreground" />}
                        {a.isActive ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex gap-1 justify-end">
                        <button onClick={() => openEdit(a)} className="p-1.5 text-brand-500 hover:bg-brand-500/10 rounded" title="Edit">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => handleDelete(a)} className="p-1.5 text-destructive hover:bg-destructive/10 rounded" title="Hapus">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Create/Edit */}
      {showModal && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/45 dark:bg-black/60 p-4" onClick={() => setShowModal(false)}>
          <div className="bg-background dark:bg-card border border-border dark:border-border rounded-xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground dark:text-muted-foreground flex items-center gap-2">
                <Package className="h-5 w-5" />
                {editing ? 'Edit Layanan Tambahan' : 'Tambah Layanan Tambahan'}
              </h2>
              <button onClick={() => setShowModal(false)} className="p-1 hover:bg-muted rounded"><X className="h-5 w-5" /></button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1">Nama Layanan <span className="text-destructive">*</span></label>
                <input
                  type="text"
                  placeholder="Mis: Sewa STB, IPTV Premium"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded dark:bg-card dark:border-border"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Keterangan <span className="text-muted-foreground">(opsional)</span></label>
                <input
                  type="text"
                  placeholder="Deskripsi singkat layanan ini"
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded dark:bg-card dark:border-border"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Harga (Rp)</label>
                <NumberInput
                  type="number"
                  min="0"
                  placeholder="0"
                  value={form.price}
                  onChange={e => setForm(f => ({ ...f, price: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-background border border-border rounded dark:bg-card dark:border-border"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Tipe Biaya</label>
                <div className="flex gap-2 mt-1">
                  {[{ val: true, label: 'Bulanan (recurring)' }, { val: false, label: 'Sekali bayar' }].map(opt => (
                    <label key={String(opt.val)} className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-sm border-2 transition ${form.isRecurring === opt.val ? 'border-primary dark:border-brand-500 bg-primary/10 dark:bg-brand-500/10 font-medium text-primary dark:text-brand-500' : 'border-border dark:border-border text-muted-foreground'}`}>
                      <input type="radio" className="hidden" checked={form.isRecurring === opt.val} onChange={() => setForm(f => ({ ...f, isRecurring: opt.val }))} />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex gap-2 mt-5">
              <button onClick={() => setShowModal(false)} className="flex-1 px-4 py-2 text-sm border border-border rounded hover:bg-muted transition">Batal</button>
              <button onClick={handleSave} disabled={saving} className="flex-1 px-4 py-2 text-sm ao-gradient-primary text-white dark:bg-brand-500 dark:text-card rounded hover:opacity-90 transition disabled:opacity-50">
                {saving ? 'Menyimpan...' : editing ? 'Simpan Perubahan' : 'Tambahkan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
