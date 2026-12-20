/**
 * A web update whose script was killed (typically the kernel's out-of-memory killer during `next build`) leaves
 * status.json at phase "running" for ever. The panel then shows "sedang berjalan" and POST answers 409, so nobody can
 * update again without logging in to the server. These helpers decide when such a status is stale.
 */

export interface UpdateStatusLike {
  phase: string;
  step?: string;
  [k: string]: unknown;
}

/** Seconds a "running" status may go without being written, with the script process gone, before it counts as dead. */
export const STALE_GRACE_SECONDS = 120;

/**
 * @param status       the parsed status.json
 * @param statusAgeSec seconds since status.json was last written (file mtime), or null when unknown
 * @param processAlive whether run-update.sh is still running; null when it cannot be told (no pgrep): then never stale
 */
export function isUpdateStale(status: UpdateStatusLike | null, statusAgeSec: number | null, processAlive: boolean | null): boolean {
  if (!status || status.phase !== 'running') return false;
  if (processAlive !== false) return false;
  if (statusAgeSec === null) return false;
  return statusAgeSec >= STALE_GRACE_SECONDS;
}

export function staleStatus(previous: UpdateStatusLike, nowSec: number) {
  const step = typeof previous.step === 'string' && previous.step ? previous.step : 'tidak diketahui';
  return {
    phase: 'error' as const,
    step,
    error:
      `Update sebelumnya berhenti di langkah "${step}" (prosesnya sudah tidak ada). ` +
      'Penyebab yang umum: memori server habis saat build. Periksa log, pastikan memori/swap cukup (build butuh sekitar 3 GB), lalu jalankan update lagi.',
    finishedAt: nowSec,
  };
}
