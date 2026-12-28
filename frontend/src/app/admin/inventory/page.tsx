'use client';

import { useState } from 'react';
import { Package, Plus, Search, RefreshCw, Loader2, X, Pencil, Trash2 } from 'lucide-react';
import { formatWIB } from '@/lib/timezone';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { useAdminPermissions } from '../admin-context';

interface Item {
  id: string; sku: string; name: string; unit: string;
  categoryId: string | null; supplierId: string | null;
  minimumStock: number; currentStock: number; purchasePrice: number; sellingPrice: number;
  location: string | null; notes: string | null;
  category: { name: string } | null;
}
interface Ref { id: string; name: string; phone?: string | null }
interface Movement {
  id: string; movementType: 'IN' | 'OUT' | 'ADJUSTMENT'; quantity: number; previousStock: number; newStock: number;
  notes: string | null; userName: string | null; createdAt: string;
  item: { name: string; sku: string; unit: string };
}
type Move = { item: Item; type: 'IN' | 'OUT' | 'ADJUSTMENT' };

const moveLabel = { IN: 'Masuk', OUT: 'Keluar', ADJUSTMENT: 'Penyesuaian' } as const;
const emptyItem = { sku: '', name: '', unit: 'pcs', categoryId: '', supplierId: '', minimumStock: '', initialStock: '', purchasePrice: '', sellingPrice: '', location: '', notes: '' };
const input = 'w-full px-3 py-2 bg-muted/50 border border-border rounded-lg text-sm text-foreground';
const label = 'text-xs font-semibold text-muted-foreground mb-1 block';
const smallButton = 'h-8 px-3 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors inline-flex items-center gap-1';
const primaryButton = 'h-8 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-medium hover:brightness-110 disabled:opacity-50 inline-flex items-center gap-1.5';
const json = (body: unknown, method: string) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const items = useApiQuery<{ items: Item[] }>('/api/inventory/items');
  const refs = useApiQuery<{ categories: Ref[]; suppliers: Ref[] }>('/api/inventory/refs');
  const history = useApiQuery<{ movements: Movement[] }>('/api/inventory/movements');
  const canManage = useAdminPermissions().includes('inventory.manage');

  const [tab, setTab] = useState<'items' | 'history' | 'refs'>('items');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Item | 'new' | null>(null);
  const [form, setForm] = useState(emptyItem);
  const [move, setMove] = useState<Move | null>(null);
  const [quantity, setQuantity] = useState('');
  const [note, setNote] = useState('');
  const [refName, setRefName] = useState({ category: '', supplier: '' });
  const [saving, setSaving] = useState(false);

  const reload = () => ['/api/inventory/items', '/api/inventory/refs', '/api/inventory/movements']
    .forEach((path) => queryClient.invalidateQueries({ queryKey: buildQueryKey(path) }));

  const run = async (action: () => Promise<unknown>, done: string) => {
    setSaving(true);
    try {
      await action();
      showSuccess(done);
      reload();
      return true;
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Gagal menyimpan');
      return false;
    } finally {
      setSaving(false);
    }
  };

  const openItem = (item: Item | 'new') => {
    setEditing(item);
    setForm(item === 'new' ? emptyItem : {
      sku: item.sku, name: item.name, unit: item.unit, categoryId: item.categoryId ?? '', supplierId: item.supplierId ?? '',
      minimumStock: String(item.minimumStock), initialStock: '', purchasePrice: String(item.purchasePrice),
      sellingPrice: String(item.sellingPrice), location: item.location ?? '', notes: item.notes ?? '',
    });
  };

  const saveItem = async () => {
    const isNew = editing === 'new';
    const path = isNew ? '/api/inventory/items' : `/api/inventory/items/${(editing as Item).id}`;
    if (await run(() => apiAdmin(path, json(form, isNew ? 'POST' : 'PUT')), 'Barang disimpan')) setEditing(null);
  };

  const removeItem = async (item: Item) => {
    if (!(await showConfirm(`Hapus "${item.name}" dari daftar? Riwayatnya tetap tersimpan.`, 'Hapus Barang'))) return;
    await run(() => apiAdmin(`/api/inventory/items/${item.id}`, { method: 'DELETE' }), 'Barang dihapus');
  };

  const openMove = (next: Move) => {
    setMove(next);
    setQuantity(next.type === 'ADJUSTMENT' ? String(next.item.currentStock) : '');
    setNote('');
  };

  const saveMove = async () => {
    if (!move) return;
    const body = { itemId: move.item.id, type: move.type, quantity, notes: note };
    if (await run(() => apiAdmin('/api/inventory/movements', json(body, 'POST')), 'Stok diperbarui')) setMove(null);
  };

  const addRef = async (type: 'category' | 'supplier') => {
    if (await run(() => apiAdmin('/api/inventory/refs', json({ type, name: refName[type] }, 'POST')), 'Disimpan')) {
      setRefName((r) => ({ ...r, [type]: '' }));
    }
  };

  const removeRef = async (type: 'category' | 'supplier', ref: Ref) => {
    if (!(await showConfirm(`Hapus "${ref.name}"? Barang yang memakainya tetap ada.`, 'Hapus'))) return;
    await run(() => apiAdmin(`/api/inventory/refs?type=${type}&id=${ref.id}`, { method: 'DELETE' }), 'Dihapus');
  };

  const all = items.data?.items ?? [];
  const q = search.trim().toLowerCase();
  const shown = all.filter((i) => !q || i.name.toLowerCase().includes(q) || i.sku.toLowerCase().includes(q));
  const lowCount = all.filter((i) => i.currentStock < i.minimumStock).length;
  const current = tab === 'items' ? items : tab === 'history' ? history : refs;

  const field = (key: keyof typeof emptyItem, title: string, type = 'text') => (
    <div>
      <label className={label} htmlFor={`item-${key}`}>{title}</label>
      <input id={`item-${key}`} type={type} min={type === 'number' ? 0 : undefined} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} className={input} />
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-[1.375rem] font-bold text-foreground flex items-center gap-2 tracking-tight"><Package className="h-5 w-5" /> Stok Barang</h1>
          <p className="text-xs text-muted-foreground mt-1">{lowCount > 0 ? `${lowCount} barang di bawah stok minimum` : 'Barang masuk, keluar, dan sisa stok'}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={reload} className={smallButton} aria-label="Muat ulang"><RefreshCw className="w-3.5 h-3.5" /></button>
          {canManage && <button onClick={() => openItem('new')} className={primaryButton}><Plus className="w-3.5 h-3.5" /> Tambah barang</button>}
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto">
        {([['items', 'Barang'], ['history', 'Riwayat'], ['refs', 'Kategori & Supplier']] as const).map(([key, title]) => (
          <button key={key} onClick={() => setTab(key)} aria-pressed={tab === key} className={tab === key ? primaryButton : smallButton}>{title}</button>
        ))}
      </div>

      {current.isLoading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>
      ) : current.error ? (
        <p className="py-10 text-center text-sm text-muted-foreground">Data stok gagal dimuat. Tekan tombol muat ulang.</p>
      ) : tab === 'items' ? (
        <>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Cari nama atau kode" aria-label="Cari barang" className="w-full pl-10 pr-3 py-2.5 bg-card border border-border rounded-xl text-sm text-foreground" />
          </div>
          {shown.length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">{all.length === 0 ? 'Belum ada barang. Tekan Tambah barang.' : 'Barang tidak ditemukan.'}</p>}
          <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {shown.map((item) => {
              const low = item.currentStock < item.minimumStock;
              return (
                <div key={item.id} className="bg-card border border-border rounded-xl p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground break-words">{item.name}</p>
                      <p className="text-xs text-muted-foreground">{[item.sku, item.category?.name, item.location].filter(Boolean).join(' · ')}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold ${low ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-green-500/10 text-green-700 dark:text-green-400'}`}>{low ? 'Menipis' : 'Aman'}</span>
                  </div>
                  <p className="text-foreground"><span className="text-lg font-bold">{item.currentStock}</span> <span className="text-sm">{item.unit}</span> <span className="text-xs text-muted-foreground">(min {item.minimumStock})</span></p>
                  {canManage && (
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => openMove({ item, type: 'IN' })} className={smallButton}>Masuk</button>
                      <button onClick={() => openMove({ item, type: 'OUT' })} className={smallButton}>Keluar</button>
                      <button onClick={() => openMove({ item, type: 'ADJUSTMENT' })} className={smallButton}>Sesuaikan</button>
                      <button onClick={() => openItem(item)} className={`${smallButton} ml-auto`} aria-label={`Edit ${item.name}`}><Pencil className="w-3.5 h-3.5" /></button>
                      <button onClick={() => removeItem(item)} className={smallButton} aria-label={`Hapus ${item.name}`}><Trash2 className="w-3.5 h-3.5 text-red-600" /></button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      ) : tab === 'history' ? (
        <div className="bg-card border border-border rounded-xl divide-y divide-border">
          {(history.data?.movements ?? []).length === 0 && <p className="py-10 text-center text-sm text-muted-foreground">Belum ada transaksi stok.</p>}
          {(history.data?.movements ?? []).map((m) => (
            <div key={m.id} className="p-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground break-words">{m.item.name}</p>
                <p className="text-xs text-muted-foreground">{[formatWIB(m.createdAt, 'dd MMM yyyy HH:mm'), m.userName, m.notes].filter(Boolean).join(' · ')}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-sm font-semibold text-foreground">{moveLabel[m.movementType]} {m.quantity} {m.item.unit}</p>
                <p className="text-xs text-muted-foreground">{m.previousStock} menjadi {m.newStock}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {([['category', 'Kategori', refs.data?.categories ?? []], ['supplier', 'Supplier', refs.data?.suppliers ?? []]] as const).map(([type, title, list]) => (
            <div key={type} className="bg-card border border-border rounded-xl p-3 space-y-2">
              <h2 className="text-sm font-bold text-foreground">{title}</h2>
              {canManage && (
                <div className="flex gap-2">
                  <input value={refName[type]} onChange={(e) => setRefName((r) => ({ ...r, [type]: e.target.value }))} placeholder={`Nama ${title.toLowerCase()}`} aria-label={`Nama ${title.toLowerCase()}`} className={input} />
                  <button disabled={saving || !refName[type].trim()} onClick={() => addRef(type)} className={primaryButton}>Tambah</button>
                </div>
              )}
              {list.length === 0 && <p className="text-xs text-muted-foreground">Belum ada {title.toLowerCase()}.</p>}
              {list.map((r) => (
                <div key={r.id} className="flex items-center justify-between text-sm text-foreground">
                  <span>{r.name}</span>
                  {canManage && <button onClick={() => removeRef(type, r)} className={smallButton} aria-label={`Hapus ${r.name}`}><Trash2 className="w-3.5 h-3.5 text-red-600" /></button>}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {(editing || move) && (
        <div className="fixed inset-0 bg-slate-950/45 dark:bg-black/60 flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-modal="true" className="bg-card rounded-2xl p-5 w-full max-w-md space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-foreground">{move ? `${moveLabel[move.type]}: ${move.item.name}` : editing === 'new' ? 'Tambah Barang' : 'Edit Barang'}</h2>
              <button onClick={() => { setEditing(null); setMove(null); }} aria-label="Tutup"><X className="w-5 h-5 text-muted-foreground" /></button>
            </div>
            {move ? (
              <>
                <div>
                  <label className={label} htmlFor="move-qty">{move.type === 'ADJUSTMENT' ? 'Stok hasil hitung' : 'Jumlah'} ({move.item.unit})</label>
                  <input id="move-qty" type="number" min={move.type === 'ADJUSTMENT' ? 0 : 1} value={quantity} onChange={(e) => setQuantity(e.target.value)} className={input} />
                </div>
                <div>
                  <label className={label} htmlFor="move-note">Keterangan</label>
                  <input id="move-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: pasang baru pelanggan Budi" className={input} />
                </div>
              </>
            ) : (
              <>
                {field('name', 'Nama barang')}
                <div className="grid grid-cols-2 gap-3">{field('sku', 'Kode')}{field('unit', 'Satuan')}</div>
                <div className="grid grid-cols-2 gap-3">
                  {([['categoryId', 'Kategori', refs.data?.categories], ['supplierId', 'Supplier', refs.data?.suppliers]] as const).map(([key, title, list]) => (
                    <div key={key}>
                      <label className={label} htmlFor={`item-${key}`}>{title}</label>
                      <select id={`item-${key}`} value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} className={input}>
                        <option value="">Tanpa {title.toLowerCase()}</option>
                        {(list ?? []).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {field('minimumStock', 'Stok minimum', 'number')}
                  {editing === 'new' && field('initialStock', 'Stok awal', 'number')}
                </div>
                <div className="grid grid-cols-2 gap-3">{field('purchasePrice', 'Harga beli', 'number')}{field('sellingPrice', 'Harga jual', 'number')}</div>
                {field('location', 'Lokasi simpan')}
              </>
            )}
            <button disabled={saving} onClick={move ? saveMove : saveItem} className={`${primaryButton} w-full justify-center h-10`}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
