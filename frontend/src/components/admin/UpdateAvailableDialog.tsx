'use client';

/**
 * Pop-up "Update tersedia" untuk Super Admin.
 *
 * Memakai endpoint yang sama dengan halaman Sistem (/admin/system):
 *   GET  /api/admin/system/info                     cek versi dan update (khusus SUPER_ADMIN)
 *   GET  /api/admin/system/changelog                daftar commit baru
 *   POST /api/admin/system/changelog {action:update} jalankan update di latar belakang
 *   GET  /api/admin/system/changelog?action=status  status update untuk polling
 *
 * Pengguna bisa menunda ("Nanti", tidak muncul lagi di sesi browser ini) atau
 * mengabaikan versi tersebut ("Abaikan versi ini", muncul lagi hanya bila ada
 * commit lebih baru di GitHub).
 */
import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, CheckCircle2, Download, GitCommit, Loader2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { apiAdmin } from '@/lib/api';
import { cn } from '@/lib/utils';

interface SystemInfo {
  version: string;
  commit: string;
  remoteCommit: string;
  hasUpdate: boolean;
  behindCount: number;
}

interface ChangelogCommit { hash: string; date: string; author: string; subject: string }
interface ChangelogResponse { success: boolean; hasUpdate: boolean; localCommit: string; remoteCommit: string; commits: ChangelogCommit[] }

interface UpdateStatus {
  phase: 'idle' | 'running' | 'done' | 'error';
  step?: string;
  newCommit?: string;
  error?: string;
  logTail?: string;
}

const CHECK_KEY = 'salfanet-update-check';      // sessionStorage: { at, info }
const SNOOZE_KEY = 'salfanet-update-snoozed';   // sessionStorage: '1'
const IGNORE_KEY = 'salfanet-update-ignored';   // localStorage: remote commit yang diabaikan
const CHECK_EVERY_MS = 30 * 60 * 1000;          // cek ke GitHub paling sering tiap 30 menit

const STEPS = ['Git pull', 'Prisma db push', 'Backend build', 'Frontend build', 'PM2 restart'] as const;
const STEP_LABEL: Record<(typeof STEPS)[number], string> = {
  'Git pull': 'Ambil kode terbaru',
  'Prisma db push': 'Perbarui struktur database',
  'Backend build': 'Build backend',
  'Frontend build': 'Build frontend',
  'PM2 restart': 'Restart layanan',
};

function safeGet(storage: 'local' | 'session', key: string): string | null {
  try { return (storage === 'local' ? localStorage : sessionStorage).getItem(key); } catch { return null; }
}
function safeSet(storage: 'local' | 'session', key: string, value: string) {
  try { (storage === 'local' ? localStorage : sessionStorage).setItem(key, value); } catch { /* storage tidak tersedia */ }
}

function shortSha(sha?: string) {
  return sha && sha !== 'unknown' ? sha.slice(0, 7) : '-';
}

function formatDate(d: string) {
  try {
    return new Date(d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  } catch {
    return d;
  }
}

/** Ambil pesan error yang terbaca dari error apiAdmin. */
function readError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const m = msg.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const parsed = JSON.parse(m[0]);
      return parsed.error || parsed.detail || msg;
    } catch { /* biarkan */ }
  }
  return msg;
}

export function UpdateAvailableDialog({ enabled }: { enabled: boolean }) {
  const [info, setInfo] = React.useState<SystemInfo | null>(null);
  const [open, setOpen] = React.useState(false);
  const [commits, setCommits] = React.useState<ChangelogCommit[] | null>(null);
  const [commitsError, setCommitsError] = React.useState(false);
  const [confirming, setConfirming] = React.useState(false);
  const [status, setStatus] = React.useState<UpdateStatus | null>(null);
  const [startError, setStartError] = React.useState<string | null>(null);
  const [unreachable, setUnreachable] = React.useState(false);
  const pollRef = React.useRef<ReturnType<typeof setInterval> | null>(null);

  const running = status?.phase === 'running';

  // ── Cek update (dibatasi tiap 30 menit per sesi, karena backend menjalankan git fetch) ──
  const check = React.useCallback(async (force = false) => {
    if (!force) {
      const cached = safeGet('session', CHECK_KEY);
      if (cached) {
        try {
          const { at, info: prev } = JSON.parse(cached) as { at: number; info: SystemInfo };
          if (Date.now() - at < CHECK_EVERY_MS) return prev;
        } catch { /* cek ulang */ }
      }
    }
    try {
      const res = await apiAdmin<SystemInfo>('/api/admin/system/info');
      safeSet('session', CHECK_KEY, JSON.stringify({ at: Date.now(), info: res }));
      return res;
    } catch {
      return null;
    }
  }, []);

  React.useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const run = async () => {
      const res = await check();
      if (cancelled || !res) return;
      setInfo(res);
      const snoozed = safeGet('session', SNOOZE_KEY) === '1';
      const ignored = safeGet('local', IGNORE_KEY);
      if (res.hasUpdate && !snoozed && ignored !== res.remoteCommit) setOpen(true);
    };
    run();
    const t = setInterval(run, CHECK_EVERY_MS);
    return () => { cancelled = true; clearInterval(t); };
  }, [enabled, check]);

  // ── Changelog saat pop-up dibuka ──
  React.useEffect(() => {
    if (!open || commits || commitsError) return;
    apiAdmin<ChangelogResponse>('/api/admin/system/changelog')
      .then((res) => setCommits(res.hasUpdate ? res.commits : []))
      .catch(() => setCommitsError(true));
  }, [open, commits, commitsError]);

  React.useEffect(() => () => { if (pollRef.current) clearInterval(pollRef.current); }, []);

  // ── Polling status update ──
  const poll = React.useCallback(async () => {
    try {
      const res = await apiAdmin<{ success: boolean; status: UpdateStatus }>('/api/admin/system/changelog?action=status');
      setUnreachable(false);
      if (!res.status) return;
      setStatus(res.status);
      if (res.status.phase === 'done' || res.status.phase === 'error') {
        if (pollRef.current) { clearInterval(pollRef.current); pollRef.current = null; }
        if (res.status.phase === 'done') {
          try { sessionStorage.removeItem(CHECK_KEY); } catch { /* abaikan */ }
        }
      }
    } catch {
      // Saat PM2 restart, layanan tidak menjawab beberapa detik: tunggu saja.
      setUnreachable(true);
    }
  }, []);

  const startUpdate = async () => {
    setConfirming(false);
    setStartError(null);
    setStatus({ phase: 'running', step: 'Git pull' });
    try {
      const res = await apiAdmin<{ success: boolean; error?: string; status?: UpdateStatus }>('/api/admin/system/changelog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update' }),
      });
      if (res.status?.phase === 'running' || res.success) {
        if (pollRef.current) clearInterval(pollRef.current);
        pollRef.current = setInterval(poll, 3000);
        setTimeout(poll, 500);
      } else {
        setStatus(null);
        setStartError(res.error || 'Update tidak bisa dimulai.');
      }
    } catch (err) {
      setStatus(null);
      setStartError(readError(err));
    }
  };

  const snooze = () => {
    safeSet('session', SNOOZE_KEY, '1');
    setOpen(false);
  };

  const ignoreVersion = () => {
    if (info?.remoteCommit) safeSet('local', IGNORE_KEY, info.remoteCommit);
    setOpen(false);
  };

  // Menutup pop-up saat update berjalan hanya menyembunyikannya; update tetap jalan.
  const onOpenChange = (next: boolean) => {
    if (next) return setOpen(true);
    if (running || status?.phase === 'done') return setOpen(false);
    snooze();
  };

  if (!enabled || !info?.hasUpdate) return null;

  const currentIdx = status?.step ? STEPS.indexOf(status.step as (typeof STEPS)[number]) : -1;
  const shownCommits = commits?.slice(0, 8) ?? [];
  const moreCommits = (commits?.length ?? 0) - shownCommits.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl" onOpenAutoFocus={(e) => e.preventDefault()} onInteractOutside={(e) => { if (running) e.preventDefault(); }}>
        <DialogHeader className="bg-card text-left">
          <div className="flex items-start gap-3 pr-8">
            <span className="ao-gradient-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white">
              {status?.phase === 'done' ? <CheckCircle2 className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base sm:text-lg">
                {status?.phase === 'done' ? 'Update selesai' : status?.phase === 'error' ? 'Update gagal' : running ? 'Update sedang berjalan' : 'Update tersedia'}
              </DialogTitle>
              <DialogDescription className="mt-0.5">
                {status?.phase === 'done'
                  ? <>Sistem sekarang di commit <span className="font-mono">{shortSha(status.newCommit)}</span>. Muat ulang halaman untuk memakai versi baru.</>
                  : <>Versi terpasang v{info.version} (<span className="font-mono">{info.commit}</span>). Ada {info.behindCount || 'beberapa'} perubahan baru di GitHub (<span className="font-mono">{shortSha(info.remoteCommit)}</span>).</>}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Progres update */}
          {status && status.phase !== 'idle' && (
            <ol className="space-y-2" aria-live="polite">
              {STEPS.map((s, i) => {
                const done = status.phase === 'done' || (currentIdx > -1 && i < currentIdx);
                const active = running && i === currentIdx;
                const failed = status.phase === 'error' && i === currentIdx;
                return (
                  <li key={s} className="flex items-center gap-3 text-sm">
                    <span className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                      done && 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                      active && 'border-primary/40 bg-primary/10 text-primary',
                      failed && 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400',
                      !done && !active && !failed && 'border-border text-muted-foreground',
                    )}>
                      {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : active ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : failed ? <XCircle className="h-3.5 w-3.5" /> : <span className="text-[11px] font-semibold">{i + 1}</span>}
                    </span>
                    <span className={cn(active || failed ? 'font-semibold text-foreground' : done ? 'text-foreground' : 'text-muted-foreground')}>{STEP_LABEL[s]}</span>
                  </li>
                );
              })}
            </ol>
          )}

          {running && (
            <p className="rounded-xl border border-border bg-muted/50 px-3 py-2 text-xs text-muted-foreground">
              {unreachable
                ? 'Layanan sedang restart, menunggu aktif kembali…'
                : 'Biasanya 5–15 menit. Pop-up boleh ditutup, update tetap berjalan; statusnya juga ada di halaman Sistem.'}
            </p>
          )}

          {status?.phase === 'error' && (
            <div className="space-y-2">
              <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {status.error || 'Update gagal.'} Data tidak berubah bila gagal sebelum langkah restart. Cek log lengkap di halaman Sistem.
              </p>
              {status.logTail && (
                <pre className="max-h-40 overflow-auto rounded-xl bg-[#0d1b2a] p-3 font-mono text-[11px] leading-relaxed text-emerald-300">{status.logTail}</pre>
              )}
            </div>
          )}

          {/* Daftar perubahan */}
          {!status && (
            <div>
              <p className="mb-2 text-xs font-semibold text-muted-foreground">Perubahan baru</p>
              {commitsError ? (
                <p className="text-xs text-muted-foreground">Daftar perubahan tidak bisa dimuat. Update tetap bisa dijalankan.</p>
              ) : !commits ? (
                <div className="flex items-center gap-2 text-xs text-muted-foreground"><Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat daftar perubahan…</div>
              ) : (
                <ul className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {shownCommits.map((c) => (
                    <li key={c.hash} className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-muted/60">
                      <GitCommit className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-foreground">{c.subject}</p>
                        <p className="text-[11px] text-muted-foreground"><span className="font-mono">{c.hash}</span> · {formatDate(c.date)}</p>
                      </div>
                    </li>
                  ))}
                  {moreCommits > 0 && <li className="px-2 text-xs text-muted-foreground">+{moreCommits} perubahan lain</li>}
                </ul>
              )}
            </div>
          )}

          {startError && (
            <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">{startError}</p>
          )}

          {confirming && !status && (
            <div className="flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-800 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Update akan mengambil kode terbaru, build ulang, lalu restart semua layanan. Web tidak bisa diakses sebentar saat restart.
                Pastikan database sudah di-backup dan tidak ada transaksi yang sedang diproses.
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="bg-card">
          {status?.phase === 'done' ? (
            <button type="button" onClick={() => window.location.reload()} className="ao-gradient-primary ao-focus inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white">
              <RefreshCw className="h-4 w-4" /> Muat ulang halaman
            </button>
          ) : status?.phase === 'error' ? (
            <>
              <button type="button" onClick={() => setOpen(false)} className="ao-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted">Tutup</button>
              <Link href="/admin/system" onClick={() => setOpen(false)} className="ao-gradient-primary ao-focus inline-flex min-h-10 items-center justify-center rounded-xl px-4 text-sm font-semibold text-white">Buka halaman Sistem</Link>
            </>
          ) : running ? (
            <button type="button" onClick={() => setOpen(false)} className="ao-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted">Sembunyikan</button>
          ) : confirming ? (
            <>
              <button type="button" onClick={() => setConfirming(false)} className="ao-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted">Batal</button>
              <button type="button" onClick={startUpdate} className="ao-gradient-primary ao-focus inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white">
                <Download className="h-4 w-4" /> Ya, update sekarang
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={ignoreVersion} className="ao-focus inline-flex min-h-10 items-center justify-center rounded-xl px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground sm:mr-auto">
                Abaikan versi ini
              </button>
              <button type="button" onClick={snooze} className="ao-focus inline-flex min-h-10 items-center justify-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-muted">Nanti</button>
              <button type="button" onClick={() => setConfirming(true)} className="ao-gradient-primary ao-focus inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white">
                <Download className="h-4 w-4" /> Update sekarang
              </button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
