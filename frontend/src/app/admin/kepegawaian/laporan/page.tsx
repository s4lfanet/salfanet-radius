'use client';

import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery } from '@/lib/api/hooks';
import { PageHeader, Panel, EmptyState, LoadingBlock, KV, btnPrimary, inputCls } from '@/components/kepegawaian/ui';
import { EMPLOYEE_TYPE_LABEL, type AttendanceReportResponse, type EmployeeType } from '@/types/api/kepegawaian';

const currentMonth = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7);
const hours = (m: number) => (m ? `${Math.floor(m / 60)}j ${m % 60}m` : '-');

/** Quote a CSV cell and neutralise spreadsheet formulas. */
const cell = (v: string | number) => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function LaporanAbsensiPage() {
  const [month, setMonth] = useState(currentMonth());
  const [type, setType] = useState<'' | EmployeeType>('');
  const { data, isLoading, error: loadError, refetch } = useApiQuery<AttendanceReportResponse>('/api/admin/attendance/report', {
    params: { month, ...(type ? { type } : {}) },
    staleTime: 15000,
  });
  const rows = useMemo(() => data?.rows || [], [data]);

  const exportCsv = () => {
    const head = ['Nama', 'Jenis', 'Hari terjadwal', 'Hadir', 'Terlambat', 'Menit terlambat', 'Izin', 'Sakit', 'Alpa', 'Belum tercatat', 'Jam kerja (menit)', 'Ditandai'];
    const lines = rows.map((r) => [r.employeeName, EMPLOYEE_TYPE_LABEL[r.employeeType] || r.employeeType, r.scheduledDays, r.present, r.late, r.lateMinutes, r.leave, r.sick, r.absent, r.unrecorded, r.workMinutes, r.flagged].map(cell).join(','));
    const csv = '﻿' + [head.map(cell).join(','), ...lines].join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-absensi-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Laporan absensi"
        description="Rekap kehadiran per karyawan dalam satu bulan: hadir, terlambat, izin, sakit, alpa."
        actions={
          <button onClick={exportCsv} disabled={!rows.length} className={btnPrimary}>
            <Download className="h-4 w-4" /> Unduh CSV
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-2 sm:flex">
        <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={`${inputCls} sm:w-44`} aria-label="Bulan" />
        <select value={type} onChange={(e) => setType(e.target.value as '' | EmployeeType)} className={`${inputCls} sm:w-44`} aria-label="Jenis karyawan">
          <option value="">Semua jenis</option>
          {(Object.keys(EMPLOYEE_TYPE_LABEL) as EmployeeType[]).map((t) => <option key={t} value={t}>{EMPLOYEE_TYPE_LABEL[t]}</option>)}
        </select>
      </div>

      <LoadError error={loadError} onRetry={() => refetch()} />

      {isLoading ? (
        <LoadingBlock />
      ) : rows.length === 0 ? (
        <Panel><EmptyState title="Belum ada data" hint="Tidak ada absensi atau jadwal pada bulan ini." /></Panel>
      ) : (
        <>
          <Panel className="hidden overflow-x-auto md:block">
            <table className="ao-table w-full text-sm">
              <thead>
                <tr className="text-left">
                  <th className="px-4 py-2.5">Karyawan</th>
                  <th className="px-4 py-2.5 text-right">Jadwal</th>
                  <th className="px-4 py-2.5 text-right">Hadir</th>
                  <th className="px-4 py-2.5 text-right">Telat</th>
                  <th className="px-4 py-2.5 text-right">Izin</th>
                  <th className="px-4 py-2.5 text-right">Sakit</th>
                  <th className="px-4 py-2.5 text-right">Alpa</th>
                  <th className="px-4 py-2.5 text-right">Belum tercatat</th>
                  <th className="px-4 py-2.5 text-right">Jam kerja</th>
                  <th className="px-4 py-2.5 text-right">Ditandai</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border tabular-nums">
                {rows.map((r) => (
                  <tr key={r.employeeId}>
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{r.employeeName}</div>
                      <div className="text-xs text-muted-foreground">{EMPLOYEE_TYPE_LABEL[r.employeeType]}</div>
                    </td>
                    <td className="px-4 py-3 text-right">{r.scheduledDays}</td>
                    <td className="px-4 py-3 text-right">{r.present}</td>
                    <td className="px-4 py-3 text-right">{r.late ? `${r.late} (${r.lateMinutes}m)` : '-'}</td>
                    <td className="px-4 py-3 text-right">{r.leave || '-'}</td>
                    <td className="px-4 py-3 text-right">{r.sick || '-'}</td>
                    <td className={`px-4 py-3 text-right ${r.absent ? 'font-medium text-red-700 dark:text-red-400' : ''}`}>{r.absent || '-'}</td>
                    <td className="px-4 py-3 text-right">{r.unrecorded || '-'}</td>
                    <td className="px-4 py-3 text-right">{hours(r.workMinutes)}</td>
                    <td className="px-4 py-3 text-right">{r.flagged || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>

          <ul className="space-y-2 md:hidden">
            {rows.map((r) => (
              <li key={r.employeeId} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <div className="min-w-0 truncate font-medium text-foreground">{r.employeeName}</div>
                  <div className="shrink-0 text-xs text-muted-foreground">{EMPLOYEE_TYPE_LABEL[r.employeeType]}</div>
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-3 tabular-nums">
                  <KV label="Jadwal">{r.scheduledDays}</KV>
                  <KV label="Hadir">{r.present}</KV>
                  <KV label="Telat">{r.late ? `${r.late} (${r.lateMinutes}m)` : '-'}</KV>
                  <KV label="Izin">{r.leave || '-'}</KV>
                  <KV label="Sakit">{r.sick || '-'}</KV>
                  <KV label="Alpa">{r.absent || '-'}</KV>
                  <KV label="Belum tercatat">{r.unrecorded || '-'}</KV>
                  <KV label="Jam kerja">{hours(r.workMinutes)}</KV>
                  <KV label="Ditandai">{r.flagged || '-'}</KV>
                </dl>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
