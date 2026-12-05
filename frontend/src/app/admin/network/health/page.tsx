'use client';

import React, { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, MessageCircle, RefreshCcw, ShieldAlert, Users } from 'lucide-react';
import { useApiQuery } from '@/lib/api/hooks';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// ─── Types ───────────────────────────────────────────────────────────────────

type NodeType = 'OLT' | 'OTB' | 'JOINT_CLOSURE' | 'ODC' | 'ODP';
interface NodeOption { id: string; type: NodeType; name: string; code?: string }
interface ImpactData {
  node: { type: NodeType; id: string; name: string };
  odps: { id: string; name: string }[];
  odcs: { id: string; name: string }[];
  customers: {
    id: string; username: string; name: string; phone: string; status: string;
    odpId: string; odpName: string; portNumber: number; onuStatus: string | null; rxPower: number | null;
  }[];
  summary: { total: number; active: number; isolated: number; other: number; onuOffline: number };
}
interface Issue { severity: 'error' | 'warning' | 'info'; code: string; nodeType: string; nodeId: string; nodeName: string; message: string }
interface QualityData { issues: Issue[]; counts: Record<'error' | 'warning' | 'info', number>; totals: Record<string, number> }

const TYPE_LABEL: Record<NodeType, string> = { OLT: 'OLT', OTB: 'OTB', JOINT_CLOSURE: 'Joint Closure', ODC: 'ODC', ODP: 'ODP' };
const SEVERITY: Record<Issue['severity'], { label: string; cls: string; icon: React.ReactNode }> = {
  error: { label: 'Perlu diperbaiki', cls: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300', icon: <ShieldAlert className="h-4 w-4" /> },
  warning: { label: 'Periksa', cls: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300', icon: <AlertTriangle className="h-4 w-4" /> },
  info: { label: 'Info', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300', icon: <Info className="h-4 w-4" /> },
};
const STATUS_CLS: Record<string, string> = {
  active: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
  isolated: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
};
const ONU_LABEL: Record<string, string> = { online: 'Online', offline: 'Offline', dying_gasp: 'Dying gasp', los: 'LOS', auth_failed: 'Auth gagal' };

function waLink(phone: string, text: string) {
  const digits = (phone || '').replace(/\D/g, '');
  const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text)}`;
}

// ─── Impact tab ──────────────────────────────────────────────────────────────

function ImpactTab() {
  const [type, setType] = useState<NodeType>('ODP');
  const [nodeId, setNodeId] = useState('');

  const nodesQ = useApiQuery<{ data?: NodeOption[] }>('/api/network/nodes', { params: { type, limit: 1000 } });
  const nodes = useMemo(
    () => (nodesQ.data?.data ?? []).filter((n) => n.type === type).sort((a, b) => a.name.localeCompare(b.name)),
    [nodesQ.data, type],
  );
  const impactQ = useApiQuery<{ data?: ImpactData; error?: string }>('/api/network/impact', {
    params: { type, id: nodeId },
    enabled: Boolean(nodeId),
  });
  const impact = impactQ.data?.data;

  const notice = (name: string, node: string) =>
    `Halo ${name}, saat ini ada gangguan jaringan di area ${node}. Teknisi kami sedang menangani. Mohon maaf atas ketidaknyamanannya.`;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Dampak gangguan per titik</CardTitle>
          <CardDescription>Pilih titik jaringan untuk melihat ODC, ODP, dan pelanggan yang ikut terputus bila titik itu mati.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Select value={type} onValueChange={(v) => { setType(v as NodeType); setNodeId(''); }}>
            <SelectTrigger><SelectValue placeholder="Jenis titik" /></SelectTrigger>
            <SelectContent>
              {(Object.keys(TYPE_LABEL) as NodeType[]).map((t) => <SelectItem key={t} value={t}>{TYPE_LABEL[t]}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={nodeId} onValueChange={setNodeId}>
            <SelectTrigger><SelectValue placeholder={nodesQ.isLoading ? 'Memuat…' : `Pilih ${TYPE_LABEL[type]}`} /></SelectTrigger>
            <SelectContent>
              {nodes.map((n) => <SelectItem key={n.id} value={n.id}>{n.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {nodeId && impactQ.isLoading && <p className="text-sm text-muted-foreground">Menghitung dampak…</p>}
      {nodeId && impactQ.error && <p className="text-sm text-red-600">Gagal menghitung dampak.</p>}

      {impact && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              ['Pelanggan terdampak', impact.summary.total],
              ['Aktif', impact.summary.active],
              ['Isolir', impact.summary.isolated],
              ['ONU tidak online', impact.summary.onuOffline],
              ['ODP / ODC di bawahnya', `${impact.odps.length} / ${impact.odcs.length}`],
            ].map(([label, value]) => (
              <Card key={String(label)}><CardContent className="p-4">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-1 text-2xl font-bold text-foreground">{value}</p>
              </CardContent></Card>
            ))}
          </div>

          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2 text-base"><Users className="h-4 w-4" /> Pelanggan di bawah {impact.node.name}</CardTitle></CardHeader>
            <CardContent className="p-0">
              {impact.customers.length === 0 ? (
                <p className="p-6 text-center text-sm text-muted-foreground">Belum ada pelanggan yang ditempatkan di port ODP di bawah titik ini.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="bg-muted/50 text-left text-xs text-muted-foreground">
                      <th className="px-4 py-2">Pelanggan</th><th className="px-4 py-2">ODP / Port</th><th className="px-4 py-2">Status</th><th className="px-4 py-2">ONU</th><th className="px-4 py-2" />
                    </tr></thead>
                    <tbody className="divide-y divide-border">
                      {impact.customers.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-2"><p className="font-medium text-foreground">{c.name}</p><p className="text-xs text-muted-foreground">{c.username}</p></td>
                          <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">{c.odpName} / {c.portNumber}</td>
                          <td className="px-4 py-2"><Badge className={STATUS_CLS[c.status] ?? 'bg-gray-100 text-gray-600'}>{c.status}</Badge></td>
                          <td className="px-4 py-2 whitespace-nowrap text-muted-foreground">
                            {c.onuStatus ? `${ONU_LABEL[c.onuStatus] ?? c.onuStatus}${c.rxPower != null ? ` (${c.rxPower} dBm)` : ''}` : '-'}
                          </td>
                          <td className="px-4 py-2 text-right">
                            {c.phone && (
                              <a href={waLink(c.phone, notice(c.name, impact.node.name))} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-medium text-green-600 hover:underline">
                                <MessageCircle className="h-3.5 w-3.5" /> Info
                              </a>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

// ─── Quality tab ─────────────────────────────────────────────────────────────

function QualityTab() {
  const q = useApiQuery<{ data?: QualityData }>('/api/network/quality');
  const data = q.data?.data;
  const [filter, setFilter] = useState<'all' | Issue['severity']>('all');
  const issues = (data?.issues ?? []).filter((i) => filter === 'all' || i.severity === filter);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Pemeriksaan otomatis data OLT, OTB, JC, ODC, ODP, dan penempatan pelanggan. Hanya membaca data.</p>
        <Button variant="outline" size="sm" onClick={() => q.refetch()} disabled={q.isFetching}><RefreshCcw className={`mr-1 h-4 w-4 ${q.isFetching ? 'animate-spin' : ''}`} /> Periksa ulang</Button>
      </div>

      {q.isLoading && <p className="text-sm text-muted-foreground">Memeriksa data…</p>}
      {data && (
        <>
          <div className="grid grid-cols-3 gap-3">
            {(['error', 'warning', 'info'] as const).map((s) => (
              <button key={s} type="button" onClick={() => setFilter(filter === s ? 'all' : s)} className={`rounded-xl border p-4 text-left transition ${filter === s ? 'border-primary' : 'border-border'} bg-card`}>
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">{SEVERITY[s].icon}{SEVERITY[s].label}</div>
                <p className="mt-1 text-2xl font-bold text-foreground">{data.counts[s]}</p>
              </button>
            ))}
          </div>

          {issues.length === 0 ? (
            <Card><CardContent className="flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
              <CheckCircle2 className="h-5 w-5 text-green-600" /> {data.issues.length === 0 ? 'Tidak ada masalah data yang ditemukan.' : 'Tidak ada masalah pada filter ini.'}
            </CardContent></Card>
          ) : (
            <Card><CardContent className="divide-y divide-border p-0">
              {issues.map((i, idx) => (
                <div key={`${i.code}-${i.nodeId}-${idx}`} className="flex items-start gap-3 px-4 py-3">
                  <span className={`mt-0.5 inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium ${SEVERITY[i.severity].cls}`}>{SEVERITY[i.severity].label}</span>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">{i.nodeType === 'JOINT_CLOSURE' ? 'JC' : i.nodeType === 'CUSTOMER' ? 'Pelanggan' : i.nodeType} {i.nodeName}</p>
                    <p className="text-sm text-muted-foreground">{i.message}</p>
                  </div>
                </div>
              ))}
            </CardContent></Card>
          )}
        </>
      )}
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function NetworkHealthPage() {
  const [tab, setTab] = useState<'impact' | 'quality'>('impact');
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div>
        <h1 className="text-xl font-bold text-foreground">Dampak &amp; Kualitas Data Jaringan</h1>
        <p className="text-sm text-muted-foreground">Lihat siapa yang terdampak bila sebuah titik FTTH mati, dan periksa data jaringan yang janggal.</p>
      </div>
      <div className="flex gap-2 border-b border-border">
        {([['impact', 'Dampak gangguan'], ['quality', 'Kualitas data']] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} className={`-mb-px border-b-2 px-4 py-2 text-sm font-medium ${tab === id ? 'border-primary text-primary' : 'border-transparent text-muted-foreground hover:text-foreground'}`}>{label}</button>
        ))}
      </div>
      {tab === 'impact' ? <ImpactTab /> : <QualityTab />}
    </div>
  );
}
