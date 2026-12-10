'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Trash2, X } from 'lucide-react';
import { apiAdmin } from '@/lib/api';
import { showError, showConfirm } from '@/lib/sweetalert';

interface Photo { name: string; url: string; size: number; uploadedAt: string }

interface Props {
  kind: 'otb' | 'odc' | 'odp' | 'jc';
  nodeId: string;
  nodeName: string;
}

/** Photos of a closure, cabinet or box, so a technician knows what it looks like before going there. */
export default function NodePhotosSection({ kind, nodeId, nodeName }: Props) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [max, setMax] = useState(12);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Photo | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const base = `/api/network/photos/${kind}/${nodeId}`;

  const load = useCallback(async () => {
    try {
      const res = await apiAdmin<{ data?: Photo[]; max?: number }>(base);
      setPhotos(res.data ?? []);
      if (res.max) setMax(res.max);
    } catch {
      setPhotos([]);
    }
  }, [base]);

  useEffect(() => { load(); }, [load]);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      for (const file of Array.from(files)) {
        const body = new FormData();
        body.append('file', file);
        await apiAdmin(base, { method: 'POST', body });
      }
    } catch (e) {
      await showError(e instanceof Error ? e.message : 'Gagal mengunggah foto');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
      load();
    }
  };

  const remove = async (p: Photo) => {
    if (!(await showConfirm('Foto ini akan dihapus dan tidak bisa dikembalikan.', 'Hapus foto?'))) return;
    try {
      await apiAdmin(`${base}/${p.name}`, { method: 'DELETE' });
      load();
    } catch (e) {
      await showError(e instanceof Error ? e.message : 'Gagal menghapus foto');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-semibold text-foreground">
          <Camera className="h-4 w-4" />
          Foto {nodeName} ({photos.length}/{max})
        </h3>
        <button
          type="button"
          disabled={busy || photos.length >= max}
          onClick={() => input.current?.click()}
          className="rounded-lg border border-border px-3 py-1.5 text-sm hover:bg-muted disabled:opacity-50"
        >
          {busy ? 'Mengunggah...' : 'Tambah foto'}
        </button>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => upload(e.target.files)} />
      </div>

      {photos.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada foto</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((p) => (
            <div key={p.name} className="group relative aspect-square overflow-hidden rounded-lg border border-border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt={nodeName} loading="lazy" className="h-full w-full cursor-pointer object-cover" onClick={() => setPreview(p)} />
              <button
                type="button"
                onClick={() => remove(p)}
                aria-label="Hapus foto"
                className="absolute right-1 top-1 rounded bg-black/60 p-1 text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {preview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4" onClick={() => setPreview(null)}>
          <button type="button" aria-label="Tutup" className="absolute right-4 top-4 text-white" onClick={() => setPreview(null)}>
            <X className="h-6 w-6" />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview.url} alt={nodeName} className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </div>
  );
}
