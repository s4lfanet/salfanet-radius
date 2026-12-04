'use client';

import { Fragment, useState } from 'react';
import { HandCoins, RefreshCw, Loader2, Plus, X, ChevronDown, ChevronRight } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { ADVANCE_STATUS_LABEL, type AdvanceStatus, type CashAdvanceRow, type EmployeeListResponse } from '@/types/api/kepegawaian';

const rp = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
const dateOf = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(0, 10);
const TONE: Record<AdvanceStatus, string> = {
  REQUESTED: 'bg-amber-500/10 text-amber-600',
  APPROVED: 'bg-sky-500/10 text-sky-600',
  REJECTED: 'bg-red-500/10 text-red-600',
  DISBURSED: 'bg-violet-500/10 text-violet-600',
  SETTLED: 'bg-emerald-500/10 text-emerald-600',
  CANCELLED: 'bg-muted text-muted-foreground',
};
const FILTERS: { id: 'ALL' | AdvanceStatus; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'REQUESTED', label: 'Diajukan' },
  { id: 'APPROVED', label: 'Disetujui' },
  { id: 'DISBURSED', label: 'Berjalan' },
  { id: 'SETTLED', label: 'Lunas' },
];
const inputCls = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground';
const labelCls = 'text-xs font-semibold text-muted-foreground mb-1 block';
const json = { 'Content-Type': 'application/json' };

type Modal =
  | { kind: 'create' }
  | { kind: 'reject'; adv: CashAdvanceRow }
  | { kind: 'repay'; adv: CashAdvanceRow };

export default function KasbonPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission(PERMISSIONS.PAYROLL_MANAGE);
  const canApprove = hasPermission(PERMISSIONS.PAYROLL_APPROVE);

  const [filter, setFilter] = useState<'ALL' | AdvanceStatus>('ALL');
  const [open, setOpen] = useState<string | null>(null);
  const [modal, setModal] = useState<Modal | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ employeeId: '', amount: '', installments: '1', reason: '', note: '' });

  const { data, isLoading: loading, error: loadError, refetch } = useApiQuery<{ advances: CashAdvanceRow[] }>('/api/admin/cash-advances', { staleTime: 15000 });
  const { data: empData } = useApiQuery<EmployeeListResponse>('/api/admin/employees', { staleTime: 60000 });
  const all = data?.advances || [];
  const rows = filter === 'ALL' ? all : all.filter((a) => a.status === filter);
  const employees = (empData?.employees || []).filter((e) => e.isActive);
  const outstanding = all.filter((a) => a.status === 'DISBURSED').reduce((sum, a) => sum + (a.amount - a.repaidAmount), 0);

  const refresh = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/cash-advances') });
  const run = async (fn: () => Promise<unknown>, ok: string, close = true) => {
    setBusy(true);
    try {
      await fn();
      showSuccess(ok);
      if (close) setModal(null);
      refresh();
    } catch (err: any) {
      showError(err?.message || 'Gagal memproses');
    } finally {
      setBusy(false);
    }
  };
  const call = (url: string, body?: unknown) => apiAdmin(url, { method: 'POST', headers: json, body: body ? JSON.stringify(body) : undefined });

  const openModal = (m: Modal) => {
    setForm({ employeeId: '', amount: '', installments: '1', reason: '', note: '' });
    setModal(m);
  };
  const approve = async (a: CashAdvanceRow) => {
    if (await showConfirm(`Setujui kasbon ${rp(a.amount)} untuk ${a.employeeName}?`, 'Setujui kasbon')) run(() => call(`/api/admin/cash-advances/${a.id}/decide`, { decision: 'APPROVE' }), 'Kasbon disetujui', false);
  };
  const disburse = async (a: CashAdvanceRow) => {
    if (await showConfirm(`Tandai ${rp(a.amount)} sudah diserahkan ke ${a.employeeName}? Ini hanya mencatat; penyerahan uang dilakukan di luar aplikasi. Cicilan mulai dipotong di gaji berikutnya.`, 'Sudah diserahkan', 'Ya, sudah')) run(() => call(`/api/admin/cash-advances/${a.id}/disburse`), 'Kasbon ditandai diserahkan', false);
  };
  const cancel = async (a: CashAdvanceRow) => {
    if (await showConfirm(`Batalkan kasbon ${a.employeeName}?`, 'Batalkan kasbon')) run(() => call(`/api/admin/cash-advances/${a.id}/cancel`), 'Kasbon dibatalkan', false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><HandCoins className="h-5 w-5" /></span> Kasbon
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">Pinjaman di muka karyawan. Cicilan dipotong otomatis di slip gaji saat periode disetujui.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={refresh} aria-label="Muat ulang" className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md"><RefreshCw className="w-3.5 h-3.5" /></button>
          {canManage && <button onClick={() => openModal({ kind: 'create' })} className="h-8 px-3 ao-gradient-primary text-white text-xs font-medium rounded-xl flex items-center gap-1.5"><Plus className="w-3.5 h-3.5" /> Ajukan kasbon</button>}
        </div>
      </div>
      <LoadError error={loadError} onRetry={() => refetch()} />

      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button key={f.id} onClick={() => setFilter(f.id)} className={`h-8 px-3 text-xs font-medium rounded-md ${filter === f.id ? 'ao-gradient-primary text-white' : 'bg-muted text-foreground hover:bg-muted/70'}`}>{f.label}</button>
        ))}
        <span className="ml-auto text-xs text-muted-foreground">Sisa kasbon berjalan: <strong className="text-foreground">{rp(outstanding)}</strong></span>
      </div>

      {loading ? <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div> : (
        <div className="bg-card border border-border rounded-2xl overflow-x-auto">
          <table className="ao-table w-full text-sm">
            <thead><tr className="text-left text-xs text-muted-foreground"><th className="px-3 py-2.5 w-8" /><th className="px-3 py-2.5">Karyawan</th><th className="px-3 py-2.5 text-right">Jumlah</th><th className="px-3 py-2.5 hidden sm:table-cell">Cicilan</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Aksi</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-muted-foreground">Belum ada kasbon{filter !== 'ALL' ? ' dengan status ini' : ''}.</td></tr>}
              {rows.map((a) => (
                <Fragment key={a.id}>
                  <tr onClick={() => setOpen(open === a.id ? null : a.id)} className="border-t border-border cursor-pointer hover:bg-muted/40 align-top">
                    <td className="px-3 py-2.5 text-muted-foreground">{open === a.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}</td>
                    <td className="px-3 py-2.5"><div className="font-medium text-foreground">{a.employeeName}</div><div className="text-[11px] text-muted-foreground">{dateOf(a.requestedAt)}{a.source === 'APP' ? ' · dari aplikasi' : ''}</div></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{rp(a.amount)}{a.status === 'DISBURSED' && <div className="text-[11px] text-muted-foreground">sisa {rp(a.amount - a.repaidAmount)}</div>}</td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground hidden sm:table-cell">{a.installments}× {rp(a.monthlyInstallment)}</td>
                    <td className="px-3 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${TONE[a.status]}`}>{ADVANCE_STATUS_LABEL[a.status]}</span></td>
                    <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <div className="flex flex-wrap gap-1.5">
                        {canApprove && a.status === 'REQUESTED' && <><button onClick={() => approve(a)} disabled={busy} className="h-7 px-2.5 ao-gradient-primary text-white text-[11px] font-medium rounded-lg">Setujui</button><button onClick={() => openModal({ kind: 'reject', adv: a })} className="h-7 px-2.5 bg-muted text-foreground text-[11px] font-medium rounded-lg">Tolak</button></>}
                        {canApprove && a.status === 'APPROVED' && <button onClick={() => disburse(a)} disabled={busy} className="h-7 px-2.5 ao-gradient-primary text-white text-[11px] font-medium rounded-lg">Sudah diserahkan</button>}
                        {canManage && a.status === 'DISBURSED' && <button onClick={() => openModal({ kind: 'repay', adv: a })} className="h-7 px-2.5 bg-muted text-foreground text-[11px] font-medium rounded-lg">Catat bayar</button>}
                        {canManage && (a.status === 'REQUESTED' || a.status === 'APPROVED') && <button onClick={() => cancel(a)} disabled={busy} className="h-7 px-2.5 bg-muted text-foreground text-[11px] font-medium rounded-lg">Batalkan</button>}
                      </div>
                    </td>
                  </tr>
                  {open === a.id && (
                    <tr className="bg-muted/20">
                      <td />
                      <td colSpan={5} className="px-3 py-3 text-xs space-y-1">
                        {a.reason && <div><span className="text-muted-foreground">Alasan:</span> {a.reason}</div>}
                        {a.decisionNote && <div><span className="text-muted-foreground">Catatan keputusan:</span> {a.decisionNote}{a.decidedBy ? ` (${a.decidedBy})` : ''}</div>}
                        {a.repayments.length === 0 ? <div className="text-muted-foreground">Belum ada pembayaran.</div> : a.repayments.map((r) => (
                          <div key={r.id} className="flex justify-between"><span>{dateOf(r.paidAt)} · {r.source === 'PAYROLL' ? 'Potong gaji' : 'Manual'}{r.note ? ` · ${r.note}` : ''}</span><span className="text-emerald-600">{rp(r.amount)}</span></div>
                        ))}
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-start justify-between">
              <h2 className="text-base font-bold text-foreground">{modal.kind === 'create' ? 'Ajukan kasbon' : modal.kind === 'reject' ? 'Tolak kasbon' : 'Catat pembayaran'}</h2>
              <button onClick={() => setModal(null)} aria-label="Tutup" className="p-1 text-muted-foreground"><X className="w-5 h-5" /></button>
            </div>
            {modal.kind === 'create' && (
              <>
                <div><label className={labelCls}>Karyawan</label><select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className={inputCls}><option value="">Pilih karyawan</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
                <div><label className={labelCls}>Jumlah (Rp)</label><input type="number" min={1000} step={1000} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputCls} /></div>
                <div><label className={labelCls}>Dicicil berapa bulan</label><select value={form.installments} onChange={(e) => setForm({ ...form, installments: e.target.value })} className={inputCls}>{Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} bulan</option>)}</select>{Number(form.amount) > 0 && <p className="text-[11px] text-muted-foreground mt-1">Cicilan per bulan {rp(Math.ceil(Number(form.amount) / Number(form.installments)))}</p>}</div>
                <div><label className={labelCls}>Alasan</label><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} maxLength={255} className={inputCls} /></div>
                <p className="text-[11px] text-muted-foreground">Satu karyawan hanya boleh punya satu kasbon berjalan. Pengajuan tetap perlu disetujui.</p>
              </>
            )}
            {modal.kind === 'reject' && <div><label className={labelCls}>Alasan penolakan (wajib)</label><textarea rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={255} className={inputCls} /></div>}
            {modal.kind === 'repay' && (
              <>
                <p className="text-xs text-muted-foreground">{modal.adv.employeeName}. Sisa {rp(modal.adv.amount - modal.adv.repaidAmount)}.</p>
                <div><label className={labelCls}>Jumlah dibayar (Rp)</label><input type="number" min={1} step={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputCls} /></div>
                <div><label className={labelCls}>Catatan</label><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={255} className={inputCls} /></div>
              </>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setModal(null)} className="h-9 px-4 bg-muted text-foreground text-sm rounded-lg">Batal</button>
              <button
                disabled={busy}
                onClick={() => {
                  if (modal.kind === 'create') {
                    if (!form.employeeId || !(Number(form.amount) > 0)) return showError('Pilih karyawan dan isi jumlah');
                    run(() => call('/api/admin/cash-advances', { employeeId: form.employeeId, amount: Number(form.amount), installments: Number(form.installments), reason: form.reason }), 'Kasbon diajukan');
                  } else if (modal.kind === 'reject') {
                    if (!form.note.trim()) return showError('Alasan penolakan wajib diisi');
                    run(() => call(`/api/admin/cash-advances/${modal.adv.id}/decide`, { decision: 'REJECT', note: form.note }), 'Kasbon ditolak');
                  } else {
                    if (!(Number(form.amount) > 0)) return showError('Isi jumlah pembayaran');
                    run(() => call(`/api/admin/cash-advances/${modal.adv.id}/repay`, { amount: Number(form.amount), note: form.note }), 'Pembayaran dicatat');
                  }
                }}
                className="h-9 px-4 ao-gradient-primary text-white text-sm font-medium rounded-xl disabled:opacity-60"
              >
                {modal.kind === 'reject' ? 'Tolak' : 'Simpan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
