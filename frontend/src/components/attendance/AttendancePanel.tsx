'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, LogIn, LogOut, MapPin, RefreshCw, ScanFace, ShieldAlert, X } from 'lucide-react';
import { apiAdmin } from '@/lib/api/client';
import { cn } from '@/lib/utils';

interface WorkLocation { name: string; latitude: number; longitude: number; radiusMeters: number }
interface AttendanceState {
  phase: 'READY' | 'IN' | 'DONE' | 'NONE' | string;
  face: { enrolled: boolean; photo: string | null };
  current: { checkInAt?: string; shiftName?: string | null; lateMinutes?: number } | null;
  currentShift: { requirePhoto: boolean; workLocation: WorkLocation | null } | null;
  shift: { name: string; start: string; end: string; requirePhoto: boolean; isOnCall: boolean; location: WorkLocation | null } | null;
  history: Array<{ id: string; workDate: string; status?: string; checkInAt?: string | null; checkOutAt?: string | null; lateMinutes?: number }>;
}
interface Fix { lat: number; lng: number; accuracy: number }

const btn = 'inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl text-sm font-semibold transition disabled:opacity-50 disabled:cursor-not-allowed';
const btnPrimary = cn(btn, 'ao-gradient-primary text-white shadow-sm hover:bg-[var(--primary-hover)]');
const btnSecondary = cn(btn, 'border border-border bg-card text-foreground hover:border-primary/40');

function distanceMeters(a: number, b: number, c: number, d: number) {
  const R = 6371000;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(c - a);
  const dLng = rad(d - b);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const clock = (iso?: string | null) => {
  const d = iso ? new Date(iso) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '-';
};

/** Live camera capture. No file picker: the photo can only come from the camera. */
function SelfieCamera({ title, onCapture, onClose }: { title: string; onCapture: (blob: Blob) => void; onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('unsupported');
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch {
        setError('Kamera tidak bisa dibuka. Izinkan akses kamera dan pastikan halaman dibuka lewat HTTPS.');
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const snap = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 960 / v.videoWidth);
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext('2d')?.drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((b) => { if (b) onCapture(b); }, 'image/jpeg', 0.8);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-sm rounded-2xl bg-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Tutup" className="h-9 w-9 flex items-center justify-center rounded-lg hover:bg-muted"><X className="h-4 w-4" /></button>
        </div>
        {error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : (
          <video ref={videoRef} playsInline muted className="w-full aspect-[3/4] rounded-xl bg-black object-cover [transform:scaleX(-1)]" />
        )}
        <button type="button" onClick={snap} disabled={!ready} className={cn(btnPrimary, 'w-full')}>
          <Camera className="h-4 w-4" /> Ambil foto
        </button>
      </div>
    </div>
  );
}

export default function AttendancePanel() {
  const [state, setState] = useState<AttendanceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fix, setFix] = useState<Fix | null>(null);
  const [gpsNote, setGpsNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [camera, setCamera] = useState<null | 'face' | 'in' | 'out'>(null);
  const wasInside = useRef(false);

  const load = useCallback(async () => {
    try {
      const res = await apiAdmin<AttendanceState & { success?: boolean }>('/api/attendance/me');
      setState(res);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat absensi');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Posisi dibaca terus selama halaman terbuka.
  useEffect(() => {
    if (!('geolocation' in navigator)) { setGpsNote('Perangkat ini tidak mendukung GPS.'); return; }
    const id = navigator.geolocation.watchPosition(
      (p) => { setFix({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }); setGpsNote(null); },
      (err) => setGpsNote(err.code === 1 ? 'Izin lokasi ditolak. Izinkan lokasi di pengaturan browser.' : 'Lokasi belum terbaca. Aktifkan GPS.'),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, []);

  const location: WorkLocation | null = state
    ? state.phase === 'READY' ? state.shift?.location ?? null : state.phase === 'IN' ? state.currentShift?.workLocation ?? null : null
    : null;
  const distance = location && fix ? distanceMeters(fix.lat, fix.lng, location.latitude, location.longitude) : null;
  const inside = distance !== null && location !== null && distance <= location.radiusMeters;
  const outside = distance !== null && location !== null && distance > location.radiusMeters;
  const faceEnrolled = !!state?.face.enrolled;
  const requirePhoto = state?.phase === 'READY' ? !!state.shift?.requirePhoto : !!state?.currentShift?.requirePhoto;
  const needsFace = !faceEnrolled && requirePhoto;

  // Kabari sekali saat baru masuk radius.
  useEffect(() => {
    const entered = inside && !wasInside.current;
    wasInside.current = inside;
    if (entered && state?.phase === 'READY' && location) {
      setMessage({ ok: true, text: `Anda sudah di area absen (${location.name}). Silakan absen masuk.` });
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification('Anda sudah di area absen', { body: `Anda berada dalam radius ${location.name}. Silakan absen masuk sekarang.` }); } catch { /* abaikan */ }
      }
    }
  }, [inside, state?.phase, location]);

  useEffect(() => {
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
  }, []);

  const send = async (path: string, photo: Blob | null, withPoint: boolean) => {
    setBusy(true);
    setMessage(null);
    try {
      const form = new FormData();
      if (withPoint && fix) {
        form.set('lat', String(fix.lat));
        form.set('lng', String(fix.lng));
        form.set('accuracy', String(fix.accuracy));
      }
      if (photo) form.set('photo', photo, 'selfie.jpg');
      await apiAdmin(path, { method: 'POST', body: form });
      await load();
      return true;
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : 'Gagal mengirim' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onCaptured = async (blob: Blob) => {
    const mode = camera;
    setCamera(null);
    if (mode === 'face') {
      if (await send('/api/attendance/me/face', blob, false)) setMessage({ ok: true, text: 'Foto wajah terdaftar.' });
    } else if (mode === 'in') {
      if (await send('/api/attendance/me/check-in', blob, true)) setMessage({ ok: true, text: 'Absen masuk berhasil.' });
    } else if (mode === 'out') {
      if (await send('/api/attendance/me/check-out', blob, true)) setMessage({ ok: true, text: 'Absen pulang berhasil.' });
    }
  };

  const punch = async (kind: 'in' | 'out') => {
    if (requirePhoto) { setCamera(kind); return; }
    const path = kind === 'in' ? '/api/attendance/me/check-in' : '/api/attendance/me/check-out';
    if (await send(path, null, true)) setMessage({ ok: true, text: kind === 'in' ? 'Absen masuk berhasil.' : 'Absen pulang berhasil.' });
  };

  if (loading) return <div className="flex items-center justify-center py-16 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" /></div>;
  if (error || !state) {
    return (
      <div className="ao-card p-5 space-y-3">
        <p className="text-sm text-destructive">{error || 'Absensi tidak tersedia'}</p>
        <button type="button" onClick={load} className={btnSecondary}><RefreshCw className="h-4 w-4" /> Coba lagi</button>
      </div>
    );
  }

  const phase = state.phase;
  const cur = state.current;

  return (
    <div className="mx-auto max-w-xl space-y-4">
      {message && (
        <div className={cn('rounded-xl border px-4 py-3 text-sm', message.ok ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'border-destructive/30 bg-destructive/10 text-destructive')} role="status">
          {message.text}
        </div>
      )}

      {!faceEnrolled && (phase === 'READY' || phase === 'IN') && (
        <section className="ao-card p-4 space-y-3">
          <div className="flex items-start gap-3">
            <ScanFace className="mt-0.5 h-5 w-5 text-amber-500" />
            <div>
              <h3 className="text-sm font-semibold">Daftarkan foto wajah</h3>
              <p className="text-sm text-muted-foreground">Foto ini menjadi acuan admin saat memeriksa selfie absen. Diambil langsung dari kamera, hanya sekali.</p>
            </div>
          </div>
          <button type="button" disabled={busy} onClick={() => setCamera('face')} className={cn(btnPrimary, 'w-full')}><Camera className="h-4 w-4" /> Ambil foto wajah</button>
        </section>
      )}

      {location && (phase === 'READY' || phase === 'IN') && (
        <section className="ao-card p-4 space-y-2">
          <div className="flex items-start gap-3">
            <MapPin className={cn('mt-0.5 h-5 w-5', inside ? 'text-emerald-500' : outside ? 'text-destructive' : 'text-muted-foreground')} />
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold">{location.name}</h3>
              <p className="text-sm">
                {distance === null
                  ? 'Membaca lokasi...'
                  : inside
                    ? `Di dalam radius, ${Math.round(distance)} m dari titik lokasi`
                    : `Di luar radius, ${Math.round(distance - location.radiusMeters)} m dari batas`}
              </p>
              <p className="text-xs text-muted-foreground">
                Radius absen {location.radiusMeters} m{fix ? `, akurasi GPS ${Math.round(fix.accuracy)} m` : ''}
              </p>
              {gpsNote && <p className="mt-1 text-xs text-destructive">{gpsNote}</p>}
            </div>
          </div>
        </section>
      )}

      {phase === 'READY' && state.shift && (
        <section className="ao-card p-4 space-y-3">
          <div>
            <h3 className="text-sm font-semibold">{state.shift.name}</h3>
            <p className="text-sm text-muted-foreground">
              {state.shift.isOnCall ? `Siaga 24 jam, mulai ${clock(state.shift.start)}` : `${clock(state.shift.start)} - ${clock(state.shift.end)}`}
              {state.shift.requirePhoto ? '. Perlu selfie langsung dari kamera.' : ''}
            </p>
          </div>
          <button type="button" disabled={busy || outside || needsFace || (!!location && !fix)} onClick={() => punch('in')} className={cn(btnPrimary, 'w-full')}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />} Absen masuk
          </button>
          {outside && <p className="text-xs text-muted-foreground">Anda di luar radius lokasi kerja. Datang ke lokasi untuk absen.</p>}
          {needsFace && <p className="text-xs text-muted-foreground">Daftarkan foto wajah dulu sebelum absen.</p>}
        </section>
      )}

      {phase === 'IN' && cur && (
        <section className="ao-card p-4 space-y-3">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-500" />
            <div>
              <h3 className="text-sm font-semibold">Sedang bertugas</h3>
              <p className="text-sm text-muted-foreground">
                {cur.shiftName || 'Shift'}, masuk {clock(cur.checkInAt)}
                {cur.lateMinutes ? `. Terlambat ${cur.lateMinutes} menit` : ''}
              </p>
            </div>
          </div>
          <button type="button" disabled={busy || outside || needsFace || (!!location && !fix)} onClick={() => punch('out')} className={cn(btnPrimary, 'w-full')}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />} Absen pulang
          </button>
          {outside && <p className="text-xs text-muted-foreground">Absen pulang juga harus di dalam radius lokasi kerja.</p>}
        </section>
      )}

      {phase === 'DONE' && (
        <section className="ao-card p-4 text-sm text-muted-foreground">Absen hari ini sudah selesai.</section>
      )}
      {(phase === 'NONE' || (!state.shift && phase === 'READY')) && (
        <section className="ao-card p-4 flex items-start gap-3 text-sm text-muted-foreground">
          <ShieldAlert className="mt-0.5 h-5 w-5" /> Belum ada shift untuk Anda hari ini. Hubungi admin bila ini keliru.
        </section>
      )}

      {state.history.length > 0 && (
        <section className="ao-card p-4">
          <h3 className="mb-2 text-sm font-semibold">Riwayat 14 hari</h3>
          <ul className="divide-y divide-border">
            {state.history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>{h.workDate}</span>
                <span className="text-muted-foreground tabular-nums">{clock(h.checkInAt)} - {clock(h.checkOutAt)}{h.lateMinutes ? `, telat ${h.lateMinutes} mnt` : ''}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {camera && (
        <SelfieCamera
          title={camera === 'face' ? 'Foto wajah acuan' : camera === 'in' ? 'Selfie absen masuk' : 'Selfie absen pulang'}
          onCapture={onCaptured}
          onClose={() => setCamera(null)}
        />
      )}
    </div>
  );
}
