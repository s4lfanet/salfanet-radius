'use client';

import { useState } from 'react';
import { RefreshCw, Smartphone } from 'lucide-react';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { showError, showSuccess } from '@/lib/sweetalert';
import { PpobHistory, PpobShop, ppobInput, ppobLabel, type PpobProduct, type PpobTransaction } from '@/components/ppob/PpobShop';
import { useAdminPermissions } from '../admin-context';

interface Setting {
  username: string; hasApiKey: boolean; hasWebhookSecret: boolean;
  agentMarkup: number; customerMarkup: number; isActive: boolean; testing: boolean;
}
interface Data { active: boolean; products: PpobProduct[]; transactions: PpobTransaction[]; productCount: number; setting: Setting }

const json = (body: unknown, method: string) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const tabs = { sell: 'Jual', history: 'Transaksi', settings: 'Pengaturan' } as const;

function Settings({ setting, productCount, onSaved }: { setting: Setting; productCount: number; onSaved: () => void }) {
  const [form, setForm] = useState({ ...setting, apiKey: '', webhookSecret: '' });
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<string>) => {
    setBusy(true);
    try {
      showSuccess(await action());
      onSaved();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Gagal');
    } finally {
      setBusy(false);
    }
  };
  const save = () => run(async () => { await apiAdmin('/api/digiflazz/settings', json(form, 'PUT')); return 'Pengaturan disimpan'; });
  const sync = () => run(async () => `${(await apiAdmin<{ count: number }>('/api/digiflazz/sync', { method: 'POST' })).count} produk diambil`);

  const field = (label: string, key: 'username' | 'apiKey' | 'webhookSecret', type = 'text', placeholder = '') => (
    <label className="block"><span className={ppobLabel}>{label}</span>
      <input className={ppobInput} type={type} autoComplete="off" placeholder={placeholder} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
    </label>
  );
  const markup = (label: string, key: 'agentMarkup' | 'customerMarkup') => (
    <label className="block"><span className={ppobLabel}>{label}</span>
      <input className={ppobInput} type="number" min="0" value={form[key]} onChange={(e) => setForm({ ...form, [key]: Number(e.target.value) })} />
    </label>
  );
  const check = (label: string, key: 'isActive' | 'testing') => (
    <label className="flex items-center gap-2 text-sm text-foreground">
      <input type="checkbox" checked={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.checked })} />{label}
    </label>
  );

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3 max-w-2xl">
      {field('Username Digiflazz', 'username')}
      {field('API key', 'apiKey', 'password', setting.hasApiKey ? 'Sudah tersimpan, isi untuk mengganti' : '')}
      {field('Secret webhook', 'webhookSecret', 'password', setting.hasWebhookSecret ? 'Sudah tersimpan, isi untuk mengganti' : '')}
      <p className="text-xs text-muted-foreground">Di Digiflazz, daftarkan IP server ini dan isi URL webhook: alamat web Anda diikuti /api/digiflazz/webhook.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {markup('Untung per transaksi agen (Rp)', 'agentMarkup')}
        {markup('Untung per transaksi pelanggan dan admin (Rp)', 'customerMarkup')}
      </div>
      {check('Aktifkan penjualan', 'isActive')}
      {check('Mode uji coba Digiflazz', 'testing')}
      <div className="flex flex-wrap gap-2">
        <button onClick={save} disabled={busy} className="h-9 px-4 rounded-xl bg-primary text-primary-foreground text-sm font-medium disabled:opacity-50">Simpan</button>
        <button onClick={sync} disabled={busy || !setting.hasApiKey} className="h-9 px-4 rounded-xl border border-border text-sm text-foreground disabled:opacity-50 inline-flex items-center gap-2">
          <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />Ambil daftar produk
        </button>
      </div>
      <p className="text-xs text-muted-foreground">{productCount} produk tersimpan. Ambil ulang bila harga berubah.</p>
    </div>
  );
}

export default function PpobAdminPage() {
  const queryClient = useQueryClient();
  const query = useApiQuery<Data>('/api/digiflazz');
  const permissions = useAdminPermissions();
  const canSell = permissions.includes('digiflazz.sell');
  const canManage = permissions.includes('digiflazz.manage');
  const [tab, setTab] = useState<keyof typeof tabs>('sell');
  const reload = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/digiflazz') });
  const data = query.data;
  const visible = (Object.keys(tabs) as (keyof typeof tabs)[]).filter((t) => (t !== 'sell' || canSell) && (t !== 'settings' || canManage));
  const current = visible.includes(tab) ? tab : 'history';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold text-foreground flex items-center gap-2"><Smartphone className="w-5 h-5" />Pulsa & PPOB</h1>
        <p className="text-sm text-muted-foreground">Jual pulsa, paket data, token PLN, e-wallet, dan voucher game lewat Digiflazz.</p>
      </div>
      <div className="flex gap-2">
        {visible.map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`h-8 px-3 rounded-lg text-xs font-medium border border-border ${current === t ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted'}`}>{tabs[t]}</button>
        ))}
      </div>
      {query.error ? <p className="text-sm text-destructive">Data gagal dimuat. Muat ulang halaman.</p> : !data ? <p className="text-sm text-muted-foreground">Memuat…</p> : (
        <>
          {current === 'sell' && (data.active
            ? <div className="max-w-2xl"><PpobShop products={data.products} onDone={reload} buy={(body) => apiAdmin('/api/digiflazz', json(body, 'POST'))} /></div>
            : <p className="text-sm text-muted-foreground">Penjualan belum aktif. Isi akun di tab Pengaturan, ambil daftar produk, lalu aktifkan.</p>)}
          {current === 'history' && <PpobHistory transactions={data.transactions} showBuyer />}
          {current === 'settings' && <Settings setting={data.setting} productCount={data.productCount} onSaved={reload} />}
        </>
      )}
    </div>
  );
}
