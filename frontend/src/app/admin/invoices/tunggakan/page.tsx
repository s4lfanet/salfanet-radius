'use client';

import { useMemo, useState } from 'react';
import { Download, Loader2, MessageCircle, Send, X } from 'lucide-react';
import { Chip, EmptyState, ErrorState, PageHeader, SearchField, SkeletonRows } from '@/components/ao';
import { waLink } from '@/components/field/whatsapp';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { apiAdmin } from '@/lib/api';
import { useApiQuery } from '@/lib/api/hooks';
import { showConfirm, showError, showSuccess } from '@/lib/sweetalert';
import { formatWIB, nowWIB } from '@/lib/timezone';

type Bucket = 'current' | 'd1_30' | 'd31_60' | 'd61_90' | 'd90plus';

interface Debtor {
  key: string;
  name: string;
  username: string;
  phone: string;
  status: string;
  area: string;
  router: string;
  total: number;
  buckets: Record<Bucket, number>;
  oldestDays: number;
  oldestDueDate: string;
  oldestInvoiceId: string;
  invoices: { id: string }[];
  lastWaAt: string | null;
}

interface Report {
  totals: Record<Bucket, number>;
  debtors: Debtor[];
}

const BUCKETS: { key: Bucket; label: string }[] = [
  { key: 'current', label: 'Belum jatuh tempo' },
  { key: 'd1_30', label: '1–30 hari' },
  { key: 'd31_60', label: '31–60 hari' },
  { key: 'd61_90', label: '61–90 hari' },
  { key: 'd90plus', label: '> 90 hari' },
];
const PAGE_SIZE = 50;
const ALL = 'all';

const rupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
const late = (days: number) => (days > 0 ? `Telat ${days} hari` : days === 0 ? 'Jatuh tempo hari ini' : `${-days} hari lagi`);
const lastWa = (d: Debtor) => (d.lastWaAt ? formatWIB(new Date(d.lastWaAt), 'dd MMM yyyy HH:mm') : 'Belum pernah');

// A leading = + - @ would be run as a formula by spreadsheet apps.
const csvCell = (v: string | number) => {
  const s = String(v);
  return `"${(typeof v === 'string' && /^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export default function TunggakanPage() {
  const query = useApiQuery<Report>('/api/invoices/receivables');
  const [search, setSearch] = useState('');
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [area, setArea] = useState(ALL);
  const [router, setRouter] = useState(ALL);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [sending, setSending] = useState<string | null>(null);

  const debtors = useMemo(() => query.data?.debtors ?? [], [query.data]);
  const areas = useMemo(() => [...new Set(debtors.map((d) => d.area).filter(Boolean))].sort(), [debtors]);
  const routers = useMemo(() => [...new Set(debtors.map((d) => d.router).filter(Boolean))].sort(), [debtors]);

  const scoped = useMemo(() => {
    const q = search.trim().toLowerCase();
    return debtors.filter(
      (d) =>
        (area === ALL || d.area === area) &&
        (router === ALL || d.router === router) &&
        (!q || `${d.name} ${d.username} ${d.phone}`.toLowerCase().includes(q)),
    );
  }, [debtors, search, area, router]);
  const rows = bucket ? scoped.filter((d) => d.buckets[bucket] > 0) : scoped;
  const amountOf = (d: Debtor) => (bucket ? d.buckets[bucket] : d.total);
  const sorted = bucket ? [...rows].sort((a, b) => amountOf(b) - amountOf(a)) : rows;

  const sum = (b: Bucket) => scoped.reduce((s, d) => s + d.buckets[b], 0);
  const total = scoped.reduce((s, d) => s + d.total, 0);
  const overdue = total - sum('current');

  const sendGateway = async (d: Debtor) => {
    if (!(await showConfirm(`Kirim pengingat tagihan tertua ke ${d.name} lewat WhatsApp?`, 'Kirim pengingat', 'Kirim'))) return;
    setSending(d.key);
    try {
      const res = await apiAdmin<{ success: boolean; error?: string }>('/api/invoices/send-reminder', {
        method: 'POST',
        body: JSON.stringify({ invoiceId: d.oldestInvoiceId, channel: 'whatsapp' }),
      });
      if (!res.success) throw new Error(res.error || 'Pengingat tidak terkirim.');
      await showSuccess('Pengingat terkirim lewat WhatsApp.');
      query.refetch();
    } catch (err) {
      await showError(err instanceof Error ? err.message : 'Pengingat tidak terkirim.');
    } finally {
      setSending(null);
    }
  };

  // Opens the admin's own WhatsApp; used when the gateway is disconnected.
  const sendManual = async (d: Debtor) => {
    // Opened before the request, otherwise the browser blocks it as a popup.
    const tab = window.open('', '_blank');
    try {
      const res = await apiAdmin<{ phone?: string; message?: string; error?: string }>('/api/invoices/send-reminder', {
        method: 'POST',
        body: JSON.stringify({ invoiceId: d.oldestInvoiceId, channel: 'manual' }),
      });
      if (!res.phone || !res.message) throw new Error(res.error || 'Pesan tidak bisa dibuat.');
      const url = waLink(res.phone, res.message);
      if (tab) tab.location.href = url;
      else window.location.href = url;
    } catch (err) {
      tab?.close();
      await showError(err instanceof Error ? err.message : 'Pesan tidak bisa dibuat.');
    }
  };

  const exportCsv = () => {
    const header = ['Nama', 'Username', 'No. HP', 'Area', 'Router', 'Jumlah tagihan', ...BUCKETS.map((b) => b.label), 'Total', 'Telat terlama (hari)', 'WA terakhir'];
    const lines = sorted.map((d) => [
      d.name, d.username, d.phone, d.area, d.router, d.invoices.length,
      ...BUCKETS.map((b) => d.buckets[b.key]), d.total, Math.max(d.oldestDays, 0), lastWa(d),
    ]);
    const csv = [header, ...lines].map((l) => l.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `tunggakan-${formatWIB(nowWIB(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const actions = (d: Debtor) => (
    <div className="flex gap-2">
      <Button size="sm" variant="outline" disabled={!d.phone || sending === d.key} onClick={() => sendGateway(d)}>
        {sending === d.key ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        Kirim WA
      </Button>
      <Button size="sm" variant="ghost" disabled={!d.phone} onClick={() => sendManual(d)}>
        <MessageCircle className="h-4 w-4" />
        Manual
      </Button>
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Daftar Tunggakan"
        description="Tagihan belum dibayar per pelanggan, menurut lama keterlambatan."
        actions={
          <Button variant="outline" size="sm" onClick={exportCsv} disabled={sorted.length === 0}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      {query.isError ? (
        <ErrorState onRetry={() => query.refetch()} />
      ) : query.isLoading ? (
        <SkeletonRows rows={6} />
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
            <div className="bg-card p-3">
              <dt className="text-xs text-muted-foreground">Total tunggakan lewat tempo</dt>
              <dd className="mt-1 text-lg font-bold tabular-nums">{rupiah(overdue)}</dd>
            </div>
            {BUCKETS.map((b) => (
              <button
                key={b.key}
                type="button"
                aria-pressed={bucket === b.key}
                onClick={() => setBucket(bucket === b.key ? null : b.key)}
                className={`ao-focus p-3 text-left ${bucket === b.key ? 'bg-primary/10' : 'bg-card hover:bg-muted'}`}
              >
                <dt className="text-xs text-muted-foreground">{b.label}</dt>
                <dd className="mt-1 text-base font-semibold tabular-nums">{rupiah(sum(b.key))}</dd>
              </button>
            ))}
          </dl>

          <div className="flex flex-col gap-2 sm:flex-row">
            <SearchField value={search} onChange={setSearch} placeholder="Cari nama, username, atau nomor HP" />
            <Select value={area} onValueChange={setArea}>
              <SelectTrigger className="sm:w-44" aria-label="Area"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua area</SelectItem>
                {areas.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={router} onValueChange={setRouter}>
              <SelectTrigger className="sm:w-44" aria-label="Router"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua router</SelectItem>
                {routers.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{sorted.length} pelanggan, terbesar di atas</span>
            {bucket && <Chip active onClick={() => setBucket(null)}>{BUCKETS.find((b) => b.key === bucket)?.label}<X className="h-3 w-3" /></Chip>}
          </div>

          {sorted.length === 0 ? (
            <EmptyState title="Tidak ada tunggakan" description={debtors.length ? 'Ubah pencarian atau filter.' : 'Semua tagihan sudah lunas.'} />
          ) : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-card">
              {sorted.slice(0, limit).map((d) => (
                <li key={d.key} className="flex flex-col gap-2 p-3 lg:flex-row lg:items-center lg:gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {[d.username, d.phone, d.area, d.router].filter(Boolean).join(', ') || '-'}
                    </p>
                  </div>
                  <div className="lg:w-40 lg:text-right">
                    <p className="font-semibold tabular-nums">{rupiah(amountOf(d))}</p>
                    <p className={`text-xs ${d.oldestDays > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                      {d.invoices.length} tagihan, {late(d.oldestDays).toLowerCase()}
                    </p>
                  </div>
                  <p className="text-xs text-muted-foreground lg:w-40">WA terakhir: {lastWa(d)}</p>
                  {actions(d)}
                </li>
              ))}
            </ul>
          )}
          {sorted.length > limit && (
            <Button variant="outline" className="w-full" onClick={() => setLimit(limit + PAGE_SIZE)}>
              Tampilkan lebih banyak
            </Button>
          )}
        </>
      )}
    </div>
  );
}
