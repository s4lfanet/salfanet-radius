'use client';

import { useState } from 'react';
import { CheckCircle2, Download, ExternalLink, Hammer, Lock, RefreshCw, XCircle } from 'lucide-react';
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
  defaultRepo: string;
  repo: string;
  hasToken: boolean;
  flutterVersion: string;
  server: {
    preflight: { ready: boolean; flutter: boolean; androidSdk: boolean; java17: boolean; git: boolean; freeDiskGb: number | null; ramGb: number; warnings: string[] };
    job: { kind: 'prepare' | 'build'; role?: string; startedAt: string; finishedAt?: string; status: 'running' | 'done' | 'failed' } | null;
    log: string;
    built: { role: string; version?: string; builtAt: string; files: { abi: string; size: number }[] }[];
  };
}

interface ForkRun {
  status: string;
  conclusion: string | null;
  url: string;
  createdAt: string;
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
  const [mode, setMode] = useState<'server' | 'github'>('server');
  const [busy, setBusy] = useState(false);
  const [repo, setRepo] = useState<string | null>(null);
  const [token, setToken] = useState('');
  const [polling, setPolling] = useState(false);
  const query = useApiQuery<State>('/api/admin/apk/selfbuild', { refetchInterval: polling ? 4000 : false });
  const forkQuery = useApiQuery<{ success: boolean; run: ForkRun | null }>('/api/admin/apk/selfbuild/fork', {
    enabled: mode === 'github' && !!query.data?.repo && !!query.data?.hasToken,
    refetchInterval: 15000,
  });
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
      if (mode === 'github') await forkQuery.refetch();
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Gagal menjalankan perintah.');
    } finally {
      setBusy(false);
    }
  };
  const post = (path: string, body?: object) => apiAdmin(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined });

  if (!state) {
    return (
      <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4 flex items-center gap-2 text-slate-400 text-xs">
        <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Memuat Build sendiri…
      </div>
    );
  }

  const run = forkQuery.data?.run;
  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4 space-y-3">
      <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold">
        <Hammer className="w-3.5 h-3.5 text-cyan-400" /> Build Aplikasi Native Sendiri
      </div>
      <p className="text-[11px] text-slate-400">
        Bangun aplikasi Flutter (admin, pelanggan, kolektor, agen, teknisi) untuk server Anda sendiri. Alamat API terkunci ke
        server ini dan tidak bisa diubah di sini. Build GitHub utama tidak terpengaruh.
      </p>

      <label className="block">
        <span className="flex items-center gap-1.5 text-[11px] text-slate-400 mb-1"><Lock className="w-3 h-3" /> Alamat API (terkunci)</span>
        <input readOnly disabled value={state.lockedUrl || 'Belum terdeteksi: isi Base URL di Pengaturan Perusahaan'} className="w-full rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-mono text-slate-300 disabled:opacity-80" />
      </label>

      <div className="flex rounded-lg border border-slate-600 p-0.5 w-fit" role="group" aria-label="Cara build">
        {([['server', 'Di server ini'], ['github', 'Di GitHub saya']] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={mode === key} onClick={() => setMode(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium ${mode === key ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'}`}>
            {label}
          </button>
        ))}
      </div>

      {mode === 'server' && pre && (
        <div className="space-y-3">
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <Check ok={pre.flutter} label={`Flutter ${state.flutterVersion}`} />
            <Check ok={pre.androidSdk} label="Android SDK" />
            <Check ok={pre.java17} label="JDK 17+" />
            <Check ok={pre.git} label="Git" />
          </ul>
          <p className="text-[11px] text-slate-400">Disk kosong {pre.freeDiskGb ?? '?'} GB, RAM {pre.ramGb} GB. Satu build memakai sekitar 3-4 GB RAM dan 10-25 menit; jalan berprioritas rendah, satu per satu.</p>
          {pre.warnings.map((w) => <p key={w} className="text-[11px] text-amber-400">{w}</p>)}
          {!pre.ready ? (
            <button disabled={busy || running} onClick={() => call(() => post('/api/admin/apk/selfbuild/server', { action: 'prepare' }), 'Penyiapan alat build dimulai.')}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-50">
              Siapkan alat build (unduh ±1-2 GB)
            </button>
          ) : (
            <div className="flex flex-wrap gap-2">
              {APPS.map(([key, label]) => (
                <button key={key} disabled={busy || running || !state.lockedUrl} onClick={() => call(() => post('/api/admin/apk/selfbuild/server', { action: 'build', role: key }), `Build ${label} dimulai.`)}
                  className="px-3 py-2 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-50">
                  Build {label}
                </button>
              ))}
            </div>
          )}
          {job && (
            <p className="text-[11px] text-slate-300">
              {job.kind === 'prepare' ? 'Penyiapan alat' : `Build ${job.role}`}: {job.status === 'running' ? 'berjalan…' : job.status === 'done' ? 'selesai' : 'gagal'}
            </p>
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

      {mode === 'github' && (
        <div className="space-y-3">
          <p className="text-[11px] text-slate-400">
            Fork <span className="font-mono">{state.defaultRepo}</span> ke akun GitHub Anda, aktifkan tab Actions, lalu isi data di bawah. Tombol Build menjalankan workflow
            “Build Native APKs” di fork Anda dengan alamat API server ini. Hasilnya muncul di rilis <span className="font-mono">apk-latest</span> milik fork dan menjadi sumber
            pembaruan aplikasi bila sumbernya GitHub. Agar APK bisa saling menimpa, tambahkan secrets <span className="font-mono">ANDROID_KEYSTORE_BASE64</span>, <span className="font-mono">KEYSTORE_PASSWORD</span>, <span className="font-mono">KEY_ALIAS</span>, <span className="font-mono">KEY_PASSWORD</span> di fork.
          </p>
          <div className="grid sm:grid-cols-2 gap-2">
            <input value={repo ?? state.repo} onChange={(e) => setRepo(e.target.value)} placeholder="pemilik/salfanet-radius" aria-label="Repo fork GitHub" className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs text-white" />
            <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder={state.hasToken ? 'Token tersimpan (isi untuk mengganti)' : 'Token GitHub (Actions + Contents: write)'} aria-label="Token GitHub" autoComplete="off" className="rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs text-white" />
          </div>
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => call(async () => { await apiAdmin('/api/admin/apk/selfbuild', { method: 'PUT', body: JSON.stringify({ repo: repo ?? state.repo, token }) }); setToken(''); setRepo(null); }, 'Pengaturan fork disimpan.')}
              className="px-3 py-2 rounded-lg text-xs font-medium border border-slate-600 text-slate-200 hover:text-white disabled:opacity-50">Simpan</button>
            <button disabled={busy || !state.repo || !state.hasToken || !state.lockedUrl} onClick={() => call(() => post('/api/admin/apk/selfbuild/fork'), 'Build di GitHub fork dimulai.')}
              className="px-3 py-2 rounded-lg text-xs font-medium bg-cyan-600 hover:bg-cyan-500 text-white disabled:opacity-50">Build di GitHub saya</button>
            {(state.repo || state.hasToken) && (
              <button disabled={busy} onClick={() => call(async () => { await apiAdmin('/api/admin/apk/selfbuild', { method: 'PUT', body: JSON.stringify({ clear: true }) }); setRepo(null); }, 'Fork dihapus; pembaruan kembali ke repo bawaan.')}
                className="px-3 py-2 rounded-lg text-xs font-medium text-red-400 hover:text-red-300 disabled:opacity-50">Hapus pengaturan</button>
            )}
          </div>
          {forkQuery.error && <p className="text-[11px] text-red-400">{forkQuery.error instanceof Error ? forkQuery.error.message : 'Gagal memeriksa fork.'}</p>}
          {run && (
            <a href={run.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[11px] text-cyan-400 hover:text-cyan-300">
              <ExternalLink className="w-3 h-3" /> Build terakhir: {run.status === 'completed' ? (run.conclusion === 'success' ? 'berhasil' : `gagal (${run.conclusion})`) : 'berjalan…'}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
