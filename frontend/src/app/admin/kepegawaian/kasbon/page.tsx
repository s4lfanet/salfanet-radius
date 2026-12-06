'use client';

import { Fragment, useState } from 'react';
import { RefreshCw, Loader2, Plus, ChevronDown, ChevronRight } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { PageHeader, Panel, Sheet, StatusPill, Segmented, EmptyState, LoadingBlock, KV, btnPrimary, btnSecondary, btnIcon, inputCls, labelCls, hintCls, textareaCls } from '@/components/kepegawaian/ui';
import { ADVANCE_STATUS_LABEL, type AdvanceStatus, type CashAdvanceRow, type EmployeeListResponse } from '@/types/api/kepegawaian';

const rp = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
const dateOf = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(0, 10);
const TONE: Record<AdvanceStatus, 'warn' | 'info' | 'bad' | 'violet' | 'good' | 'neutral'> = {
  REQUESTED: 'warn',
  APPROVED: 'info',
  REJECTED: 'bad',
  DISBURSED: 'violet',
  SETTLED: 'good',
  CANCELLED: 'neutral',
};
const FILTERS: { id: 'ALL' | AdvanceStatus; label: string }[] = [
  { id: 'ALL', label: 'Semua' },
  { id: 'REQUESTED', label: 'Diajukan' },
  { id: 'APPROVED', label: 'Disetujui' },
  { id: 'DISBURSED', label: 'Berjalan' },
  { id: 'SETTLED', label: 'Lunas' },
];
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

  const actions = (a: CashAdvanceRow) => (
    <div className="flex flex-wrap gap-2">
      {canApprove && a.status === 'REQUESTED' && (
        <>
          <button onClick={() => approve(a)} disabled={busy} className={btnPrimary}>Setujui</button>
          <button onClick={() => openModal({ kind: 'reject', adv: a })} className={btnSecondary}>Tolak</button>
        </>
      )}
      {canApprove && a.status === 'APPROVED' && <button onClick={() => disburse(a)} disabled={busy} className={btnPrimary}>Sudah diserahkan</button>}
      {canManage && a.status === 'DISBURSED' && <button onClick={() => openModal({ kind: 'repay', adv: a })} className={btnSecondary}>Catat bayar</button>}
      {canManage && (a.status === 'REQUESTED' || a.status === 'APPROVED') && <button onClick={() => cancel(a)} disabled={busy} className={btnSecondary}>Batalkan</button>}
    </div>
  );

  const detail = (a: CashAdvanceRow) => (
    <div className="space-y-1.5 text-sm">
      {a.reason && <div><span className="text-muted-foreground">Alasan: </span>{a.reason}</div>}
      {a.decisionNote && <div><span className="text-muted-foreground">Catatan keputusan: </span>{a.decisionNote}{a.decidedBy ? ` (${a.decidedBy})` : ''}</div>}
      {a.repayments.length === 0 ? (
        <div className="text-muted-foreground">Belum ada pembayaran.</div>
      ) : (
        a.repayments.map((r) => (
          <div key={r.id} className="flex justify-between gap-3">
            <span className="min-w-0">{dateOf(r.paidAt)} · {r.source === 'PAYROLL' ? 'Potong gaji' : 'Manual'}{r.note ? ` · ${r.note}` : ''}</span>
            <span className="shrink-0 tabular-nums">{rp(r.amount)}</span>
          </div>
        ))
      )}
    </div>
  );

  const hasActions = (a: CashAdvanceRow) =>
    (canApprove && (a.status === 'REQUESTED' || a.status === 'APPROVED')) || (canManage && (a.status === 'DISBURSED' || a.status === 'REQUESTED' || a.status === 'APPROVED'));

  const submitModal = () => {
    if (!modal) return;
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
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Kasbon"
        description="Pinjaman di muka karyawan. Cicilan dipotong otomatis di slip gaji saat periode disetujui."
        actions={
          <>
            <button onClick={refresh} aria-label="Muat ulang" className={btnIcon}><RefreshCw className="h-4 w-4" /></button>
            {canManage && <button onClick={() => openModal({ kind: 'create' })} className={btnPrimary}><Plus className="h-4 w-4" /> Ajukan kasbon</button>}
          </>
        }
      />
      <LoadError error={loadError} onRetry={() => refetch()} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <Segmented label="Filter status" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f.id, label: f.label }))} />
        </div>
        <p className="text-sm text-muted-foreground">Sisa kasbon berjalan <span className="font-semibold tabular-nums text-foreground">{rp(outstanding)}</span></p>
      </div>

      {loading ? (
        <LoadingBlock />
      ) : rows.length === 0 ? (
        <Panel><EmptyState title={`Belum ada kasbon${filter !== 'ALL' ? ' dengan status ini' : ''}`} /></Panel>
      ) : (
        <>
          {/* Desktop */}
          <Panel className="hidden overflow-x-auto md:block">
            <table className="ao-table w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="w-10 px-3 py-2.5"><span className="sr-only">Rincian</span></th>
                  <th className="px-4 py-2.5">Karyawan</th>
                  <th className="px-4 py-2.5 text-right">Jumlah</th>
                  <th className="px-4 py-2.5">Cicilan</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <Fragment key={a.id}>
                    <tr className="border-t border-border align-top">
                      <td className="px-3 py-3">
                        <button onClick={() => setOpen(open === a.id ? null : a.id)} aria-expanded={open === a.id} aria-label="Rincian kasbon" className="rounded p-1 text-muted-foreground hover:bg-muted">
                          {open === a.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{a.employeeName}</div>
                        <div className="text-xs text-muted-foreground">{dateOf(a.requestedAt)}{a.source === 'APP' ? ' · dari aplikasi' : ''}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                        {rp(a.amount)}
                        {a.status === 'DISBURSED' && <div className="text-xs text-muted-foreground">sisa {rp(a.amount - a.repaidAmount)}</div>}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted-foreground tabular-nums">{a.installments}× {rp(a.monthlyInstallment)}</td>
                      <td className="px-4 py-3"><StatusPill tone={TONE[a.status]}>{ADVANCE_STATUS_LABEL[a.status]}</StatusPill></td>
                      <td className="px-4 py-3">{hasActions(a) ? actions(a) : <span className="text-muted-foreground">-</span>}</td>
                    </tr>
                    {open === a.id && (
                      <tr className="bg-muted/30">
                        <td />
                        <td colSpan={5} className="px-4 py-3">{detail(a)}</td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </Panel>

          {/* Mobile */}
          <ul className="space-y-2 md:hidden">
            {rows.map((a) => (
              <li key={a.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">{a.employeeName}</div>
                    <div className="text-xs text-muted-foreground">{dateOf(a.requestedAt)}{a.source === 'APP' ? ' · dari aplikasi' : ''}</div>
                  </div>
                  <StatusPill tone={TONE[a.status]}>{ADVANCE_STATUS_LABEL[a.status]}</StatusPill>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 tabular-nums">
                  <KV label="Jumlah">{rp(a.amount)}</KV>
                  <KV label="Cicilan">{a.installments}× {rp(a.monthlyInstallment)}</KV>
                  {a.status === 'DISBURSED' && <KV label="Sisa">{rp(a.amount - a.repaidAmount)}</KV>}
                </dl>
                <button onClick={() => setOpen(open === a.id ? null : a.id)} aria-expanded={open === a.id} className="mt-3 flex items-center gap-1 text-sm font-medium text-primary">
                  {open === a.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />} Rincian
                </button>
                {open === a.id && <div className="mt-2 rounded-lg bg-muted/40 p-3">{detail(a)}</div>}
                {hasActions(a) && <div className="mt-3 border-t border-border pt-3">{actions(a)}</div>}
              </li>
            ))}
          </ul>
        </>
      )}

      <Sheet
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.kind === 'create' ? 'Ajukan kasbon' : modal?.kind === 'reject' ? 'Tolak kasbon' : 'Catat pembayaran'}
        subtitle={modal && modal.kind !== 'create' ? modal.adv.employeeName : undefined}
        footer={
          <>
            <button onClick={() => setModal(null)} className={btnSecondary}>Batal</button>
            <button disabled={busy} onClick={submitModal} className={btnPrimary}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}{modal?.kind === 'reject' ? 'Tolak' : 'Simpan'}
            </button>
          </>
        }
      >
        {modal?.kind === 'create' && (
          <>
            <div><label className={labelCls}>Karyawan</label><select value={form.employeeId} onChange={(e) => setForm({ ...form, employeeId: e.target.value })} className={inputCls}><option value="">Pilih karyawan</option>{employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></div>
            <div><label className={labelCls}>Jumlah (Rp)</label><input type="number" inputMode="numeric" min={1000} step={1000} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputCls} /></div>
            <div>
              <label className={labelCls}>Dicicil berapa bulan</label>
              <select value={form.installments} onChange={(e) => setForm({ ...form, installments: e.target.value })} className={inputCls}>{Array.from({ length: 12 }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} bulan</option>)}</select>
              {Number(form.amount) > 0 && <p className={hintCls}>Cicilan per bulan {rp(Math.ceil(Number(form.amount) / Number(form.installments)))}</p>}
            </div>
            <div><label className={labelCls}>Alasan</label><input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} maxLength={255} className={inputCls} /></div>
            <p className={hintCls}>Satu karyawan hanya boleh punya satu kasbon berjalan. Pengajuan tetap perlu disetujui.</p>
          </>
        )}
        {modal?.kind === 'reject' && (
          <div><label className={labelCls}>Alasan penolakan (wajib)</label><textarea rows={3} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={255} className={textareaCls} /></div>
        )}
        {modal?.kind === 'repay' && (
          <>
            <p className="text-sm text-muted-foreground">Sisa kasbon <span className="font-medium tabular-nums text-foreground">{rp(modal.adv.amount - modal.adv.repaidAmount)}</span></p>
            <div><label className={labelCls}>Jumlah dibayar (Rp)</label><input type="number" inputMode="numeric" min={1} step={1} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className={inputCls} /></div>
            <div><label className={labelCls}>Catatan</label><input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} maxLength={255} className={inputCls} /></div>
          </>
        )}
      </Sheet>
    </div>
  );
}
