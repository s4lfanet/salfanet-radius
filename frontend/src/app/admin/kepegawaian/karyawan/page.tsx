'use client';

import { useMemo, useState } from 'react';
import { UserCheck, Search, RefreshCw, Loader2, Plus, X, Pencil } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import {
  EMPLOYEE_TYPE_LABEL,
  type Employee,
  type EmployeeListResponse,
  type EmployeeType,
  type WorkShift,
} from '@/types/api/kepegawaian';

const TYPES: EmployeeType[] = ['TECHNICIAN', 'COLLECTOR', 'OFFICE'];

const emptyForm = {
  account: '', // "t:<technicianId>" or "a:<adminUserId>" (new profile only)
  employeeType: 'TECHNICIAN' as EmployeeType,
  employeeCode: '',
  position: '',
  joinDate: '',
  supervisorId: '',
  defaultShiftId: '',
  trackingEnabled: false,
  notes: '',
};

const inputCls = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground disabled:opacity-60';
const labelCls = 'text-xs font-semibold text-muted-foreground mb-1 block';

export default function KaryawanPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission(PERMISSIONS.ATTENDANCE_MANAGE);

  const { data, isLoading: loading, error: loadError, refetch } = useApiQuery<EmployeeListResponse>('/api/admin/employees', { staleTime: 30000 });
  const { data: shiftData } = useApiQuery<{ shifts?: WorkShift[] }>('/api/admin/shifts', { staleTime: 30000 });
  const employees = data?.employees || [];
  const candidates = data?.candidates;
  const shifts = (shiftData?.shifts || []).filter((s) => s.isActive);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'ALL' | EmployeeType>('ALL');
  const [showInactive, setShowInactive] = useState(false);
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const invalidate = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/employees') });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      if (!showInactive && !e.isActive) return false;
      if (typeFilter !== 'ALL' && e.employeeType !== typeFilter) return false;
      if (!q) return true;
      return (
        e.name.toLowerCase().includes(q) ||
        (e.username || '').toLowerCase().includes(q) ||
        (e.employeeCode || '').toLowerCase().includes(q) ||
        (e.position || '').toLowerCase().includes(q)
      );
    });
  }, [employees, search, typeFilter, showInactive]);

  const supervisorOptions = employees.filter((e) => e.isActive && e.id !== editing?.id);
  const noCandidates = !!candidates && candidates.technicians.length === 0 && candidates.adminUsers.length === 0;

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModal(true);
  };

  const openEdit = (e: Employee) => {
    setEditing(e);
    setForm({
      account: '',
      employeeType: e.employeeType,
      employeeCode: e.employeeCode || '',
      position: e.position || '',
      joinDate: e.joinDate || '',
      supervisorId: e.supervisorId || '',
      defaultShiftId: e.defaultShiftId || '',
      trackingEnabled: e.trackingEnabled,
      notes: e.notes || '',
    });
    setModal(true);
  };

  const pickAccount = (value: string) => {
    let type = form.employeeType;
    if (value.startsWith('t:')) {
      type = 'TECHNICIAN';
    } else if (value.startsWith('a:')) {
      const a = candidates?.adminUsers.find((u) => u.id === value.slice(2));
      if (a) type = a.suggestedType;
    }
    setForm((f) => ({ ...f, account: value, employeeType: type }));
  };

  const submit = async () => {
    if (!editing && !form.account) {
      showError('Pilih akun karyawan');
      return;
    }
    const common = {
      employeeType: form.employeeType,
      employeeCode: form.employeeCode.trim(),
      position: form.position.trim(),
      joinDate: form.joinDate || null,
      supervisorId: form.supervisorId || null,
      defaultShiftId: form.defaultShiftId || null,
    };
    setSaving(true);
    try {
      if (editing) {
        await apiAdmin(`/api/admin/employees/${editing.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...common, trackingEnabled: form.trackingEnabled, notes: form.notes.trim() }),
        });
        showSuccess('Profil karyawan diperbarui');
      } else {
        const isTech = form.account.startsWith('t:');
        await apiAdmin('/api/admin/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...common,
            ...(isTech ? { technicianId: form.account.slice(2) } : { adminUserId: form.account.slice(2) }),
          }),
        });
        showSuccess('Profil karyawan dibuat');
      }
      setModal(false);
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal menyimpan profil karyawan');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (e: Employee) => {
    if (!canManage) return;
    if (e.isActive) {
      const ok = await showConfirm(
        `Nonaktifkan "${e.name}"? Riwayat tetap tersimpan. Akun login tidak diubah.`,
        'Nonaktifkan Karyawan'
      );
      if (!ok) return;
    }
    try {
      await apiAdmin(`/api/admin/employees/${e.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !e.isActive }),
      });
      showSuccess(e.isActive ? 'Karyawan dinonaktifkan' : 'Karyawan diaktifkan');
      invalidate();
    } catch (err: any) {
      showError(err?.message || 'Gagal mengubah status karyawan');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><UserCheck className="h-5 w-5" /></span> Karyawan
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Profil kepegawaian untuk teknisi, kolektor, dan karyawan kantor. Akun login tetap dikelola di Kelola Teknisi, Kelola Kolektor, atau Admin &amp; Role.
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={invalidate} aria-label="Muat ulang" className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md transition-colors flex items-center gap-1.5">
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {canManage && (
            <button onClick={openCreate} className="h-8 px-3 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded-xl transition-colors flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" /> Tambah Karyawan
            </button>
          )}
        </div>
      </div>
      <LoadError error={loadError} onRetry={() => refetch()} />

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, username, kode, atau jabatan..."
            className="w-full pl-10 pr-3 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground placeholder:text-muted-foreground"
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'ALL' | EmployeeType)}
          aria-label="Filter jenis karyawan"
          className="px-3 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground"
        >
          <option value="ALL">Semua jenis</option>
          {TYPES.map((t) => <option key={t} value={t}>{EMPLOYEE_TYPE_LABEL[t]}</option>)}
        </select>
        <label className="flex items-center gap-2 px-3 text-xs text-muted-foreground">
          <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} />
          Tampilkan nonaktif
        </label>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 text-muted-foreground">
          <UserCheck className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">
            {employees.length === 0
              ? 'Belum ada profil karyawan. Klik Tambah Karyawan untuk memilih dari akun yang sudah ada.'
              : 'Tidak ada karyawan yang cocok dengan pencarian.'}
          </p>
        </div>
      ) : (
        <div className="overflow-auto bg-card border border-border rounded-2xl">
          <table className="ao-table w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left">
                <th className="px-4 py-3 font-semibold text-muted-foreground">Nama</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Jenis</th>
                <th className="hidden md:table-cell px-4 py-3 font-semibold text-muted-foreground">Jabatan</th>
                <th className="hidden md:table-cell px-4 py-3 font-semibold text-muted-foreground">Shift bawaan</th>
                <th className="hidden lg:table-cell px-4 py-3 font-semibold text-muted-foreground">Atasan</th>
                <th className="hidden lg:table-cell px-4 py-3 font-semibold text-muted-foreground">Pelacakan</th>
                <th className="px-4 py-3 font-semibold text-muted-foreground">Status</th>
                {canManage && <th className="px-4 py-3 font-semibold text-muted-foreground">Aksi</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => (
                <tr key={e.id} className="border-b border-border/50">
                  <td className="px-4 py-3 font-medium text-foreground">
                    {e.name}
                    <p className="text-xs text-muted-foreground font-normal">
                      {e.username ? `@${e.username}` : '-'}
                      {e.employeeCode ? ` · ${e.employeeCode}` : ''}
                    </p>
                    {!e.accountActive && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 font-normal">Akun login nonaktif atau dihapus</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{EMPLOYEE_TYPE_LABEL[e.employeeType]}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-xs text-muted-foreground">{e.position || '-'}</td>
                  <td className="hidden md:table-cell px-4 py-3 text-xs text-muted-foreground">{e.defaultShiftName || '-'}</td>
                  <td className="hidden lg:table-cell px-4 py-3 text-xs text-muted-foreground">{e.supervisorName || '-'}</td>
                  <td className="hidden lg:table-cell px-4 py-3 text-xs">
                    <span className={e.trackingEnabled ? 'text-green-600 dark:text-green-400' : 'text-muted-foreground'}>
                      {e.trackingEnabled ? 'Diaktifkan' : 'Tidak'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => toggleActive(e)}
                      disabled={!canManage}
                      className={`inline-flex px-2 py-0.5 rounded-full text-xs font-bold transition ${e.isActive ? 'bg-green-500/10 text-green-600 dark:text-green-400 hover:bg-green-500/20' : 'bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-500/20'} disabled:cursor-default`}
                    >
                      {e.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </td>
                  {canManage && (
                    <td className="px-4 py-3">
                      <button onClick={() => openEdit(e)} title="Edit" aria-label="Edit" className="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-foreground hover:bg-muted transition-colors">
                        <Pencil className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Edit</span>
                      </button>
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
              <h2 className="text-lg font-bold text-foreground">{editing ? `Edit ${editing.name}` : 'Tambah Karyawan'}</h2>
              <button onClick={() => setModal(false)} aria-label="Tutup"><X className="w-5 h-5 text-muted-foreground" /></button>
            </div>

            <div className="space-y-3">
              {!editing && (
                <div>
                  <label className={labelCls}>Akun</label>
                  <select value={form.account} onChange={(e) => pickAccount(e.target.value)} className={inputCls}>
                    <option value="">Pilih akun...</option>
                    {candidates && candidates.technicians.length > 0 && (
                      <optgroup label="Teknisi">
                        {candidates.technicians.map((t) => <option key={t.id} value={`t:${t.id}`}>{t.name}{t.username ? ` (@${t.username})` : ''}</option>)}
                      </optgroup>
                    )}
                    {candidates && candidates.adminUsers.length > 0 && (
                      <optgroup label="Pengguna admin (kolektor, kantor)">
                        {candidates.adminUsers.map((u) => <option key={u.id} value={`a:${u.id}`}>{u.name} (@{u.username}, {u.role})</option>)}
                      </optgroup>
                    )}
                  </select>
                  {noCandidates && (
                    <p className="text-[11px] text-muted-foreground mt-1">Semua akun aktif sudah punya profil. Buat akun baru di Kelola Teknisi, Kelola Kolektor, atau Admin &amp; Role.</p>
                  )}
                </div>
              )}

              <div>
                <label className={labelCls}>Jenis</label>
                <select value={form.employeeType} onChange={(e) => setForm((f) => ({ ...f, employeeType: e.target.value as EmployeeType }))} className={inputCls}>
                  {TYPES.map((t) => <option key={t} value={t}>{EMPLOYEE_TYPE_LABEL[t]}</option>)}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Kode karyawan</label>
                  <input value={form.employeeCode} onChange={(e) => setForm((f) => ({ ...f, employeeCode: e.target.value }))} placeholder="Opsional" className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Tanggal masuk</label>
                  <input type="date" value={form.joinDate} onChange={(e) => setForm((f) => ({ ...f, joinDate: e.target.value }))} className={inputCls} />
                </div>
              </div>

              <div>
                <label className={labelCls}>Jabatan</label>
                <input value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value }))} placeholder="Contoh: Teknisi lapangan" className={inputCls} />
              </div>

              <div>
                <label className={labelCls}>Shift bawaan</label>
                <select value={form.defaultShiftId} onChange={(e) => setForm((f) => ({ ...f, defaultShiftId: e.target.value }))} className={inputCls}>
                  <option value="">Tanpa shift bawaan</option>
                  {shifts.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}-{s.endTime})</option>)}
                </select>
              </div>

              <div>
                <label className={labelCls}>Atasan</label>
                <select value={form.supervisorId} onChange={(e) => setForm((f) => ({ ...f, supervisorId: e.target.value }))} className={inputCls}>
                  <option value="">Tanpa atasan</option>
                  {supervisorOptions.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>

              {editing && (
                <>
                  <label className="flex items-start gap-2 text-sm text-foreground">
                    <input type="checkbox" className="mt-1" checked={form.trackingEnabled} onChange={(e) => setForm((f) => ({ ...f, trackingEnabled: e.target.checked }))} />
                    <span>
                      Aktifkan pelacakan lokasi saat bertugas
                      <span className="block text-[11px] text-muted-foreground">Baru berjalan setelah karyawan menyetujui di aplikasi, dan hanya selama shift.</span>
                    </span>
                  </label>
                  <div>
                    <label className={labelCls}>Catatan</label>
                    <textarea value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} rows={3} className={inputCls} />
                  </div>
                </>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button onClick={() => setModal(false)} className="flex-1 px-3 py-2 bg-muted text-muted-foreground text-sm font-bold rounded-lg transition">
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
