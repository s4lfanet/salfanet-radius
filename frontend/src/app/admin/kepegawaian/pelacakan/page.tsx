'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { LocateFixed, MapPinned, RefreshCw, Loader2, BatteryLow, Coffee, WifiOff, Wifi } from 'lucide-react';
import { LoadError } from '@/components/kepegawaian/LoadError';
import { useApiQuery } from '@/lib/api/hooks';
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
  ONLINE: { label: 'Online', cls: 'text-emerald-600', Icon: Wifi },
  OFFLINE: { label: 'Tidak ada sinyal', cls: 'text-muted-foreground', Icon: WifiOff },
  BREAK: { label: 'Istirahat', cls: 'text-amber-600', Icon: Coffee },
} as const;

const inputCls = 'px-2 py-1.5 bg-card border border-border rounded-lg text-xs text-foreground';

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
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><MapPinned className="h-5 w-5" /></span> Pelacakan
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">Posisi teknisi dan kolektor yang sedang bertugas. Hanya selama shift, dengan persetujuan karyawan, dan berhenti saat istirahat.</p>
        </div>
        <button onClick={() => refetch()} aria-label="Muat ulang" className="h-8 px-3 bg-muted hover:bg-muted/70 text-foreground text-xs font-medium rounded-md flex items-center gap-1.5 self-start">
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
        </button>
      </div>
      <LoadError error={loadError} onRetry={() => refetch()} />

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 font-semibold">{counts.online} online</span>
        <span className="px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-600 font-semibold">{counts.brk} istirahat</span>
        <span className="px-2.5 py-1 rounded-full bg-muted text-muted-foreground font-semibold">{counts.off} tanpa sinyal</span>
        <span className={`px-2.5 py-1 rounded-full font-semibold flex items-center gap-1 ${me ? 'bg-blue-500/10 text-blue-600' : 'bg-muted text-muted-foreground'}`}>
          <LocateFixed className="w-3.5 h-3.5" />{me ? 'Lokasi saya aktif' : meError || 'Mencari lokasi saya...'}
        </span>
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <select value={histEmployee} onChange={(e) => { setHistEmployee(e.target.value); setSelected(null); }} aria-label="Riwayat rute karyawan" className={inputCls}>
            <option value="">Rute riwayat...</option>
            {trackable.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          {histEmployee && <input type="date" value={histDate} max={todayWib()} onChange={(e) => setHistDate(e.target.value)} aria-label="Tanggal rute" className={inputCls} />}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card border border-border rounded-2xl overflow-hidden h-[420px] lg:h-[560px]">
          <TrackingMap me={me} people={people} selectedId={selected} trail={trailPoints} onSelect={pickPerson} />
        </div>

        <div className="bg-card border border-border rounded-2xl p-3 space-y-2 max-h-[560px] overflow-y-auto">
          <h2 className="text-sm font-semibold text-foreground px-1">Sedang bertugas ({people.length})</h2>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
          ) : people.length === 0 ? (
            <p className="text-xs text-muted-foreground px-1 py-6 text-center">Belum ada karyawan yang absen masuk dengan pelacakan aktif.</p>
          ) : (
            people.map((p) => {
              const ui = STATUS_UI[p.status];
              const lowBattery = p.position?.battery !== null && p.position?.battery !== undefined && p.position.battery <= 15;
              return (
                <button
                  key={p.employeeId}
                  onClick={() => pickPerson(p.employeeId)}
                  className={`w-full text-left p-2.5 rounded-xl border transition-colors ${selected === p.employeeId ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium text-foreground truncate">{p.name}</span>
                    <span className={`flex items-center gap-1 text-[11px] font-semibold shrink-0 ${ui.cls}`}><ui.Icon className="w-3.5 h-3.5" />{ui.label}</span>
                  </div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {EMPLOYEE_TYPE_LABEL[p.employeeType]}{p.shiftName ? ` · ${p.shiftName}` : ''}{p.checkInAt ? ` · masuk ${hhmm(p.checkInAt)}` : ''}
                  </div>
                  <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5">
                    {p.lastSeenMinutes === null ? 'Belum ada titik lokasi' : `Terakhir ${p.lastSeenMinutes} menit lalu`}
                    {lowBattery && <span className="flex items-center gap-0.5 text-red-600"><BatteryLow className="w-3.5 h-3.5" />{p.position!.battery}%</span>}
                    {p.position?.flag && <span className="px-1.5 rounded bg-violet-500/10 text-violet-600">{p.position.flag === 'MOCK' ? 'lokasi palsu' : 'loncatan'}</span>}
                  </div>
                </button>
              );
            })
          )}
          {trailPath && (
            <p className="text-[11px] text-muted-foreground px-1 pt-1">
              {trailLoading ? 'Memuat rute...' : trailPoints.length === 0 ? 'Tidak ada titik rute pada shift ini.' : `${trailPoints.length} titik rute. Titik ungu bertanda untuk ditinjau.`}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
