'use client';

import { useState } from 'react';
import { Smartphone, CheckCircle2, Clock, RefreshCw, Upload, Bell, Trash2 } from 'lucide-react';
import { apiAdmin, buildUrl } from '@/lib/api';
import { useApiQuery } from '@/lib/api/hooks';
import { formatWIB } from '@/lib/timezone';
import SelfBuildPanel from './SelfBuildPanel';

// ─── types ────────────────────────────────────────────────────────────────────

// ─── helpers ─────────────────────────────────────────────────────────────────

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTime(iso?: string) {
  if (!iso) return '-';
  return formatWIB(iso, 'dd MMM yyyy HH:mm');
}

// ─── CopyButton ───────────────────────────────────────────────────────────────

// ─── published releases ──────────────────────────────────────────────────────

interface ApkRelease {
  target: 'customer' | 'admin' | 'collector' | 'agent' | 'technician';
  label: string;
  available: boolean;
  size?: number;
  updatedAt?: string;
  version?: string;
  uploadedBy?: string;
  note?: string;
  url?: string;
  versionCode?: number;
  versionName?: string;
  minVersionCode?: number;
}

/**
 * The APKs offered on the customer and admin login pages. Super Admin
 * uploads a release build here; the login pages pick it up at once, with
 * a new version id in the link so Cloudflare serves the new file.
 */
function ReleasePanel() {
  const query = useApiQuery<{ success: boolean; releases: ApkRelease[]; maxBytes: number }>('/api/admin/apk/release');
  const [progress, setProgress] = useState<Record<string, number | null>>({});
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [mandatory, setMandatory] = useState<Record<string, boolean>>({});
  const sourceQuery = useApiQuery<{ success: boolean; source: 'upload' | 'github' }>('/api/admin/apk/source');
  const [savingSource, setSavingSource] = useState(false);
  const [sourceError, setSourceError] = useState<string | null>(null);
  const source = sourceQuery.data?.source ?? 'upload';
  const changeSource = async (next: 'upload' | 'github') => {
    setSavingSource(true);
    setSourceError(null);
    try {
      await apiAdmin('/api/admin/apk/source', { method: 'PUT', body: JSON.stringify({ source: next }) });
      await sourceQuery.refetch();
    } catch (e) {
      setSourceError(e instanceof Error ? e.message : 'Gagal menyimpan sumber pembaruan.');
    } finally {
      setSavingSource(false);
    }
  };
  const releases = query.data?.releases ?? [];
  const maxBytes = query.data?.maxBytes ?? 50 * 1024 * 1024;

  const upload = (target: string, file: File) => {
    if (!file.name.toLowerCase().endsWith('.apk')) {
      setErrors((e) => ({ ...e, [target]: 'Pilih file berekstensi .apk.' }));
      return;
    }
    if (file.size > maxBytes) {
      setErrors((e) => ({ ...e, [target]: `Ukuran ${formatBytes(file.size)} melebihi batas ${formatBytes(maxBytes)}.` }));
      return;
    }
    setErrors((e) => ({ ...e, [target]: null }));
    setProgress((p) => ({ ...p, [target]: 0 }));
    const form = new FormData();
    form.append('target', target);
    form.append('file', file);
    if (notes[target]?.trim()) form.append('note', notes[target].trim());
    if (mandatory[target]) form.append('mandatory', '1');
    // XHR rather than fetch: a ~30 MB upload needs a progress bar.
    const xhr = new XMLHttpRequest();
    xhr.open('POST', buildUrl('/api/admin/apk/release'));
    xhr.withCredentials = true;
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) setProgress((p) => ({ ...p, [target]: Math.round((ev.loaded / ev.total) * 100) }));
    };
    xhr.onload = () => {
      setProgress((p) => ({ ...p, [target]: null }));
      let body: { success?: boolean; error?: string } = {};
      try { body = JSON.parse(xhr.responseText); } catch { /* non-JSON error page */ }
      if (xhr.status >= 200 && xhr.status < 300 && body.success) {
        setNotes((n) => ({ ...n, [target]: '' }));
        setMandatory((m) => ({ ...m, [target]: false }));
        query.refetch();
      } else {
        setErrors((e) => ({
          ...e,
          [target]: body.error || (xhr.status === 413 ? 'File terlalu besar untuk server.' : `Gagal mengunggah (HTTP ${xhr.status}).`),
        }));
      }
    };
    xhr.onerror = () => {
      setProgress((p) => ({ ...p, [target]: null }));
      setErrors((e) => ({ ...e, [target]: 'Koneksi terputus saat mengunggah.' }));
    };
    xhr.send(form);
  };

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4">
      <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold mb-1">
        <Upload className="w-3.5 h-3.5 text-cyan-400" /> Rilis APK di Halaman Login
      </div>
      <p className="text-[11px] text-slate-400 mb-3">
        APK yang diunggah di sini muncul sebagai tombol unduh di halaman login pelanggan dan admin, dan ditawarkan sebagai
        update di aplikasi yang sudah terpasang. Gunakan APK release aplikasi native (bukan hasil Build APK di bawah),
        maksimal {formatBytes(maxBytes)}. Nomor build harus lebih tinggi dari yang sekarang dan kunci tanda tangannya
        harus sama.
      </p>
      <div className="rounded-lg border border-slate-700/60 bg-slate-800/40 p-3 mb-3">
        <p className="text-xs font-semibold text-white mb-1">Sumber pembaruan di aplikasi</p>
        <p className="text-[11px] text-slate-400 mb-2">
          Dengan GitHub, aplikasi admin, pelanggan, kolektor, dan agen yang terpasang langsung ditawari build terbaru dari rilis
          <span className="font-mono"> apk-latest</span> (sesuai arsitektur HP), tanpa perlu mengunggah APK di sini. Pakai
          Unggahan sendiri bila APK Anda memakai logo, alamat server, atau kunci tanda tangan sendiri; build GitHub bisa
          ditolak Android bila kunci tanda tangannya berbeda. Bila GitHub tidak terjangkau, APK unggahan yang ditawarkan.
        </p>
        <div className="flex rounded-lg border border-slate-600 p-0.5 w-fit" role="group" aria-label="Sumber pembaruan">
          {([['upload', 'Unggahan sendiri'], ['github', 'GitHub']] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              aria-pressed={source === key}
              disabled={savingSource || sourceQuery.isLoading}
              onClick={() => source !== key && changeSource(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium disabled:opacity-60 ${source === key ? 'bg-cyan-600 text-white' : 'text-slate-300 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>
        {sourceError && <p className="text-xs text-red-400 mt-2">{sourceError}</p>}
      </div>
      {query.isLoading && (
        <div className="flex items-center gap-2 text-slate-400 text-xs"><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Memuat…</div>
      )}
      {query.error && <p className="text-xs text-red-400">Gagal memuat data rilis. Halaman ini khusus Super Admin.</p>}
      <div className="space-y-2">
        {releases.map((r) => {
          const busy = progress[r.target] != null;
          return (
            <div key={r.target} className="rounded-lg border border-slate-700/60 bg-slate-800/40 p-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white">{r.label}</p>
                  {r.available ? (
                    <p className="text-[11px] text-slate-400 mt-0.5 break-words">
                      {r.versionCode !== undefined && (
                        <span className="text-slate-200">
                          Versi {r.versionName ?? '-'} (build {r.versionCode}) ·{' '}
                        </span>
                      )}
                      {formatBytes(r.size ?? 0)} · diunggah {formatTime(r.updatedAt)}{r.uploadedBy ? ` oleh ${r.uploadedBy}` : ''} ·{' '}
                      <a href={r.url} className="text-cyan-400 hover:underline">unduh untuk cek</a>
                    </p>
                  ) : (
                    <p className="text-[11px] text-amber-400 mt-0.5">Belum ada APK; tombol unduh di halaman login disembunyikan.</p>
                  )}
                  {r.available && r.note && <p className="text-[11px] text-slate-400 mt-0.5 break-words">Catatan: {r.note}</p>}
                  {r.available && r.minVersionCode !== undefined && (
                    <p className="text-[11px] text-amber-300 mt-0.5">Wajib update untuk aplikasi di bawah build {r.minVersionCode}.</p>
                  )}
                </div>
                <label className="shrink-0">
                  <span className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-4 rounded-lg text-xs font-bold text-white transition ${busy ? 'bg-slate-700 cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-500 cursor-pointer'}`}>
                    {busy ? <><RefreshCw className="w-3 h-3 animate-spin" /> {progress[r.target]}%</> : <><Upload className="w-3 h-3" /> {r.available ? 'Ganti APK' : 'Unggah APK'}</>}
                  </span>
                  <input
                    type="file"
                    accept=".apk,application/vnd.android.package-archive"
                    className="sr-only"
                    disabled={busy}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) upload(r.target, f);
                    }}
                  />
                </label>
              </div>
              <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
                <input
                  type="text"
                  value={notes[r.target] ?? ''}
                  onChange={(e) => setNotes((n) => ({ ...n, [r.target]: e.target.value }))}
                  maxLength={200}
                  disabled={busy}
                  placeholder="Catatan rilis untuk pengguna (opsional), mis. Perbaikan pembayaran"
                  aria-label={`Catatan rilis ${r.label}`}
                  className="flex-1 min-w-0 min-h-[40px] rounded-lg border border-slate-700 bg-slate-900/60 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500"
                />
                <label className="inline-flex items-center gap-2 min-h-[40px] text-xs text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={mandatory[r.target] ?? false}
                    onChange={(e) => setMandatory((m) => ({ ...m, [r.target]: e.target.checked }))}
                    disabled={busy}
                    className="w-4 h-4 accent-cyan-500"
                  />
                  Wajib update
                </label>
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Isi catatan dan centang Wajib update dulu bila perlu, lalu pilih file. Wajib update: aplikasi versi lama tidak
                bisa dipakai sebelum diperbarui.
              </p>
              {busy && (
                <div className="mt-2 h-1.5 rounded-full bg-slate-700 overflow-hidden">
                  <div className="h-full bg-cyan-500 transition" style={{ width: `${progress[r.target]}%` }} />
                </div>
              )}
              {errors[r.target] && <p className="text-[11px] text-red-400 mt-2">{errors[r.target]}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

type FirebaseKind = 'google-services' | 'service-account';

interface FirebaseStatus {
  clientConfig: { projectId: string; apps: Array<'customer' | 'admin' | 'collector' | 'agent' | 'technician'> } | null;
  serviceAccount: { projectId: string; clientEmail: string; source: 'env' | 'file' } | null;
  projectMismatch: boolean;
  ready: { customer: boolean; admin: boolean; collector: boolean; agent: boolean; technician: boolean };
}

const FIREBASE_FILES: Array<{ kind: FirebaseKind; label: string; hint: string }> = [
  {
    kind: 'google-services',
    label: 'google-services.json',
    hint: 'Firebase console → Project settings → Your apps → aplikasi Android → unduh google-services.json',
  },
  {
    kind: 'service-account',
    label: 'Kunci service account',
    hint: 'Firebase console → Project settings → Service accounts → Generate new private key',
  },
];

function FirebasePanel() {
  const query = useApiQuery<{ success: boolean } & FirebaseStatus>('/api/admin/push-config');
  const [busy, setBusy] = useState<FirebaseKind | null>(null);
  const [error, setError] = useState<string | null>(null);
  const status = query.data;

  const upload = async (kind: FirebaseKind, file: File) => {
    setBusy(kind);
    setError(null);
    try {
      const form = new FormData();
      form.append('kind', kind);
      form.append('file', file);
      await apiAdmin('/api/admin/push-config', { method: 'POST', body: form });
      await query.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengunggah file.');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (kind: FirebaseKind) => {
    setBusy(kind);
    setError(null);
    try {
      await apiAdmin(`/api/admin/push-config?kind=${kind}`, { method: 'DELETE' });
      await query.refetch();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menghapus file.');
    } finally {
      setBusy(null);
    }
  };

  const describe = (kind: FirebaseKind) => {
    if (!status) return null;
    if (kind === 'google-services') {
      return status.clientConfig
        ? `Project ${status.clientConfig.projectId} · aplikasi: ${status.clientConfig.apps.map((a) => (a === 'admin' ? 'admin' : a === 'collector' ? 'kolektor' : a === 'agent' ? 'agen' : a === 'technician' ? 'teknisi' : 'pelanggan')).join(', ')}`
        : null;
    }
    return status.serviceAccount
      ? `Project ${status.serviceAccount.projectId} · ${status.serviceAccount.clientEmail}${status.serviceAccount.source === 'env' ? ' (dari .env)' : ''}`
      : null;
  };

  return (
    <div className="rounded-xl border border-slate-700/50 bg-slate-900/60 p-4">
      <div className="flex items-center gap-2 text-slate-300 text-xs font-semibold mb-1">
        <Bell className="w-3.5 h-3.5 text-cyan-400" /> Notifikasi Push Aplikasi (opsional)
      </div>
      <p className="text-[11px] text-slate-400 mb-3">
        Aplikasi native mengambil pengaturan ini dari server, jadi satu APK bisa dipakai di instalasi mana pun. Tanpa
        Firebase, aplikasi tetap menerima notifikasi dengan mengecek server sekitar tiap 15 menit, dan langsung saat
        aplikasi dibuka. Dengan Firebase, notifikasi masuk seketika. Unggah dua file dari project Firebase yang sama.
      </p>
      {query.isLoading && (
        <div className="flex items-center gap-2 text-slate-400 text-xs"><RefreshCw className="w-3.5 h-3.5 animate-spin" /> Memuat…</div>
      )}
      {query.error && <p className="text-xs text-red-400">Gagal memuat pengaturan Firebase. Bagian ini khusus Super Admin.</p>}
      {status && (
        <>
          <div className="flex flex-wrap gap-2 mb-3">
            {(['customer', 'admin', 'collector', 'agent', 'technician'] as const).map((app) => (
              <span
                key={app}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] border ${status.ready[app] ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' : 'border-slate-600 bg-slate-800/60 text-slate-300'}`}
              >
                {status.ready[app] ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                Aplikasi {app === 'admin' ? 'admin' : app === 'collector' ? 'kolektor' : app === 'agent' ? 'agen' : app === 'technician' ? 'teknisi' : 'pelanggan'}: {status.ready[app] ? 'Firebase (seketika)' : 'cek berkala'}
              </span>
            ))}
          </div>
          {status.projectMismatch && (
            <p className="text-[11px] text-amber-300 mb-3">
              Kedua file berasal dari project Firebase yang berbeda ({status.clientConfig?.projectId} dan{' '}
              {status.serviceAccount?.projectId}). Aplikasi tetap memakai cek berkala sampai keduanya dari project yang sama.
            </p>
          )}
          <div className="space-y-2">
            {FIREBASE_FILES.map(({ kind, label, hint }) => {
              const info = describe(kind);
              const fromEnv = kind === 'service-account' && status.serviceAccount?.source === 'env';
              return (
                <div key={kind} className="rounded-lg border border-slate-700/60 bg-slate-800/40 p-3 flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-white">{label}</p>
                    <p className={`text-[11px] mt-0.5 break-words ${info ? 'text-slate-300' : 'text-slate-500'}`}>{info ?? 'Belum diunggah.'}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {info && !fromEnv && (
                      <button
                        type="button"
                        onClick={() => remove(kind)}
                        disabled={busy !== null}
                        aria-label={`Hapus ${label}`}
                        className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-slate-600 text-slate-300 hover:text-red-300 hover:border-red-500/40 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {!fromEnv && (
                      <label>
                        <span className={`inline-flex items-center justify-center gap-1.5 min-h-[40px] py-2 px-4 rounded-lg text-xs font-bold text-white ${busy ? 'bg-slate-700 cursor-not-allowed' : 'bg-cyan-600 hover:bg-cyan-500 cursor-pointer'}`}>
                          {busy === kind ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Upload className="w-3 h-3" />}
                          {info ? 'Ganti' : 'Unggah'}
                        </span>
                        <input
                          type="file"
                          accept=".json,application/json"
                          className="sr-only"
                          disabled={busy !== null}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            e.target.value = '';
                            if (f) void upload(kind, f);
                          }}
                        />
                      </label>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          {status.serviceAccount?.source === 'env' && (
            <p className="text-[11px] text-slate-500 mt-2">
              Kunci service account diambil dari FIREBASE_SERVICE_ACCOUNT_JSON di .env backend. Hapus variabel itu bila ingin
              mengaturnya dari sini.
            </p>
          )}
          {error && <p className="text-[11px] text-red-400 mt-2">{error}</p>}
        </>
      )}
    </div>
  );
}

export default function DownloadApkPage() {
  return (
    <div className="space-y-5 p-4 sm:p-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-slate-900 to-slate-950 p-5">
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-cyan-400 to-transparent" />
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-500/20 flex items-center justify-center border border-cyan-500/30">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm sm:inline-flex"><Smartphone className="h-5 w-5" /></span>
          </div>
          <div>
            <h1 className="text-[1.375rem] sm:text-2xl font-bold text-white tracking-tight">Build Aplikasi Android</h1>
            <p className="text-xs text-slate-400 mt-0.5">Unggah rilis APK, atur notifikasi, dan bangun aplikasi native untuk server ini.</p>
          </div>
        </div>
      </div>

      <ReleasePanel />

      <FirebasePanel />

      <SelfBuildPanel />
    </div>
  );
}
