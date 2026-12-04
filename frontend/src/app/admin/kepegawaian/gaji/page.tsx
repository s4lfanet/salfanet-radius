'use client';

import { Fragment, useState } from 'react';
import { Wallet, RefreshCw, Loader2, Plus, X, ChevronDown, ChevronRight, Download, Trash2, Calculator, Lock } from 'lucide-react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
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

const STATUS_TONE = { DRAFT: 'bg-amber-500/10 text-amber-600', APPROVED: 'bg-sky-500/10 text-sky-600', PAID: 'bg-emerald-500/10 text-emerald-600' } as const;
const inputCls = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground';
const labelCls = 'text-xs font-semibold text-muted-foreground mb-1 block';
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
    <button key={id} onClick={() => setTab(id)} className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${tab === id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground'}`}>{label}</button>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><Wallet className="h-5 w-5" /></span> Gaji
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">Hitung gaji bulanan dari komponen tetap dan absensi. Pajak dan BPJS diisi manual lewat baris tambahan.</p>
        </div>
        <button onClick={refresh} aria-label="Muat ulang" className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" />
        </button>
      </div>
      <LoadError error={loadError} onRetry={() => refetch()} />

      <div className="flex border-b border-border">{tabBtn('periode', 'Periode gaji')}{tabBtn('komponen', 'Komponen gaji')}</div>

      {tab === 'periode' && !openId && (
        <>
          {canManage && (
            <div className="flex items-center gap-2">
              <input type="month" value={newMonth} onChange={(e) => setNewMonth(e.target.value)} aria-label="Bulan periode" className="px-3 py-2 bg-card border border-border rounded-lg text-sm text-foreground" />
              <button onClick={createPeriod} disabled={busy || !newMonth} className="h-9 px-3 ao-gradient-primary text-white text-xs font-medium rounded-xl flex items-center gap-1.5 disabled:opacity-60"><Plus className="w-3.5 h-3.5" /> Buat periode</button>
            </div>
          )}
          {pLoading ? <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div> : (
            <div className="bg-card border border-border rounded-2xl overflow-x-auto">
              <table className="ao-table w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="px-3 py-2.5">Bulan</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Slip</th><th className="px-3 py-2.5 text-right">Total bersih</th></tr></thead>
                <tbody>
                  {periods.length === 0 && <tr><td colSpan={4} className="px-3 py-10 text-center text-muted-foreground">Belum ada periode gaji. Isi komponen gaji dulu, lalu buat periode.</td></tr>}
                  {periods.map((p) => (
                    <tr key={p.id} onClick={() => { setOpenId(p.id); setExpanded(null); }} className="border-t border-border cursor-pointer hover:bg-muted/40">
                      <td className="px-3 py-2.5 font-medium text-foreground">{monthLabel(p.month)}</td>
                      <td className="px-3 py-2.5"><span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_TONE[p.status]}`}>{PAYROLL_STATUS_LABEL[p.status]}</span></td>
                      <td className="px-3 py-2.5">{p.payslipCount}</td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">{rp(p.totalNet)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {tab === 'periode' && openId && (
        <div className="space-y-4">
          <button onClick={() => setOpenId(null)} className="text-xs text-primary">← Semua periode</button>
          {dLoading || !detail ? <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div> : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-foreground mr-2">{monthLabel(detail.month)}</h2>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_TONE[detail.status]}`}>{PAYROLL_STATUS_LABEL[detail.status]}</span>
                {detail.status !== 'DRAFT' && <Lock className="w-3.5 h-3.5 text-muted-foreground" aria-label="Terkunci" />}
                <span className="ml-auto flex flex-wrap gap-2">
                  {detail.payslips.length > 0 && <button onClick={() => downloadCsv(detail)} className="h-8 px-3 bg-muted text-foreground text-xs font-medium rounded-md flex items-center gap-1.5"><Download className="w-3.5 h-3.5" /> CSV</button>}
                  {canManage && detail.status === 'DRAFT' && <button onClick={() => generate(detail.id)} disabled={busy} className="h-8 px-3 bg-muted text-foreground text-xs font-medium rounded-md flex items-center gap-1.5 disabled:opacity-60"><Calculator className="w-3.5 h-3.5" /> {detail.payslips.length ? 'Hitung ulang' : 'Hitung gaji'}</button>}
                  {canApprove && detail.status === 'DRAFT' && detail.payslips.length > 0 && <button onClick={() => approve(detail)} disabled={busy} className="h-8 px-3 ao-gradient-primary text-white text-xs font-medium rounded-xl disabled:opacity-60">Setujui</button>}
                  {canApprove && detail.status === 'APPROVED' && <button onClick={() => markPaid(detail)} disabled={busy} className="h-8 px-3 ao-gradient-primary text-white text-xs font-medium rounded-xl disabled:opacity-60">Tandai dibayar</button>}
                </span>
              </div>
              {detail.approvedBy && <p className="text-xs text-muted-foreground">Disetujui oleh {detail.approvedBy}.</p>}

              <div className="bg-card border border-border rounded-2xl overflow-x-auto">
                <table className="ao-table w-full text-sm">
                  <thead><tr className="text-left text-xs text-muted-foreground"><th className="px-3 py-2.5 w-8" /><th className="px-3 py-2.5">Karyawan</th><th className="px-3 py-2.5">Kehadiran</th><th className="px-3 py-2.5 text-right">Pendapatan</th><th className="px-3 py-2.5 text-right">Potongan</th><th className="px-3 py-2.5 text-right">Bersih</th></tr></thead>
                  <tbody>
                    {detail.payslips.length === 0 && <tr><td colSpan={6} className="px-3 py-10 text-center text-muted-foreground">Belum ada slip. Klik Hitung gaji. Hanya karyawan aktif yang sudah punya komponen gaji yang dihitung.</td></tr>}
                    {detail.payslips.map((s) => (
                      <Fragment key={s.id}>
                        <tr onClick={() => setExpanded(expanded === s.id ? null : s.id)} className="border-t border-border cursor-pointer hover:bg-muted/40 align-top">
                          <td className="px-3 py-2.5 text-muted-foreground">{expanded === s.id ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}</td>
                          <td className="px-3 py-2.5 font-medium text-foreground">{s.employeeName}</td>
                          <td className="px-3 py-2.5 text-xs text-muted-foreground">
                            {s.presentDays} hadir · {s.leaveDays} izin/sakit · {s.absentDays} alpha
                            {s.unrecordedDays > 0 && <div className="text-orange-600">{s.unrecordedDays} hari terjadwal belum ada catatan</div>}
                          </td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{rp(s.grossAmount)}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">{rp(s.deductionAmount)}</td>
                          <td className="px-3 py-2.5 text-right whitespace-nowrap font-semibold text-foreground">{rp(s.netAmount)}</td>
                        </tr>
                        {expanded === s.id && (
                          <tr className="bg-muted/20">
                            <td />
                            <td colSpan={5} className="px-3 py-3">
                              <div className="space-y-1">
                                {s.lines.map((l) => (
                                  <div key={l.id} className="flex items-center justify-between text-xs">
                                    <span className="text-foreground">{l.label}{l.code === 'MANUAL' && <span className="ml-1 text-muted-foreground">(manual)</span>}</span>
                                    <span className="flex items-center gap-2">
                                      <span className={l.kind === 'EARNING' ? 'text-emerald-600' : 'text-red-600'}>{l.kind === 'EARNING' ? '+' : '−'} {rp(l.amount)}</span>
                                      {canManage && detail.status === 'DRAFT' && l.code === 'MANUAL' && <button onClick={(e) => { e.stopPropagation(); removeLine(s.id, l.id); }} aria-label="Hapus baris" className="text-muted-foreground hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>}
                                    </span>
                                  </div>
                                ))}
                                {s.lines.length === 0 && <p className="text-xs text-muted-foreground">Tidak ada baris. Komponen gaji karyawan ini masih 0.</p>}
                              </div>
                              {canManage && detail.status === 'DRAFT' && <button onClick={() => setLineFor(s)} className="mt-2 text-xs text-primary flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> Tambah baris manual</button>}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {tab === 'komponen' && (
        profLoading ? <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div> : (
          <div className="bg-card border border-border rounded-2xl overflow-x-auto">
            <table className="ao-table w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground"><th className="px-3 py-2.5">Karyawan</th><th className="px-3 py-2.5 text-right">Gaji pokok</th><th className="px-3 py-2.5 text-right hidden sm:table-cell">Makan + transport / hari</th><th className="px-3 py-2.5 hidden md:table-cell">Potongan</th>{canManage && <th className="px-3 py-2.5">Aksi</th>}</tr></thead>
              <tbody>
                {profiles.length === 0 && <tr><td colSpan={5} className="px-3 py-10 text-center text-muted-foreground">Belum ada karyawan aktif. Tambahkan di halaman Karyawan.</td></tr>}
                {profiles.map((p) => (
                  <tr key={p.employeeId} onClick={() => canManage && editProfile(p)} className={`border-t border-border align-top ${canManage ? 'cursor-pointer hover:bg-muted/40' : ''}`}>
                    <td className="px-3 py-2.5"><div className="font-medium text-foreground">{p.name}</div><div className="text-[11px] text-muted-foreground">{EMPLOYEE_TYPE_LABEL[p.employeeType]}{!p.configured && <span className="ml-2 text-orange-600">belum diisi</span>}</div></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap">{rp(p.baseSalary)}</td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap hidden sm:table-cell">{rp(p.mealPerDay + p.transportPerDay)}</td>
                    <td className="px-3 py-2.5 text-xs text-muted-foreground hidden md:table-cell">alpha {rp(p.absentDeductionPerDay)}/hari<br />telat {rp(p.lateDeductionPerMinute)}/menit</td>
                    {canManage && <td className="px-3 py-2.5"><button onClick={(e) => { e.stopPropagation(); editProfile(p); }} className="h-8 px-3 bg-muted text-foreground text-xs font-medium rounded-md">Atur</button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {lineFor && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm p-5 space-y-4">
            <div className="flex items-start justify-between"><div><h2 className="text-base font-bold text-foreground">Baris manual</h2><p className="text-xs text-muted-foreground">{lineFor.employeeName}</p></div><button onClick={() => setLineFor(null)} aria-label="Tutup" className="p-1 text-muted-foreground"><X className="w-5 h-5" /></button></div>
            <div><label className={labelCls}>Jenis</label><select value={line.kind} onChange={(e) => setLine({ ...line, kind: e.target.value })} className={inputCls}><option value="EARNING">Tambahan (bonus, lembur)</option><option value="DEDUCTION">Potongan (BPJS, pajak, lainnya)</option></select></div>
            <div><label className={labelCls}>Keterangan</label><input value={line.label} onChange={(e) => setLine({ ...line, label: e.target.value })} maxLength={120} className={inputCls} /></div>
            <div><label className={labelCls}>Jumlah (Rp)</label><input type="number" min={1} step={1} value={line.amount} onChange={(e) => setLine({ ...line, amount: e.target.value })} className={inputCls} /></div>
            <div className="flex justify-end gap-2"><button onClick={() => setLineFor(null)} className="h-9 px-4 bg-muted text-foreground text-sm rounded-lg">Batal</button><button onClick={addLine} disabled={busy || !line.label.trim() || !(Number(line.amount) > 0)} className="h-9 px-4 ao-gradient-primary text-white text-sm font-medium rounded-xl disabled:opacity-60">Tambah</button></div>
          </div>
        </div>
      )}

      {profile && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-card border border-border rounded-2xl w-full max-w-md max-h-[90vh] overflow-y-auto p-5 space-y-4">
            <div className="flex items-start justify-between"><div><h2 className="text-base font-bold text-foreground">Komponen gaji</h2><p className="text-xs text-muted-foreground">{profile.name}. Berlaku untuk slip yang dihitung setelah ini.</p></div><button onClick={() => setProfile(null)} aria-label="Tutup" className="p-1 text-muted-foreground"><X className="w-5 h-5" /></button></div>
            {PROFILE_FIELDS.map((f) => (
              <div key={f.key}><label className={labelCls}>{f.label} (Rp)</label><input type="number" min={0} step={1} value={pForm[f.key] ?? ''} onChange={(e) => setPForm({ ...pForm, [f.key]: e.target.value })} className={inputCls} /></div>
            ))}
            <p className="text-[11px] text-muted-foreground">Potongan alpha dan terlambat yang diisi 0 berarti tidak ada potongan.</p>
            <div><label className={labelCls}>Catatan</label><input value={pForm.note ?? ''} onChange={(e) => setPForm({ ...pForm, note: e.target.value })} maxLength={255} className={inputCls} /></div>
            <div className="flex justify-end gap-2"><button onClick={() => setProfile(null)} className="h-9 px-4 bg-muted text-foreground text-sm rounded-lg">Batal</button><button onClick={saveProfile} disabled={busy} className="h-9 px-4 ao-gradient-primary text-white text-sm font-medium rounded-xl disabled:opacity-60">Simpan</button></div>
          </div>
        </div>
      )}
    </div>
  );
}
