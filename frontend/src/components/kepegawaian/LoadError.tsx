import { AlertTriangle } from 'lucide-react';

/** Shown when a list fails to load, so an error is not mistaken for "no data". */
export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  if (!error) return null;
  const msg = error instanceof Error && error.message ? error.message : 'Data gagal dimuat.';
  return (
    <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-600">
      <AlertTriangle className="w-4 h-4 shrink-0" />
      <span className="min-w-0 flex-1">{msg}</span>
      {onRetry && <button onClick={onRetry} className="font-semibold underline">Coba lagi</button>}
    </div>
  );
}
