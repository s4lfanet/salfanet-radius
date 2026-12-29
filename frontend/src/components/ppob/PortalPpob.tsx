'use client';

import { useCallback, useEffect, useState } from 'react';
import { PpobHistory, PpobShop, type PpobProduct, type PpobTransaction } from './PpobShop';

interface Data { active: boolean; products: PpobProduct[]; transactions: PpobTransaction[]; balance: number }

export function PortalPpob({ path, api }: { path: string; api: <T>(path: string, options?: RequestInit) => Promise<T> }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<Data>(path).then((d) => { setData(d); setError(''); }).catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat'));
  }, [api, path]);
  useEffect(() => { load(); }, [load]);

  if (error) return <p className="text-sm text-destructive">{error}. Muat ulang halaman.</p>;
  if (!data) return <p className="text-sm text-muted-foreground">Memuat…</p>;

  return (
    <div className="p-4 lg:p-6 space-y-4 max-w-2xl mx-auto">
      <h1 className="text-lg font-bold text-foreground">Pulsa & PPOB</h1>
      {data.active ? (
        <PpobShop
          products={data.products}
          balance={data.balance}
          onDone={load}
          buy={(body) => api(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })}
        />
      ) : <p className="text-sm text-muted-foreground">Penjualan pulsa dan PPOB belum tersedia.</p>}
      <h2 className="text-sm font-semibold text-foreground">Riwayat</h2>
      <PpobHistory transactions={data.transactions} />
    </div>
  );
}
