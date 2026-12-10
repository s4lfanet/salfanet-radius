'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Search } from 'lucide-react';
import { useApiQuery } from '@/lib/api/hooks';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

interface Item { kind: 'cable' | 'connector' | 'splitter'; label: string; db: number; assumed: boolean }
interface Budget {
  customer: { id: string; name: string; username: string };
  odp: { id: string; name: string };
  items: Item[]; totalDb: number; assumedCount: number; missing: string[];
  oltTxDbm: number; expectedRxDbm: number; measuredRxDbm: number | null; deltaDb: number | null; toleranceDb: number;
  verdict: 'ok' | 'worse' | 'better' | 'incomplete' | 'unknown';
}
interface Hit { id: string; name: string; username: string; odpName: string; portNumber: number }

const VERDICT: Record<Budget['verdict'], { label: string; cls: string }> = {
  ok: { label: 'Sesuai perhitungan', cls: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300' },
  worse: { label: 'Lebih redam dari perhitungan', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
  better: { label: 'Lebih baik dari perhitungan', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
  incomplete: { label: 'Data jalur belum lengkap', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300' },
  unknown: { label: 'ONU offline, belum ada sinyal', cls: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300' },
};
const KIND: Record<Item['kind'], string> = { cable: 'Kabel', connector: 'Konektor', splitter: 'Splitter' };

function LossBudgetView() {
  const params = useSearchParams();
  const [q, setQ] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(params.get('customerId'));

  const hitsQ = useApiQuery<{ data?: Hit[] }>('/api/network/loss-budget', { params: { search: q }, enabled: q.trim().length >= 2 });
  const budgetQ = useApiQuery<{ data?: Budget; error?: string }>('/api/network/loss-budget', { params: { customerId: customerId ?? '' }, enabled: Boolean(customerId) });
  const hits = hitsQ.data?.data ?? [];
  const b = budgetQ.data?.data;

  return (
    <div className="space-y-4 p-4">
      <h1 className="text-xl font-semibold">Anggaran Redaman</h1>

      <Card>
        <CardContent className="space-y-2 pt-4">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9" placeholder="Cari nama atau username pelanggan" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {q.trim().length >= 2 && (
            <ul className="divide-y rounded-md border">
              {hits.length === 0 && <li className="p-3 text-sm text-muted-foreground">Tidak ada pelanggan yang sudah ditempatkan di ODP</li>}
              {hits.map((h) => (
                <li key={h.id}>
                  <button className="w-full p-3 text-left text-sm hover:bg-muted" onClick={() => { setCustomerId(h.id); setQ(''); }}>
                    <div className="font-medium">{h.name} <span className="text-muted-foreground">({h.username})</span></div>
                    <div className="text-xs text-muted-foreground">{h.odpName}, port {h.portNumber}</div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      {customerId && budgetQ.isLoading && <p className="text-sm text-muted-foreground">Menghitung...</p>}
      {customerId && !budgetQ.isLoading && !b && <p className="text-sm text-muted-foreground">{budgetQ.data?.error ?? 'Data tidak ditemukan'}</p>}

      {b && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{b.customer.name} <span className="font-normal text-muted-foreground">({b.customer.username}), {b.odp.name}</span></CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="TX OLT (asumsi)" value={`${b.oltTxDbm} dBm`} />
              <Stat label="Total redaman" value={`${b.totalDb} dB`} />
              <Stat label="RX perhitungan" value={`${b.expectedRxDbm} dBm`} />
              <Stat label="RX terukur" value={b.measuredRxDbm != null ? `${b.measuredRxDbm} dBm` : '-'} />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge className={VERDICT[b.verdict].cls}>{VERDICT[b.verdict].label}</Badge>
              {b.deltaDb != null && <span className="text-sm text-muted-foreground">Selisih {b.deltaDb > 0 ? '+' : ''}{b.deltaDb} dB, toleransi {b.toleranceDb} dB</span>}
            </div>

            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-1">Komponen</th><th className="py-1 text-right">dB</th></tr></thead>
              <tbody>
                {b.items.map((it, i) => (
                  <tr key={i} className="border-b last:border-0">
                    <td className="py-1.5">{it.label}{it.assumed && <span className="ml-1 text-xs text-amber-600">perkiraan</span>}<span className="ml-2 text-xs text-muted-foreground">{KIND[it.kind]}</span></td>
                    <td className="py-1.5 text-right tabular-nums">{it.db}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {b.missing.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                {Array.from(new Set(b.missing)).map((m) => <li key={m}>{m}</li>)}
              </ul>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold tabular-nums">{value}</div>
    </div>
  );
}

export default function LossBudgetPage() {
  return <Suspense fallback={null}><LossBudgetView /></Suspense>;
}
