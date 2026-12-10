'use client';

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Download, Hammer, Lock, RefreshCw, XCircle } from 'lucide-react';
import { apiAdmin } from '@/lib/api';
import { useApiQuery } from '@/lib/api/hooks';
import { showError, showSuccess } from '@/lib/sweetalert';

const APPS = [
  ['admin', 'Admin'],
  ['customer', 'Pelanggan'],
  ['collector', 'Kolektor'],
  ['agent', 'Agen'],
  ['technician', 'Teknisi'],
] as const;

interface State {
  success: boolean;
  lockedUrl: string;
  flutterVersion: string;
  server: {
    preflight: { ready: boolean; flutter: boolean; androidSdk: boolean; java17: boolean; git: boolean; freeDiskGb: number | null; ramGb: number; swapGb: number; warnings: string[]; blocked: boolean };
    job: { kind: 'build'; role?: string; startedAt: string; finishedAt?: string; status: 'running' | 'done' | 'failed' } | null;
    log: string;
    hint: string | null;
    built: { role: string; version?: string; builtAt: string; files: { abi: string; size: number }[] }[];
  };
}

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`;

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-1.5 text-xs text-slate-300">
      {ok ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : <XCircle className="w-3.5 h-3.5 text-red-400" />}
      {label}
    </li>
  );
}

export default function SelfBuildPanel() {
  const [busy, setBusy] = useState(false);
  const [appName, setAppName] = useState('');
  const [useLogo, setUseLogo] = useState(false);
  const [polling, setPolling] = useState(false);
  const query = useApiQuery<State>('/api/admin/apk/selfbuild', { refetchInterval: polling ? 4000 : false });
  const state = query.data;
  const pre = state?.server.preflight;
  const job = state?.server.job;
  const running = job?.status === 'running';
  if (polling !== running) setPolling(running);

  const call = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    try {
      await fn();
      if (ok) showSuccess(ok);
      await query.refetch();
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Gagal menjalankan perintah.');
    } finally {
      setBusy(false);
    }
  };

  if (!state) {
    return (
      <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4 flex items-center gap-2 text-slate-400 text-xs">
        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Memuat Build sendiri…
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4 space-y-3">
      <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold">
        <Hammer className="w-3.5 h-3.5 text-cyan-400" /> Build Aplikasi Native Sendiri
      </div>
      <p className="text-[11px] text-slate-400">
        Bangun aplikasi Flutter (admin, pelanggan, kolektor, agen, teknisi) langsung di server ini. Alamat API terkunci ke
        server ini dan tidak bisa diubah.
      </p>

      <label className="block">
        <span className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1"><Lock className="w-3 h-3" /> Alamat API (terkunci)</span>
        <input readOnly disabled value={state.lockedUrl || 'Belum terdeteksi: isi Base URL di Pengaturan Perusahaan'} className="w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-mono text-slate-300 disabled:opacity-80" />
      </label>

      {pre && (
        <div className="space-y-3">
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <Check ok={pre.flutter} label={`Flutter ${state.flutterVersion}`} />
            <Check ok={pre.androidSdk} label="Android SDK" />
            <Check ok={pre.java17} label="JDK 17+" />
            <Check ok={pre.git} label="Git" />
          </ul>
          <p className="text-[11px] text-slate-400">Disk kosong {pre.freeDiskGb ?? '?'} GB, RAM {pre.ramGb} GB, swap {pre.swapGb} GB. Satu build memakai sekitar 3-4 GB RAM dan 10-25 menit; jalan berprioritas rendah, satu per satu.</p>
          {pre.warnings.length > 0 && (
            <div role="alert" className={`flex gap-2 rounded-lg border p-3 ${pre.blocked ? 'border-red-500/50 bg-red-500/10' : 'border-amber-500/50 bg-amber-500/10'}`}>
              <AlertTriangle className={`w-4 h-4 shrink-0 mt-0.5 ${pre.blocked ? 'text-red-400' : 'text-amber-400'}`} />
              <div className="space-y-1">
                <p className={`text-xs font-semibold ${pre.blocked ? 'text-red-300' : 'text-amber-300'}`}>{pre.blocked ? 'Server belum cukup untuk build' : 'Sumber daya server mepet'}</p>
                {pre.warnings.map((w) => <p key={w} className="text-[11px] text-slate-200">{w}</p>)}
              </div>
            </div>
          )}
          <label className="block space-y-1">
            <span className="text-[11px] text-slate-400">Nama aplikasi di HP (opsional, kosongkan untuk nama bawaan)</span>
            <input
              value={appName}
              maxLength={30}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="Contoh: Kolektor Salfa Net"
              className="w-full sm:w-72 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={useLogo} onChange={(e) => setUseLogo(e.target.checked)} />
            Pakai logo perusahaan (Pengaturan Perusahaan) sebagai ikon aplikasi
          </label>
          <div className="flex flex-wrap gap-2">
            {APPS.map(([key, label]) => (
              <button key={key} disabled={busy || running || !state.lockedUrl || pre.blocked} onClick={() => call(() => apiAdmin('/api/admin/apk/selfbuild/server', { method: 'POST', body: JSON.stringify({ role: key, appName, useLogo }) }), `Build ${label} dimulai.`)}
                className="px-3 py-2 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-50">
                Build {label}
              </button>
            ))}
          </div>
          {!pre.ready && <p className="text-[11px] text-slate-400">Alat yang belum ada (JDK, Flutter, Android SDK) diunduh otomatis ke server pada build pertama, sekitar 1-2 GB dan beberapa menit tambahan.</p>}
          {job && (
            <p className="text-[11px] text-slate-300">
              Build {job.role}: {job.status === 'running' ? 'berjalan…' : job.status === 'done' ? 'selesai' : 'gagal'}
            </p>
          )}
          {state.server.hint && (
            <div role="alert" className="flex gap-2 rounded-lg border border-red-500/50 bg-red-500/10 p-3">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <p className="text-xs text-slate-100">{state.server.hint}</p>
            </div>
          )}
          {state.server.log && job && job.status !== 'done' && (
            <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 border border-slate-800 p-2 text-[10px] text-slate-400 whitespace-pre-wrap">{state.server.log}</pre>
          )}
          {state.server.built.length > 0 && (
            <div className="space-y-1.5">
              {state.server.built.map((b) => (
                <div key={b.role} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700/60 bg-slate-800/40 px-3 py-2">
                  <span className="text-xs text-white font-medium">{APPS.find(([k]) => k === b.role)?.[1]} {b.version}</span>
                  {b.files.map((f) => (
                    <a key={f.abi} href={`/api/admin/apk/selfbuild/file?role=${b.role}&abi=${f.abi}`} className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300">
                      <Download className="w-3 h-3" /> {f.abi} ({mb(f.size)})
                    </a>
                  ))}
                </div>
              ))}
              <p className="text-[11px] text-slate-500">Ditandatangani dengan keystore server ini. Cadangkan <span className="font-mono">/var/data/salfanet/selfbuild/release.keystore</span> dan <span className="font-mono">keystore.env</span>; tanpa itu build berikutnya tidak bisa menimpa instalasi lama. Aplikasi dari GitHub utama berbeda tanda tangan, jadi hapus dulu sebelum memasang.</p>
            </div>
          )}
        </div>
      )}

    </div>
  );
}
