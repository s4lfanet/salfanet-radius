'use client';

import { Fragment, useState } from 'react';
import { RefreshCw, Plus, ChevronDown, ChevronRight, Download, Trash2, Calculator, Lock, ArrowLeft } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { PageHeader, Panel, Sheet, StatusPill, EmptyState, LoadingBlock, KV, btnPrimary, btnSecondary, btnIcon, inputCls, labelCls, hintCls } from '@/components/kepegawaian/ui';
import {
  EMPLOYEE_TYPE_LABEL,
  PAYROLL_STATUS_LABEL,
  type PayrollPeriodDetail,
  type PayrollPeriodSummary,
  type PayslipRow,
  type SalaryProfileRow,
} from '@/types/api/kepegawaian';

const rp = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;
const monthLabel = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const thisMonth = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7);

const STATUS_TONE = { DRAFT: 'warn', APPROVED: 'info', PAID: 'good' } as const;
const json = { 'Content-Type': 'application/json' };

const PROFILE_FIELDS: { key: keyof SalaryProfileRow; label: string }[] = [
  { key: 'baseSalary', label: 'Gaji pokok / bulan' },
  { key: 'fixedAllowance', label: 'Tunjangan tetap / bulan' },
  { key: 'mealPerDay', label: 'Uang makan / hari hadir' },
  { key: 'transportPerDay', label: 'Uang transport / hari hadir' },
  { key: 'absentDeductionPerDay', label: 'Potongan alpha / hari' },
  { key: 'lateDeductionPerMinute', label: 'Potongan terlambat / menit' },
];

function csvOf(period: PayrollPeriodDetail) {
  const esc = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [['Nama', 'Hari hadir', 'Terlambat (menit)', 'Izin/sakit', 'Alpha', 'Pendapatan', 'Potongan', 'Gaji bersih']];
  for (const s of period.payslips) rows.push([s.employeeName, s.presentDays, s.lateMinutes, s.leaveDays, s.absentDays, s.grossAmount, s.deductionAmount, s.netAmount] as never);
  return rows.map((r) => r.map(esc).join(',')).join('\n');
}

export default function GajiPage() {
  const queryClient = useQueryClient();
  const { hasPermission } = usePermissions();
  const canManage = hasPermission(PERMISSIONS.PAYROLL_MANAGE);
  const canApprove = hasPermission(PERMISSIONS.PAYROLL_APPROVE);

  const [tab, setTab] = useState<'periode' | 'komponen'>('periode');
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [newMonth, setNewMonth] = useState(thisMonth());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [lineFor, setLineFor] = useState<PayslipRow | null>(null);
  const [line, setLine] = useState({ kind: 'EARNING', label: '', amount: '' });
  const [profile, setProfile] = useState<SalaryProfileRow | null>(null);
  const [pForm, setPForm] = useState<Record<string, string>>({});

  const { data: pData, isLoading: pLoading, error: loadError, refetch } = useApiQuery<{ periods: PayrollPeriodSummary[] }>('/api/admin/payroll/periods', { staleTime: 15000 });
  const { data: detailData, isLoading: dLoading } = useApiQuery<{ period: PayrollPeriodDetail }>(`/api/admin/payroll/periods/${openId}`, { enabled: !!openId, staleTime: 5000 });
  const { data: profData, isLoading: profLoading } = useApiQuery<{ profiles: SalaryProfileRow[] }>('/api/admin/payroll/profiles', { staleTime: 15000 });
  const periods = pData?.periods || [];
  const detail = openId ? detailData?.period : undefined;
  const profiles = profData?.profiles || [];

  const refresh = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/payroll') });
  const act = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    try {
      await fn();
      showSuccess(ok);
      refresh();
    } catch (err: any) {
      showError(err?.message || 'Gagal memproses');
    } finally {
      setBusy(false);
    }
  };
  const post = (url: string, body?: unknown, method = 'POST') => apiAdmin(url, { method, headers: json, body: body ? JSON.stringify(body) : undefined });

  const createPeriod = () => act(() => post('/api/admin/payroll/periods', { month: newMonth }), 'Periode dibuat');
  const generate = (id: string) => act(() => post(`/api/admin/payroll/periods/${id}/generate`), 'Gaji dihitung');
  const approve = async (p: PayrollPeriodDetail) => {
    const ok = await showConfirm(`Setujui gaji ${monthLabel(p.month)}? Slip dikunci dan tidak bisa dihitung ulang.`, 'Setujui gaji');
    if (ok) act(() => post(`/api/admin/payroll/periods/${p.id}/approve`), 'Periode disetujui');
  };
  const markPaid = async (p: PayrollPeriodDetail) => {
    const ok = await showConfirm(`Tandai gaji ${monthLabel(p.month)} sudah dibayar? Ini hanya mencatat status; pembayaran dilakukan di luar aplikasi.`, 'Tandai dibayar');
    if (ok) act(() => post(`/api/admin/payroll/periods/${p.id}/pay`), 'Periode ditandai dibayar');
  };
  const addLine = async () => {
    if (!lineFor) return;
    await act(() => post(`/api/admin/payroll/payslips/${lineFor.id}`, { kind: line.kind, label: line.label, amount: Number(line.amount) }), 'Baris ditambahkan');
    setLineFor(null);
    setLine({ kind: 'EARNING', label: '', amount: '' });
  };
  const removeLine = (slipId: string, lineId: string) => act(() => apiAdmin(`/api/admin/payroll/payslips/${slipId}?lineId=${lineId}`, { method: 'DELETE' }), 'Baris dihapus');
  const saveProfile = async () => {
    if (!profile) return;
    const body: Record<string, unknown> = { note: pForm.note || '' };
    for (const f of PROFILE_FIELDS) body[f.key] = pForm[f.key] === '' || pForm[f.key] === undefined ? 0 : Number(pForm[f.key]);
    await act(() => apiAdmin(`/api/admin/payroll/profiles/${profile.employeeId}`, { method: 'PUT', headers: json, body: JSON.stringify(body) }), 'Komponen gaji disimpan');
    setProfile(null);
  };
  const editProfile = (p: SalaryProfileRow) => {
    setProfile(p);
    const f: Record<string, string> = { note: p.note || '' };
    for (const fld of PROFILE_FIELDS) f[fld.key] = String(p[fld.key] ?? 0);
    setPForm(f);
  };
  const downloadCsv = (p: PayrollPeriodDetail) => {
    const blob = new Blob([`﻿${csvOf(p)}`], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `gaji-${p.month}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const tabBtn = (id: 'periode' | 'komponen', label: string) => (
    <button
      key={id}
      role="tab"
      aria-selected={tab === id}
      onClick={() => setTab(id)}
      className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors ${tab === id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
    >
      {label}
    </button>
  );

  const lineAmount = (l: { kind: string; amount: number }) => (
    <span className={`tabular-nums ${l.kind === 'EARNING' ? 'text-foreground' : 'text-red-700 dark:text-red-400'}`}>{l.kind === 'EARNING' ? '+' : '−'} {rp(l.amount)}</span>
  );

  const slipLines = (s: PayslipRow) => (
    <div className="space-y-2">
      {s.lines.map((l) => (
        <div key={l.id} className="flex items-center justify-between gap-3 text-sm">
          <span className="min-w-0 text-foreground">{l.label}{l.code === 'MANUAL' && <span className="ml-1 text-muted-foreground">(manual)</span>}</span>
          <span className="flex shrink-0 items-center gap-2">
            {lineAmount(l)}
            {canManage && detail?.status === 'DRAFT' && l.code === 'MANUAL' && (
              <button onClick={() => removeLine(s.id, l.id)} aria-label="Hapus baris" className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
            )}
          </span>
        </div>
      ))}
      {s.lines.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada baris. Komponen gaji karyawan ini masih 0.</p>}
      {canManage && detail?.status === 'DRAFT' && (
        <button onClick={() => setLineFor(s)} className="flex items-center gap-1 pt-1 text-sm font-medium text-primary"><Plus className="h-4 w-4" /> Tambah baris manual</button>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Gaji"
        description="Hitung gaji bulanan dari komponen tetap dan absensi. Pajak dan BPJS diisi manual lewat baris tambahan."
        actions={<button onClick={refresh} aria-label="Muat ulang" className={btnIcon}><RefreshCw className="h-4 w-4" /></button>}
      />
      <LoadError error={loadError} onRetry={() => refetch()} />

      <div role="tablist" className="flex gap-1 border-b border-border">{tabBtn('periode', 'Periode gaji')}{tabBtn('komponen', 'Komponen gaji')}</div>

      {tab === 'periode' && !openId && (
        <>
          {canManage && (
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input type="month" value={newMonth} onChange={(e) => setNewMonth(e.target.value)} aria-label="Bulan periode" className={`${inputCls} sm:w-48`} />
              <button onClick={createPeriod} disabled={busy || !newMonth} className={btnPrimary}><Plus className="h-4 w-4" /> Buat periode</button>
            </div>
          )}
          {pLoading ? (
            <LoadingBlock />
          ) : periods.length === 0 ? (
            <Panel><EmptyState title="Belum ada periode gaji" hint="Isi komponen gaji dulu, lalu buat periode." /></Panel>
          ) : (
            <>
              <Panel className="hidden overflow-x-auto md:block">
                <table className="ao-table w-full text-sm">
                  <thead><tr className="text-left"><th className="px-4 py-2.5">Bulan</th><th className="px-4 py-2.5">Status</th><th className="px-4 py-2.5 text-right">Slip</th><th className="px-4 py-2.5 text-right">Total bersih</th><th className="w-10 px-3 py-2.5" /></tr></thead>
                  <tbody className="divide-y divide-border">
                    {periods.map((p) => (
                      <tr key={p.id} onClick={() => { setOpenId(p.id); setExpanded(null); }} className="cursor-pointer">
                        <td className="px-4 py-3 font-medium text-foreground">{monthLabel(p.month)}</td>
                        <td className="px-4 py-3"><StatusPill tone={STATUS_TONE[p.status]}>{PAYROLL_STATUS_LABEL[p.status]}</StatusPill></td>
                        <td className="px-4 py-3 text-right tabular-nums">{p.payslipCount}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{rp(p.totalNet)}</td>
                        <td className="px-3 py-3 text-muted-foreground"><ChevronRight className="h-4 w-4" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Panel>
              <ul className="space-y-2 md:hidden">
                {periods.map((p) => (
                  <li key={p.id}>
                    <button onClick={() => { setOpenId(p.id); setExpanded(null); }} className="w-full rounded-xl border border-border bg-card p-4 text-left">
                      <div className="flex items-start justify-between gap-3">
                        <div className="font-medium text-foreground">{monthLabel(p.month)}</div>
                        <StatusPill tone={STATUS_TONE[p.status]}>{PAYROLL_STATUS_LABEL[p.status]}</StatusPill>
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-x-4 tabular-nums">
                        <KV label="Slip">{p.payslipCount}</KV>
                        <KV label="Total bersih">{rp(p.totalNet)}</KV>
                      </dl>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}

      {tab === 'periode' && openId && (
        <div className="space-y-4">
          <button onClick={() => setOpenId(null)} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Semua periode</button>
          {dLoading || !detail ? (
            <LoadingBlock />
          ) : (
            <>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-lg font-semibold text-foreground">{monthLabel(detail.month)}</h2>
                  <StatusPill tone={STATUS_TONE[detail.status]}>{PAYROLL_STATUS_LABEL[detail.status]}</StatusPill>
                  {detail.status !== 'DRAFT' && <Lock className="h-4 w-4 text-muted-foreground" aria-label="Terkunci" />}
                </div>
                <div className="flex flex-wrap gap-2">
                  {detail.payslips.length > 0 && <button onClick={() => downloadCsv(detail)} className={btnSecondary}><Download className="h-4 w-4" /> CSV</button>}
                  {canManage && detail.status === 'DRAFT' && <button onClick={() => generate(detail.id)} disabled={busy} className={btnSecondary}><Calculator className="h-4 w-4" /> {detail.payslips.length ? 'Hitung ulang' : 'Hitung gaji'}</button>}
                  {canApprove && detail.status === 'DRAFT' && detail.payslips.length > 0 && <button onClick={() => approve(detail)} disabled={busy} className={btnPrimary}>Setujui</button>}
                  {canApprove && detail.status === 'APPROVED' && <button onClick={() => markPaid(detail)} disabled={busy} className={btnPrimary}>Tandai dibayar</button>}
                </div>
              </div>
              {detail.approvedBy && <p className="text-sm text-muted-foreground">Disetujui oleh {detail.approvedBy}.</p>}

              {detail.payslips.length === 0 ? (
                <Panel><EmptyState title="Belum ada slip" hint="Klik Hitung gaji. Hanya karyawan aktif yang sudah punya komponen gaji yang dihitung." /></Panel>
              ) : (
                <>
                  <Panel className="hidden overflow-x-auto md:block">
                    <table className="ao-table w-full text-sm">
                      <thead><tr className="text-left"><th className="w-10 px-3 py-2.5"><span className="sr-only">Rincian</span></th><th className="px-4 py-2.5">Karyawan</th><th className="px-4 py-2.5">Kehadiran</th><th className="px-4 py-2.5 text-right">Pendapatan</th><th className="px-4 py-2.5 text-right">Potongan</th><th className="px-4 py-2.5 text-right">Bersih</th></tr></thead>
                      <tbody>
                        {detail.payslips.map((s) => (
                          <Fragment key={s.id}>
                            <tr className="border-t border-border align-top">
                              <td className="px-3 py-3">
                                <button onClick={() => setExpanded(expanded === s.id ? null : s.id)} aria-expanded={expanded === s.id} aria-label={`Rincian slip ${s.employeeName}`} className="rounded p-1 text-muted-foreground hover:bg-muted">
                                  {expanded === s.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                                </button>
                              </td>
                              <td className="px-4 py-3 font-medium text-foreground">{s.employeeName}</td>
                              <td className="px-4 py-3 text-muted-foreground">
                                {s.presentDays} hadir · {s.leaveDays} izin/sakit · {s.absentDays} alpha
                                {s.unrecordedDays > 0 && <div className="text-amber-700 dark:text-amber-400">{s.unrecordedDays} hari terjadwal belum ada catatan</div>}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{rp(s.grossAmount)}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{rp(s.deductionAmount)}</td>
                              <td className="whitespace-nowrap px-4 py-3 text-right font-semibold tabular-nums text-foreground">{rp(s.netAmount)}</td>
                            </tr>
                            {expanded === s.id && (
                              <tr className="bg-muted/30"><td /><td colSpan={5} className="px-4 py-3">{slipLines(s)}</td></tr>
                            )}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </Panel>

                  <ul className="space-y-2 md:hidden">
                    {detail.payslips.map((s) => (
                      <li key={s.id} className="rounded-xl border border-border bg-card p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 truncate font-medium text-foreground">{s.employeeName}</div>
                          <div className="shrink-0 font-semibold tabular-nums text-foreground">{rp(s.netAmount)}</div>
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{s.presentDays} hadir · {s.leaveDays} izin/sakit · {s.absentDays} alpha</p>
                        {s.unrecordedDays > 0 && <p className="text-xs text-amber-700 dark:text-amber-400">{s.unrecordedDays} hari terjadwal belum ada catatan</p>}
                        <dl className="mt-3 grid grid-cols-2 gap-x-4 tabular-nums">
                          <KV label="Pendapatan">{rp(s.grossAmount)}</KV>
                          <KV label="Potongan">{rp(s.deductionAmount)}</KV>
                        </dl>
                        <button onClick={() => setExpanded(expanded === s.id ? null : s.id)} aria-expanded={expanded === s.id} className="mt-3 flex items-center gap-1 text-sm font-medium text-primary">
                          {expanded === s.id ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />} Rincian slip
                        </button>
                        {expanded === s.id && <div className="mt-2 rounded-lg bg-muted/40 p-3">{slipLines(s)}</div>}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'komponen' &&
        (profLoading ? (
          <LoadingBlock />
        ) : profiles.length === 0 ? (
          <Panel><EmptyState title="Belum ada karyawan aktif" hint="Tambahkan di halaman Karyawan." /></Panel>
        ) : (
          <>
            <Panel className="hidden overflow-x-auto md:block">
              <table className="ao-table w-full text-sm">
                <thead><tr className="text-left"><th className="px-4 py-2.5">Karyawan</th><th className="px-4 py-2.5 text-right">Gaji pokok</th><th className="px-4 py-2.5 text-right">Makan + transport / hari</th><th className="px-4 py-2.5">Potongan</th>{canManage && <th className="w-24 px-4 py-2.5"><span className="sr-only">Aksi</span></th>}</tr></thead>
                <tbody className="divide-y divide-border">
                  {profiles.map((p) => (
                    <tr key={p.employeeId} className="align-top">
                      <td className="px-4 py-3">
                        <div className="font-medium text-foreground">{p.name}</div>
                        <div className="text-xs text-muted-foreground">{EMPLOYEE_TYPE_LABEL[p.employeeType]}{!p.configured && <span className="ml-2 text-amber-700 dark:text-amber-400">belum diisi</span>}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{rp(p.baseSalary)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">{rp(p.mealPerDay + p.transportPerDay)}</td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">alpha {rp(p.absentDeductionPerDay)}/hari<br />telat {rp(p.lateDeductionPerMinute)}/menit</td>
                      {canManage && <td className="px-4 py-3 text-right"><button onClick={() => editProfile(p)} className={btnSecondary}>Atur</button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>
            <ul className="space-y-2 md:hidden">
              {profiles.map((p) => (
                <li key={p.employeeId} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">{p.name}</div>
                      <div className="text-xs text-muted-foreground">{EMPLOYEE_TYPE_LABEL[p.employeeType]}</div>
                    </div>
                    {!p.configured && <StatusPill tone="warn">Belum diisi</StatusPill>}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 tabular-nums">
                    <KV label="Gaji pokok">{rp(p.baseSalary)}</KV>
                    <KV label="Makan + transport / hari">{rp(p.mealPerDay + p.transportPerDay)}</KV>
                    <KV label="Potongan alpha">{rp(p.absentDeductionPerDay)}/hari</KV>
                    <KV label="Potongan telat">{rp(p.lateDeductionPerMinute)}/menit</KV>
                  </dl>
                  {canManage && <button onClick={() => editProfile(p)} className={`${btnSecondary} mt-3 w-full`}>Atur komponen</button>}
                </li>
              ))}
            </ul>
          </>
        ))}

      <Sheet
        open={!!lineFor}
        onClose={() => setLineFor(null)}
        title="Baris manual"
        subtitle={lineFor?.employeeName}
        footer={
          <>
            <button onClick={() => setLineFor(null)} className={btnSecondary}>Batal</button>
            <button onClick={addLine} disabled={busy || !line.label.trim() || !(Number(line.amount) > 0)} className={btnPrimary}>Tambah</button>
          </>
        }
      >
        <div><label className={labelCls}>Jenis</label><select value={line.kind} onChange={(e) => setLine({ ...line, kind: e.target.value })} className={inputCls}><option value="EARNING">Tambahan (bonus, lembur)</option><option value="DEDUCTION">Potongan (BPJS, pajak, lainnya)</option></select></div>
        <div><label className={labelCls}>Keterangan</label><input value={line.label} onChange={(e) => setLine({ ...line, label: e.target.value })} maxLength={120} className={inputCls} /></div>
        <div><label className={labelCls}>Jumlah (Rp)</label><input type="number" inputMode="numeric" min={1} step={1} value={line.amount} onChange={(e) => setLine({ ...line, amount: e.target.value })} className={inputCls} /></div>
      </Sheet>

      <Sheet
        open={!!profile}
        onClose={() => setProfile(null)}
        title="Komponen gaji"
        subtitle={profile ? `${profile.name}. Berlaku untuk slip yang dihitung setelah ini.` : undefined}
        footer={
          <>
            <button onClick={() => setProfile(null)} className={btnSecondary}>Batal</button>
            <button onClick={saveProfile} disabled={busy} className={btnPrimary}>Simpan</button>
          </>
        }
      >
        {PROFILE_FIELDS.map((f) => (
          <div key={f.key}><label className={labelCls}>{f.label} (Rp)</label><input type="number" inputMode="numeric" min={0} step={1} value={pForm[f.key] ?? ''} onChange={(e) => setPForm({ ...pForm, [f.key]: e.target.value })} className={inputCls} /></div>
        ))}
        <p className={hintCls}>Potongan alpha dan terlambat yang diisi 0 berarti tidak ada potongan.</p>
        <div><label className={labelCls}>Catatan</label><input value={pForm.note ?? ''} onChange={(e) => setPForm({ ...pForm, note: e.target.value })} maxLength={255} className={inputCls} /></div>
      </Sheet>
    </div>
  );
}
