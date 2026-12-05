'use client';

import { useState } from 'react';
import { Wrench, Search, RefreshCw, Loader2, Plus, X, Phone, Mail, Pencil, Trash2 } from 'lucide-react';
import { formatWIB } from '@/lib/timezone';
import { LoginLinks } from '@/components/admin/LoginLinks';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';

interface Technician {
  id: string;
  name: string;
  username: string | null;
  hasPassword: boolean;
  phoneNumber: string;
  email: string | null;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  areas?: { id: string; name: string }[];
}

interface AreaOption { id: string; name: string; isActive?: boolean }

const emptyForm = { name: '', username: '', password: '', phoneNumber: '', email: '' };

export default function AdminTechniciansPage() {
  const queryClient = useQueryClient();
  const { data, isLoading: loading } = useApiQuery<{ technicians?: Technician[] }>('/api/admin/technicians', { staleTime: 30000 });
  const technicians = data?.technicians || [];
  const { data: areasData } = useApiQuery<{ areas?: AreaOption[] } | AreaOption[]>('/api/pppoe/areas', { staleTime: 5 * 60 * 1000 });
  const allAreas: AreaOption[] = (Array.isArray(areasData) ? areasData : areasData?.areas || []).filter((a) => a.isActive !== false);
  const [areaIds, setAreaIds] = useState<string[]>([]);
  const toggleArea = (id: string) => setAreaIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Technician | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/technicians') });

  const filtered = technicians.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    (t.username || '').toLowerCase().includes(search.toLowerCase()) ||
    t.phoneNumber.includes(search)
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setAreaIds([]);
    setShowCreate(true);
  };

  const openEdit = (t: Technician) => {
    setEditing(t);
    setForm({ name: t.name, username: t.username || '', password: '', phoneNumber: t.phoneNumber, email: t.email || '' });
    setAreaIds((t.areas || []).map((a) => a.id));
    setShowCreate(true);
  };

  const saveAreas = (id: string) =>
    apiAdmin(`/api/admin/technicians/${id}/areas`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ areaIds }),
    });

  const submit = async () => {
    if (!form.name.trim() || !form.username.trim() || (!editing && !form.phoneNumber.trim())) {
      showError('Nama, username, dan nomor telepon wajib diisi');
      return;
    }
    // Technicians from before sign-in by username have no password yet.
    if ((!editing || !editing.hasPassword) && !form.password) {
      showError('Password wajib diisi');
      return;
    }
    if (form.password && form.password.length < 6) {
      showError('Password minimal 6 karakter');
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await apiAdmin(`/api/admin/technicians/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim() || null,
            ...(editing.username ? {} : { username: form.username.trim() }),
            ...(form.password ? { password: form.password } : {}),
          }),
        });
        await saveAreas(editing.id);
        showSuccess('Data teknisi berhasil diperbarui');
      } else {
        const created = await apiAdmin<{ technician?: { id: string } }>('/api/admin/technicians', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: form.name.trim(),
            phoneNumber: form.phoneNumber.trim(),
            email: form.email.trim() || undefined,
            username: form.username.trim(),
            password: form.password,
          }),
        });
        if (created?.technician?.id && areaIds.length > 0) await saveAreas(created.technician.id);
        showSuccess('Teknisi berhasil didaftarkan');
      }
      setShowCreate(false);
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menyimpan data teknisi');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (t: Technician) => {
    try {
      await apiAdmin(`/api/admin/technicians/${t.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !t.isActive }),
      });
      showSuccess(t.isActive ? 'Teknisi dinonaktifkan' : 'Teknisi diaktifkan');
      invalidate();
    } catch {
      showError('Gagal mengubah status teknisi');
    }
  };

  const remove = async (t: Technician) => {
    const ok = await showConfirm(`Hapus akun teknisi "${t.name}"? Tindakan ini tidak bisa dibatalkan.`, 'Hapus Teknisi');
    if (!ok) return;
    try {
      await apiAdmin(`/api/admin/technicians/${t.id}`, { method: 'DELETE' });
      showSuccess('Teknisi dihapus');
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menghapus teknisi');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm sm:inline-flex"><Wrench className="h-5 w-5" /></span> Kelola Teknisi
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Akun teknisi lapangan. Login di portal teknisi dengan username dan password.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={invalidate} className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md transition-colors flex items-center gap-1.5" aria-label="Muat ulang">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button onClick={openCreate} className="h-8 px-3 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded-xl transition-colors flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> Tambah Teknisi
          </button>
        </div>
      </div>

      <LoginLinks portals={['technician']} title="Alamat login teknisi" />

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama / username / nomor telepon..."
          className="w-full pl-10 pr-3 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <Wrench className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">Belum ada teknisi terdaftar</p>
        </div>
      ) : (
        <div className="overflow-auto bg-card border border-border rounded-2xl">
          <table className="ao-table w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 font-semibold text-muted-foreground">Nama</th>
                <th className="hidden md:table-cell px-4 py-3 font-semibold text-muted-foreground">Kontak</th>
                <th className="hidden md:table-cell px-4 py-3 font-semibold text-muted-foreground">Login Terakhir</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Status</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((t) => (
                <tr key={t.id} className="border-b border-border/50">
                  <td className="px-4 py-3 font-medium text-foreground cursor-pointer hover:underline" onClick={() => openEdit(t)}>
                    {t.name}
                    {t.username && t.hasPassword ? (
                      <p className="text-xs text-muted-foreground font-normal">{t.username}</p>
                    ) : (
                      <p className="text-xs text-amber-600 dark:text-amber-400 font-normal">Belum bisa login: isi username dan password lewat Edit</p>
                    )}
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(t.areas || []).length === 0 ? (
                        <span className="text-[11px] text-muted-foreground font-normal">Belum ada area tugas</span>
                      ) : (
                        (t.areas || []).map((a) => <span key={a.id} className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[11px] font-medium">{a.name}</span>)
                      )}
                    </div>
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-muted-foreground text-xs">
                    <p className="flex items-center gap-1"><Phone className="w-3 h-3" /> {t.phoneNumber}</p>
                    {t.email && <p className="flex items-center gap-1 mt-0.5"><Mail className="w-3 h-3" /> {t.email}</p>}
                  </td>
                  <td className="hidden md:table-cell px-4 py-3 text-xs text-muted-foreground">
                    {t.lastLoginAt ? formatWIB(t.lastLoginAt, 'dd MMM yyyy HH:mm') : 'Belum pernah'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(t)}
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold transition ${t.isActive ? 'bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20' : 'bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'}`}
                    >
                      {t.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button onClick={() => openEdit(t)} title="Edit" aria-label="Edit" className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors">
                        <Pencil className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Edit</span>
                      </button>
                      <button onClick={() => remove(t)} title="Hapus" aria-label="Hapus" className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-500/10 transition-colors">
                        <Trash2 className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 bg-slate-950/45 dark:bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setShowCreate(false)}>
          <div className="bg-card rounded-2xl p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-foreground">{editing ? 'Edit Teknisi' : 'Tambah Teknisi'}</h2>
              <button onClick={() => setShowCreate(false)} aria-label="Tutup"><X className="w-5 h-5 text-muted-foreground" /></button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Username</label>
                <input
                  value={form.username}
                  onChange={(e) => setForm((f) => ({ ...f, username: e.target.value }))}
                  disabled={!!editing?.username}
                  autoComplete="off"
                  className="w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground disabled:opacity-60"
                />
                {editing?.username && <p className="text-[11px] text-muted-foreground mt-1">Username tidak bisa diubah setelah dibuat.</p>}
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Nama</label>
                <input
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Nomor Telepon</label>
                <input
                  value={form.phoneNumber}
                  onChange={(e) => setForm((f) => ({ ...f, phoneNumber: e.target.value }))}
                  placeholder="0812xxxxxxx"
                  disabled={!!editing}
                  className="w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground disabled:opacity-60"
                />
                {editing && <p className="text-[11px] text-muted-foreground mt-1">Nomor telepon tidak bisa diubah setelah dibuat.</p>}
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Email (opsional)</label>
                <input
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">Area tugas perbaikan</label>
                {allAreas.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">Belum ada area. Tambahkan di menu Area, lalu pilih di sini.</p>
                ) : (
                  <div className="max-h-36 overflow-y-auto rounded-lg border border-border bg-muted/30 p-2 grid grid-cols-1 sm:grid-cols-2 gap-1">
                    {allAreas.map((a) => (
                      <label key={a.id} className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
                        <input type="checkbox" checked={areaIds.includes(a.id)} onChange={() => toggleArea(a.id)} />
                        <span className="truncate">{a.name}</span>
                      </label>
                    ))}
                  </div>
                )}
                <p className="text-[11px] text-muted-foreground mt-1">Wilayah yang menjadi bagian perbaikan teknisi ini. Dipakai untuk memilih penerima saat mengirim tiket.</p>
              </div>
              <div>
                <label className="text-xs font-semibold text-muted-foreground mb-1 block">
                  Password {editing?.hasPassword && <span className="text-muted-foreground">(kosongkan jika tidak diubah)</span>}
                </label>
                <input
                  type="password"
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  autoComplete="new-password"
                  className="w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground"
                />
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <button onClick={() => setShowCreate(false)} className="flex-1 px-3 py-2 bg-muted text-muted-foreground text-sm font-bold rounded-lg transition">
                Batal
              </button>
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
