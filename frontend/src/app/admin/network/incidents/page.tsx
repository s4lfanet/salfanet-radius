'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Siren, CheckCircle2, UserRound, Send } from 'lucide-react';
import { useApiQuery } from '@/lib/api/hooks';
import { apiAdmin } from '@/lib/api/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Status = 'open' | 'acknowledged' | 'en_route' | 'on_site' | 'resolved';
interface Incident {
  id: string; nodeType: string; nodeName: string; title: string; status: Status;
  downCount: number; totalCount: number; assigneeId: string | null; assigneeName: string | null;
  createdAt: string; resolvedAt: string | null; resolvedBy: string | null; autoResolved: boolean;
  logs?: { id: string; action: string; note: string | null; status: string | null; actorName: string | null; createdAt: string }[];
}
interface Detail {
  incident: Incident;
  customers: { id: string; name: string; username: string; phone: string; odpName: string; portNumber: number; onuStatus: string | null }[];
  technicians: { id: string; name: string }[];
}

const STATUS_LABEL: Record<Status, string> = { open: 'Baru', acknowledged: 'Diterima', en_route: 'Menuju lokasi', on_site: 'Di lokasi', resolved: 'Selesai' };
const STATUS_CLS: Record<Status, string> = {
  open: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
  acknowledged: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
  en_route: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  on_site: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  resolved: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
};
const NEXT: Partial<Record<Status, { to: Status; label: string }[]>> = {
  open: [{ to: 'acknowledged', label: 'Terima' }, { to: 'resolved', label: 'Selesaikan' }],
  acknowledged: [{ to: 'en_route', label: 'Menuju lokasi' }, { to: 'resolved', label: 'Selesaikan' }],
  en_route: [{ to: 'on_site', label: 'Di lokasi' }, { to: 'resolved', label: 'Selesaikan' }],
  on_site: [{ to: 'resolved', label: 'Selesaikan' }],
};
const NODE_LABEL: Record<string, string> = { OTB: 'OTB', JOINT_CLOSURE: 'JC', ODC: 'ODC', ODP: 'ODP', OLT: 'OLT' };
const ACTION_LABEL: Record<string, string> = {
  opened: 'Insiden dibuka', status: 'Status diubah', resolved: 'Diselesaikan', auto_resolved: 'Pulih otomatis',
  assigned: 'Ditugaskan', escalated: 'Dieskalasi ke admin', ttr_reminder: 'Pengingat target perbaikan', note: 'Catatan',
};

const fmt = (iso: string) => new Date(iso).toLocaleString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function IncidentsView() {
  const params = useSearchParams();
  const [state, setState] = useState<'active' | 'resolved'>('active');
  const [selected, setSelected] = useState<string | null>(params.get('id'));
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const listQ = useApiQuery<{ data?: Incident[] }>('/api/network/incidents', { params: { state }, refetchInterval: 30000 });
  const detailQ = useApiQuery<{ data?: Detail }>(`/api/network/incidents/${selected}`, { enabled: Boolean(selected), refetchInterval: 30000 });
  const list = listQ.data?.data ?? [];
  const detail = detailQ.data?.data;

  useEffect(() => { setNote(''); setError(''); }, [selected]);

  const act = async (body: Record<string, string>) => {
    if (!selected) return;
    setBusy(true);
    setError('');
    try {
      const r = await apiAdmin<{ success: boolean; error?: string }>(`/api/network/incidents/${selected}`, { method: 'PATCH', body: JSON.stringify(body) });
      if (!r.success) throw new Error(r.error || 'Gagal memperbarui insiden');
      setNote('');
      await Promise.all([listQ.refetch(), detailQ.refetch()]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memperbarui insiden');
    } finally {
      setBusy(false);
    }
  };

  const inc = detail?.incident;

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-foreground">Gangguan Jaringan</h1>
          <p className="text-sm text-muted-foreground">ONU yang mati bersamaan dikelompokkan per titik FTTH menjadi satu insiden.</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant={state === 'active' ? 'default' : 'outline'} onClick={() => setState('active')}>Aktif</Button>
          <Button size="sm" variant={state === 'resolved' ? 'default' : 'outline'} onClick={() => setState('resolved')}>Selesai</Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <Card>
          <CardContent className="p-0">
            {listQ.isLoading ? (
              <p className="p-4 text-sm text-muted-foreground">Memuat…</p>
            ) : list.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
                <CheckCircle2 className="h-6 w-6" />
                {state === 'active' ? 'Tidak ada gangguan aktif. Insiden muncul otomatis saat beberapa ONU di satu titik mati bersamaan.' : 'Belum ada insiden selesai.'}
              </div>
            ) : (
              <ul className="divide-y divide-border">
                {list.map((i) => (
                  <li key={i.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(i.id)}
                      className={`w-full px-4 py-3 text-left hover:bg-muted/50 ${selected === i.id ? 'bg-muted/60' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-foreground">{NODE_LABEL[i.nodeType] ?? i.nodeType} {i.nodeName}</span>
                        <Badge className={STATUS_CLS[i.status]}>{STATUS_LABEL[i.status]}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">{i.downCount} dari {i.totalCount} ONU mati · {fmt(i.createdAt)}{i.assigneeName ? ` · ${i.assigneeName}` : ''}</p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          {!selected || !inc ? (
            <CardContent className="flex flex-col items-center gap-2 p-8 text-center text-sm text-muted-foreground">
              <Siren className="h-6 w-6" />
              {selected && detailQ.isLoading ? 'Memuat…' : 'Pilih insiden untuk melihat dampak dan riwayatnya.'}
            </CardContent>
          ) : (
            <>
              <CardHeader className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <CardTitle className="text-base">{inc.title}</CardTitle>
                  <Badge className={STATUS_CLS[inc.status]}>{STATUS_LABEL[inc.status]}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  Dibuka {fmt(inc.createdAt)}
                  {inc.resolvedAt ? ` · selesai ${fmt(inc.resolvedAt)} oleh ${inc.resolvedBy}${inc.autoResolved ? ' (otomatis)' : ''}` : ''}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                {inc.status !== 'resolved' && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <UserRound className="h-4 w-4 text-muted-foreground" />
                      <Select value={inc.assigneeId ?? ''} onValueChange={(v) => act({ assigneeId: v })} disabled={busy}>
                        <SelectTrigger className="w-56"><SelectValue placeholder="Tugaskan ke teknisi" /></SelectTrigger>
                        <SelectContent>
                          {(detail?.technicians ?? []).map((t) => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                    <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Catatan (opsional)" rows={2} />
                    <div className="flex flex-wrap gap-2">
                      {(NEXT[inc.status] ?? []).map((n) => (
                        <Button key={n.to} size="sm" variant={n.to === 'resolved' ? 'default' : 'outline'} disabled={busy} onClick={() => act({ status: n.to, note })}>{n.label}</Button>
                      ))}
                      {note.trim() && (
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => act({ note })}><Send className="mr-1 h-3.5 w-3.5" />Simpan catatan</Button>
                      )}
                    </div>
                    {error && <p className="text-sm text-red-600">{error}</p>}
                  </div>
                )}

                <div>
                  <h3 className="mb-2 text-sm font-medium text-foreground">Pelanggan terdampak ({detail?.customers.length ?? 0})</h3>
                  {detail && detail.customers.length > 0 ? (
                    <ul className="max-h-56 divide-y divide-border overflow-auto rounded-md border border-border text-sm">
                      {detail.customers.map((c) => (
                        <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2">
                          <span className="text-foreground">{c.name} <span className="text-xs text-muted-foreground">{c.username}</span></span>
                          <span className="text-xs text-muted-foreground">{c.odpName} #{c.portNumber}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">Semua ONU di titik ini sudah online.</p>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-medium text-foreground">Riwayat</h3>
                  <ul className="space-y-2 text-sm">
                    {(inc.logs ?? []).map((l) => (
                      <li key={l.id} className="flex gap-3">
                        <span className="w-24 shrink-0 text-xs text-muted-foreground">{fmt(l.createdAt)}</span>
                        <span className="text-foreground">
                          {ACTION_LABEL[l.action] ?? l.action}{l.status ? `: ${STATUS_LABEL[l.status as Status] ?? l.status}` : ''}
                          {l.actorName ? <span className="text-muted-foreground"> · {l.actorName}</span> : null}
                          {l.note ? <span className="block text-muted-foreground">{l.note}</span> : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

export default function IncidentsPage() {
  return (
    <Suspense fallback={null}>
      <IncidentsView />
    </Suspense>
  );
}
