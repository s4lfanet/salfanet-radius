'use client';

import { Copy, ExternalLink } from 'lucide-react';
import { useApiQuery } from '@/lib/api/hooks';
import { showToast } from '@/lib/sweetalert';

interface LinkData {
  baseUrl: string;
  routers: Array<{ id: string; name: string; authMode: string }>;
}

/** One shop link per router: vouchers bought through it are created on that router. */
export function ShopLinks() {
  const { data } = useApiQuery<LinkData>('/api/admin/evoucher/links');
  if (!data) return null;

  const base = (data.baseUrl || window.location.origin).replace(/\/$/, '');
  const links = [
    { key: 'all', name: 'Semua router', mode: '', url: `${base}/evoucher` },
    ...data.routers.map((r) => ({ key: r.id, name: r.name, mode: r.authMode === 'local' ? 'API' : 'RADIUS', url: `${base}/evoucher?nas=${r.id}` })),
  ];

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link disalin', 'success');
    } catch {
      showToast('Gagal menyalin. Salin link secara manual.', 'error');
    }
  };

  return (
    <section className="rounded-lg border border-border bg-card">
      <div className="border-b border-border p-3">
        <h2 className="text-sm font-semibold text-foreground">Link toko voucher per router</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Voucher yang dibeli lewat link router dibuat untuk router itu. Di mode RADIUS, voucher tetap bisa dipakai login di router lain.
        </p>
      </div>
      <ul className="divide-y divide-border">
        {links.map((link) => (
          <li key={link.key} className="flex items-center gap-2 p-3">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">
                {link.name}
                {link.mode && <span className="ml-2 text-xs font-normal text-muted-foreground">{link.mode}</span>}
              </p>
              <p className="break-all text-xs text-muted-foreground">{link.url}</p>
            </div>
            <button onClick={() => copy(link.url)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border hover:bg-muted" title="Salin link" aria-label={`Salin link ${link.name}`}>
              <Copy className="h-4 w-4" />
            </button>
            <a href={link.url} target="_blank" rel="noreferrer" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border hover:bg-muted" title="Buka toko" aria-label={`Buka toko ${link.name}`}>
              <ExternalLink className="h-4 w-4" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
