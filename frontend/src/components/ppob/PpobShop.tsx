'use client';

import { useMemo, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { formatWIB } from '@/lib/timezone';
import { showConfirm, showError, showSuccess } from '@/lib/sweetalert';

export interface PpobProduct { sku: string; name: string; category: string; brand: string; price: number }
export interface PpobTransaction {
  id: string; productName: string; customerNo: string; price: number; status: 'PENDING' | 'SUCCESS' | 'FAILED';
  message: string | null; sn: string | null; createdAt: string; buyerName: string;
}

export const rupiah = (value: number) => 'Rp' + value.toLocaleString('id-ID');
export const ppobInput = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground';
export const ppobLabel = 'text-xs font-semibold text-muted-foreground mb-1 block';
const statusText = { PENDING: 'Diproses', SUCCESS: 'Berhasil', FAILED: 'Gagal' };
const statusColor = { PENDING: 'text-amber-600 dark:text-amber-400', SUCCESS: 'text-emerald-600 dark:text-emerald-400', FAILED: 'text-destructive' };

type Buy = (body: { sku: string; customerNo: string; price: number }) => Promise<{ transaction: { status: string; message: string | null; sn: string | null } }>;

export function PpobShop({ products, balance, buy, onDone }: { products: PpobProduct[]; balance?: number; buy: Buy; onDone: () => void }) {
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [sku, setSku] = useState('');
  const [customerNo, setCustomerNo] = useState('');
  const [sending, setSending] = useState(false);

  const categories = useMemo(() => [...new Set(products.map((p) => p.category))], [products]);
  const brands = useMemo(() => [...new Set(products.filter((p) => p.category === category).map((p) => p.brand))], [products, category]);
  const shown = products.filter((p) => p.category === category && p.brand === brand);
  const selected = shown.find((p) => p.sku === sku);

  const submit = async () => {
    if (!selected || !customerNo.trim()) return;
    if (!(await showConfirm(`${selected.name} ke ${customerNo.trim()}, ${rupiah(selected.price)}. Periksa nomornya, transaksi yang berhasil tidak bisa dibatalkan.`, 'Konfirmasi Pembelian'))) return;
    setSending(true);
    try {
      const { transaction } = await buy({ sku: selected.sku, customerNo: customerNo.trim(), price: selected.price });
      if (transaction.status === 'FAILED') showError(transaction.message || 'Transaksi gagal, saldo dikembalikan');
      else showSuccess(transaction.status === 'SUCCESS' ? `Berhasil. ${transaction.sn ? 'SN: ' + transaction.sn : ''}` : 'Sedang diproses. Cek riwayat beberapa menit lagi.');
      setSku('');
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Transaksi gagal');
    } finally {
      setSending(false);
      onDone();
    }
  };

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      {balance !== undefined && <p className="text-sm text-muted-foreground">Saldo: <span className="font-semibold text-foreground">{rupiah(balance)}</span></p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label><span className={ppobLabel}>Kategori</span>
          <select className={ppobInput} value={category} onChange={(e) => { setCategory(e.target.value); setBrand(''); setSku(''); }}>
            <option value="">Pilih kategori</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label><span className={ppobLabel}>Operator / merek</span>
          <select className={ppobInput} value={brand} disabled={!category} onChange={(e) => { setBrand(e.target.value); setSku(''); }}>
            <option value="">Pilih merek</option>
            {brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
      </div>
      <label className="block"><span className={ppobLabel}>Nomor tujuan (HP, ID meter, atau ID game)</span>
        <input className={ppobInput} inputMode="text" value={customerNo} onChange={(e) => setCustomerNo(e.target.value)} placeholder="08xxxxxxxxxx" />
      </label>
      {shown.length > 0 && (
        <ul className="max-h-80 overflow-y-auto divide-y divide-border border border-border rounded-lg">
          {shown.map((p) => (
            <li key={p.sku}>
              <button type="button" onClick={() => setSku(p.sku)} aria-pressed={sku === p.sku} className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left text-sm ${sku === p.sku ? 'bg-primary/10' : 'hover:bg-muted'}`}>
                <span className="text-foreground">{p.name}</span>
                <span className="font-semibold text-foreground whitespace-nowrap">{rupiah(p.price)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={submit} disabled={!selected || !customerNo.trim() || sending} className="w-full h-10 rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50 inline-flex items-center justify-center gap-2">
        {sending && <Loader2 className="w-4 h-4 animate-spin" />}
        {selected ? `Beli ${rupiah(selected.price)}` : 'Beli'}
      </button>
    </div>
  );
}

export function PpobHistory({ transactions, showBuyer }: { transactions: PpobTransaction[]; showBuyer?: boolean }) {
  if (!transactions.length) return <p className="text-sm text-muted-foreground">Belum ada transaksi.</p>;
  return (
    <ul className="bg-card border border-border rounded-xl divide-y divide-border">
      {transactions.map((t) => (
        <li key={t.id} className="p-3 text-sm">
          <div className="flex justify-between gap-3">
            <span className="text-foreground font-medium">{t.productName}</span>
            <span className={`font-semibold whitespace-nowrap ${statusColor[t.status]}`}>{statusText[t.status]}</span>
          </div>
          <div className="flex justify-between gap-3 text-xs text-muted-foreground mt-1">
            <span>{t.customerNo}{showBuyer ? ` · ${t.buyerName}` : ''} · {formatWIB(t.createdAt, 'dd MMM HH:mm')}</span>
            <span className="whitespace-nowrap">{rupiah(t.price)}</span>
          </div>
          {t.sn && <p className="text-xs text-foreground mt-1 break-all">SN: {t.sn}</p>}
          {t.status === 'FAILED' && t.message && <p className="text-xs text-destructive mt-1">{t.message}</p>}
        </li>
      ))}
    </ul>
  );
}
