'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { LocateFixed, RefreshCw, Loader2, BatteryLow } from 'lucide-react';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery } from '@/lib/api/hooks';
import { PageHeader, Panel, StatusPill, StatStrip, EmptyState, btnIcon, inputCls } from '@/components/kepegawaian/ui';
import {
  EMPLOYEE_TYPE_LABEL,
  type EmployeeListResponse,
  type LivePerson,
  type TrailResponse,
} from '@/types/api/kepegawaian';

const TrackingMap = dynamic(() => import('@/components/kepegawaian/TrackingMap'), {
  ssr: false,
  loading: () => <div className="h-full min-h-[360px] flex items-center justify-center"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>,
});

import type { MyLocation } from '@/components/kepegawaian/TrackingMap';

const WIB_MS = 7 * 3600000;
const todayWib = () => new Date(Date.now() + WIB_MS).toISOString().slice(0, 10);
const hhmm = (iso: string) => new Date(new Date(iso).getTime() + WIB_MS).toISOString().slice(11, 16);

const STATUS_UI = {
  ONLINE: { label: 'Online', tone: 'good' },
  OFFLINE: { label: 'Tanpa sinyal', tone: 'neutral' },
  BREAK: { label: 'Istirahat', tone: 'warn' },
} as const;

export default function PelacakanPage() {
  const { data, isLoading: loading, error: loadError, refetch, isFetching } = useApiQuery<{ people: LivePerson[]; staleMinutes: number }>(
    '/api/admin/tracking/live',
    { refetchInterval: 30000, staleTime: 10000 },
  );
  const { data: empData } = useApiQuery<EmployeeListResponse>('/api/admin/employees', { staleTime: 60000 });
  const people = data?.people || [];

  // Posisi admin sendiri, dari GPS/peramban perangkat yang membuka halaman ini.
  // Hanya ditampilkan di layar ini; tidak dikirim atau disimpan ke server.
  const [me, setMe] = useState<MyLocation | null>(null);
  const [meError, setMeError] = useState('');
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setMeError('Peramban tidak mendukung lokasi'); return; }
    const id = navigator.geolocation.watchPosition(
      (pos) => { setMeError(''); setMe({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy ?? null }); },
      (err) => setMeError(err.code === 1 ? 'Izin lokasi ditolak di peramban' : 'Lokasi saya belum tersedia'),
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  const [selected, setSelected] = useState<string | null>(null);
  const [histEmployee, setHistEmployee] = useState('');
  const [histDate, setHistDate] = useState(todayWib());

  const livePerson = people.find((p) => p.employeeId === selected) || null;
  const trailPath = histEmployee
    ? `/api/admin/tracking/trail?employeeId=${histEmployee}&date=${histDate}`
    : livePerson
      ? `/api/admin/tracking/trail?attendanceId=${livePerson.attendanceId}`
      : '';
  const { data: trail, isLoading: trailLoading } = useApiQuery<TrailResponse>(trailPath || '/api/admin/tracking/trail?none=1', {
    enabled: !!trailPath,
    refetchInterval: histEmployee ? undefined : 30000,
    staleTime: 10000,
  });
  const trailPoints = trailPath ? trail?.points || [] : [];

  const trackable = useMemo(() => (empData?.employees || []).filter((e) => e.trackingEnabled), [empData]);
  const counts = useMemo(() => ({
    online: people.filter((p) => p.status === 'ONLINE').length,
    brk: people.filter((p) => p.status === 'BREAK').length,
    off: people.filter((p) => p.status === 'OFFLINE').length,
  }), [people]);

  const pickPerson = (id: string) => {
    setHistEmployee('');
    setSelected((cur) => (cur === id ? null : id));
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Pelacakan"
        description="Posisi teknisi dan kolektor yang sedang bertugas. Hanya selama shift, dengan persetujuan karyawan, dan berhenti saat istirahat."
        actions={
          <button onClick={() => refetch()} aria-label="Muat ulang" className={btnIcon}>
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        }
      />
      <LoadError error={loadError} onRetry={() => refetch()} />

      <StatStrip
        items={[
          { label: 'Online', value: counts.online, tone: 'good' },
          { label: 'Istirahat', value: counts.brk, tone: 'warn' },
          { label: 'Tanpa sinyal', value: counts.off, tone: 'neutral' },
          { label: 'Lokasi saya', value: <span className="flex items-center gap-1.5 text-sm font-medium"><LocateFixed className="h-4 w-4 text-muted-foreground" />{me ? 'Aktif' : meError || 'Mencari...'}</span> },
        ]}
      />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <select value={histEmployee} onChange={(e) => { setHistEmployee(e.target.value); setSelected(null); }} aria-label="Riwayat rute karyawan" className={`${inputCls} sm:w-60`}>
          <option value="">Lihat rute riwayat</option>
          {trackable.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        {histEmployee && <input type="date" value={histDate} max={todayWib()} onChange={(e) => setHistDate(e.target.value)} aria-label="Tanggal rute" className={`${inputCls} sm:w-44`} />}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Panel className="h-[380px] overflow-hidden lg:h-[580px]">
          <TrackingMap me={me} people={people} selectedId={selected} trail={trailPoints} onSelect={pickPerson} />
        </Panel>

        <Panel title={`Sedang bertugas (${people.length})`} className="flex max-h-[580px] flex-col overflow-hidden">
          <div className="min-h-0 flex-1 overflow-y-auto">
            {loading ? (
              <div className="flex justify-center py-10"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
            ) : people.length === 0 ? (
              <EmptyState title="Belum ada yang bertugas" hint="Karyawan muncul di sini setelah absen masuk dengan pelacakan aktif." />
            ) : (
              <ul className="divide-y divide-border">
                {people.map((p) => {
                  const ui = STATUS_UI[p.status];
                  const lowBattery = p.position?.battery !== null && p.position?.battery !== undefined && p.position.battery <= 15;
                  return (
                    <li key={p.employeeId}>
                      <button
                        onClick={() => pickPerson(p.employeeId)}
                        aria-pressed={selected === p.employeeId}
                        className={`w-full px-4 py-3 text-left transition-colors ${selected === p.employeeId ? 'bg-primary/5' : 'hover:bg-muted/50'}`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-medium text-foreground">{p.name}</span>
                          <StatusPill tone={ui.tone}>{ui.label}</StatusPill>
                        </div>
                        <div className="mt-0.5 text-xs text-muted-foreground">
                          {EMPLOYEE_TYPE_LABEL[p.employeeType]}{p.shiftName ? ` · ${p.shiftName}` : ''}{p.checkInAt ? ` · masuk ${hhmm(p.checkInAt)}` : ''}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span>{p.lastSeenMinutes === null ? 'Belum ada titik lokasi' : `Terakhir ${p.lastSeenMinutes} menit lalu`}</span>
                          {lowBattery && <span className="flex items-center gap-1 text-red-700 dark:text-red-400"><BatteryLow className="h-3.5 w-3.5" />Baterai {p.position!.battery}%</span>}
                          {p.position?.flag && <span className="text-violet-700 dark:text-violet-400">{p.position.flag === 'MOCK' ? 'Lokasi palsu' : 'Loncatan'}</span>}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          {trailPath && (
            <p className="border-t border-border px-4 py-2.5 text-xs text-muted-foreground">
              {trailLoading ? 'Memuat rute...' : trailPoints.length === 0 ? 'Tidak ada titik rute pada shift ini.' : `${trailPoints.length} titik rute. Titik ungu bertanda untuk ditinjau.`}
            </p>
          )}
        </Panel>
      </div>
    </div>
  );
}
