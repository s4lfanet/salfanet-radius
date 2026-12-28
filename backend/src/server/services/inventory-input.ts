import { InventoryError, text, toCount } from '@/server/services/inventory.service';

export function itemData(body: Record<string, unknown>) {
  const sku = text(body.sku);
  const name = text(body.name);
  if (!sku || !name) throw new InventoryError('Kode dan nama barang wajib diisi');
  return {
    sku,
    name,
    unit: text(body.unit) ?? 'pcs',
    categoryId: text(body.categoryId),
    supplierId: text(body.supplierId),
    minimumStock: toCount(body.minimumStock, 'Stok minimum'),
    purchasePrice: toCount(body.purchasePrice, 'Harga beli'),
    sellingPrice: toCount(body.sellingPrice, 'Harga jual'),
    location: text(body.location),
    notes: text(body.notes),
  };
}
