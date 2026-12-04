'use client';

import { useMemo, useState } from 'react';
import { FileText, Download, Loader2 } from 'lucide-react';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery } from '@/lib/api/hooks';
import { EMPLOYEE_TYPE_LABEL, type AttendanceReportResponse, type EmployeeType } from '@/types/api/kepegawaian';

const currentMonth = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 7);
const hours = (m: number) => (m ? `${Math.floor(m / 60)}j ${m % 60}m` : '-');
const inputCls = 'px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground';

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
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><FileText className="h-5 w-5" /></span> Laporan Absensi
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">Rekap kehadiran per karyawan dalam satu bulan: hadir, terlambat, izin, sakit, alpa.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} className={inputCls} aria-label="Bulan" />
          <select value={type} onChange={(e) => setType(e.target.value as '' | EmployeeType)} className={inputCls} aria-label="Jenis karyawan">
            <option value="">Semua jenis</option>
            {(Object.keys(EMPLOYEE_TYPE_LABEL) as EmployeeType[]).map((t) => <option key={t} value={t}>{EMPLOYEE_TYPE_LABEL[t]}</option>)}
          </select>
          <button onClick={exportCsv} disabled={!rows.length} className="ao-gradient-primary inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-semibold text-white disabled:opacity-50">
            <Download className="w-4 h-4" /> Unduh CSV
          </button>
        </div>
      </div>

      <LoadError error={loadError} onRetry={() => refetch()} />

      <div className="bg-card border border-border rounded-xl overflow-x-auto">
        {isLoading ? (
          <div className="p-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : rows.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">Belum ada data absensi atau jadwal pada bulan ini.</p>
        ) : (
          <table className="ao-table w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="px-3 py-2">Nama</th>
                <th className="px-3 py-2 hidden sm:table-cell">Jenis</th>
                <th className="px-3 py-2 text-right">Jadwal</th>
                <th className="px-3 py-2 text-right">Hadir</th>
                <th className="px-3 py-2 text-right">Telat</th>
                <th className="px-3 py-2 text-right hidden md:table-cell">Izin</th>
                <th className="px-3 py-2 text-right hidden md:table-cell">Sakit</th>
                <th className="px-3 py-2 text-right">Alpa</th>
                <th className="px-3 py-2 text-right">Belum tercatat</th>
                <th className="px-3 py-2 text-right hidden sm:table-cell">Jam kerja</th>
                <th className="px-3 py-2 text-right hidden md:table-cell">Ditandai</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.employeeId} className="border-t border-border">
                  <td className="px-3 py-2 font-medium text-foreground">{r.employeeName}</td>
                  <td className="px-3 py-2 hidden sm:table-cell text-muted-foreground">{EMPLOYEE_TYPE_LABEL[r.employeeType]}</td>
                  <td className="px-3 py-2 text-right">{r.scheduledDays}</td>
                  <td className="px-3 py-2 text-right text-emerald-600">{r.present}</td>
                  <td className="px-3 py-2 text-right text-amber-600">{r.late ? `${r.late} (${r.lateMinutes}m)` : '-'}</td>
                  <td className="px-3 py-2 text-right hidden md:table-cell">{r.leave || '-'}</td>
                  <td className="px-3 py-2 text-right hidden md:table-cell">{r.sick || '-'}</td>
                  <td className="px-3 py-2 text-right text-red-600">{r.absent || '-'}</td>
                  <td className="px-3 py-2 text-right">{r.unrecorded || '-'}</td>
                  <td className="px-3 py-2 text-right hidden sm:table-cell">{hours(r.workMinutes)}</td>
                  <td className="px-3 py-2 text-right hidden md:table-cell">{r.flagged || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
