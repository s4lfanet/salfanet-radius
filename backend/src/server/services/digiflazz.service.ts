import { createHash, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { prisma } from '@/server/db/client';

const BASE = 'https://api.digiflazz.com/v1';

export type Buyer = { type: 'AGENT' | 'ADMIN' | 'CUSTOMER'; id: string; name: string };

export class DigiflazzError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const md5 = (value: string) => createHash('md5').update(value).digest('hex');

export const getSetting = () => prisma.digiflazzSetting.findUnique({ where: { id: 'default' } });

export function priceFor(cost: number, type: Buyer['type'], setting: { agentMarkup: number; customerMarkup: number }) {
  return cost + (type === 'AGENT' ? setting.agentMarkup : setting.customerMarkup);
}

/** Hanya status gagal yang tegas yang mengembalikan saldo. Selain itu tetap menunggu. */
export function readStatus(status: unknown): 'SUCCESS' | 'FAILED' | 'PENDING' {
  const s = String(status ?? '').toLowerCase();
  if (s === 'sukses' || s === 'success') return 'SUCCESS';
  if (s === 'gagal' || s === 'failed') return 'FAILED';
  return 'PENDING';
}

export function validSignature(rawBody: string, header: string | null, secret: string) {
  if (!secret || !header) return false;
  const expected = Buffer.from('sha1=' + createHmac('sha1', secret).update(rawBody).digest('hex'));
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function call(path: string, body: unknown) {
  const res = await fetch(`${BASE}/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  const json = await res.json().catch(() => null);
  if (!json?.data) throw new DigiflazzError(`Digiflazz tidak menjawab dengan benar (HTTP ${res.status}). Coba lagi.`, 502);
  return json.data;
}

export async function syncProducts() {
  const s = await getSetting();
  if (!s?.username || !s.apiKey) throw new DigiflazzError('Isi username dan API key Digiflazz dulu');
  const data = await call('price-list', { cmd: 'prepaid', username: s.username, sign: md5(s.username + s.apiKey + 'pricelist') });
  if (!Array.isArray(data)) throw new DigiflazzError(data.message || 'Daftar harga ditolak Digiflazz. Periksa API key dan IP server yang didaftarkan.', 502);

  const rows = data
    .filter((p) => p.buyer_sku_code && p.price > 0)
    .map((p) => ({
      sku: String(p.buyer_sku_code),
      name: String(p.product_name),
      category: String(p.category),
      brand: String(p.brand),
      cost: Math.round(Number(p.price)),
      isAvailable: !!p.buyer_product_status && !!p.seller_product_status,
    }));
  await prisma.$transaction([
    prisma.digiflazzProduct.deleteMany({}),
    prisma.digiflazzProduct.createMany({ data: rows, skipDuplicates: true }),
  ]);
  return rows.length;
}

export async function listProducts(type: Buyer['type']) {
  const setting = await getSetting();
  if (!setting?.isActive) return { active: false, products: [] };
  const products = await prisma.digiflazzProduct.findMany({
    where: { isAvailable: true },
    orderBy: [{ category: 'asc' }, { brand: 'asc' }, { cost: 'asc' }],
  });
  return {
    active: true,
    products: products.map((p) => ({ sku: p.sku, name: p.name, category: p.category, brand: p.brand, price: priceFor(p.cost, type, setting) })),
  };
}

export function listTransactions(where: { buyerType?: string; buyerId?: string }) {
  return prisma.digiflazzTransaction.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: { id: true, buyerType: true, buyerName: true, productName: true, customerNo: true, price: true, status: true, message: true, sn: true, createdAt: true },
  });
}

/** Catat hasil. Perubahan hanya berlaku dari PENDING, jadi saldo tidak mungkin kembali dua kali. */
export async function settle(id: string, result: { status?: unknown; message?: unknown; sn?: unknown }) {
  const status = readStatus(result.status);
  const data = { status, message: result.message ? String(result.message).slice(0, 190) : null, ...(result.sn ? { sn: String(result.sn) } : {}) };

  await prisma.$transaction(async (tx) => {
    const changed = await tx.digiflazzTransaction.updateMany({ where: { id, status: 'PENDING' }, data });
    if (!changed.count || status !== 'FAILED') return;
    const trx = await tx.digiflazzTransaction.findUniqueOrThrow({ where: { id } });
    const refund = { where: { id: trx.buyerId }, data: { balance: { increment: trx.price } } };
    if (trx.buyerType === 'AGENT') await tx.agent.updateMany(refund);
    if (trx.buyerType === 'CUSTOMER') await tx.pppoeUser.updateMany(refund);
  });
  return prisma.digiflazzTransaction.findUniqueOrThrow({ where: { id } });
}

async function send(trx: { id: string; sku: string; customerNo: string }) {
  const s = await getSetting();
  if (!s?.username || !s.apiKey) return;
  const data = await call('transaction', {
    username: s.username,
    buyer_sku_code: trx.sku,
    customer_no: trx.customerNo,
    ref_id: trx.id,
    sign: md5(s.username + s.apiKey + trx.id),
    ...(s.testing && { testing: true }),
  });
  await settle(trx.id, data);
}

export async function buy(buyer: Buyer, input: { sku?: unknown; customerNo?: unknown; price?: unknown }) {
  const setting = await getSetting();
  if (!setting?.isActive) throw new DigiflazzError('Penjualan pulsa dan PPOB belum diaktifkan admin');

  const customerNo = String(input.customerNo ?? '').trim();
  if (!/^[A-Za-z0-9._-]{4,40}$/.test(customerNo)) throw new DigiflazzError('Nomor tujuan tidak valid. Isi 4 sampai 40 karakter tanpa spasi.');
  const product = await prisma.digiflazzProduct.findUnique({ where: { sku: String(input.sku ?? '') } });
  if (!product?.isAvailable) throw new DigiflazzError('Produk sedang tidak tersedia. Pilih produk lain.');
  const price = priceFor(product.cost, buyer.type, setting);
  if (Number(input.price) !== price) throw new DigiflazzError('Harga berubah. Muat ulang halaman lalu pilih lagi.', 409);

  const id = 'DG' + Date.now() + randomBytes(3).toString('hex');
  const dedupeKey = [buyer.id, product.sku, customerNo, Math.floor(Date.now() / 60_000)].join(':');

  const trx = await prisma.$transaction(async (tx) => {
    const same = await tx.digiflazzTransaction.findFirst({
      where: { buyerId: buyer.id, sku: product.sku, customerNo, status: 'PENDING' },
      select: { id: true },
    });
    if (same) throw new DigiflazzError('Transaksi yang sama masih diproses. Tunggu hasilnya dulu.', 409);

    if (buyer.type === 'AGENT') {
      const agent = await tx.agent.findUniqueOrThrow({ where: { id: buyer.id } });
      const paid = await tx.agent.updateMany({ where: { id: buyer.id, balance: { gte: price + (agent.minBalance || 0) } }, data: { balance: { decrement: price } } });
      if (!paid.count) throw new DigiflazzError('Saldo tidak cukup. Isi saldo dulu.');
    }
    if (buyer.type === 'CUSTOMER') {
      const paid = await tx.pppoeUser.updateMany({ where: { id: buyer.id, balance: { gte: price } }, data: { balance: { decrement: price } } });
      if (!paid.count) throw new DigiflazzError('Saldo tidak cukup. Isi saldo dulu.');
    }
    return tx.digiflazzTransaction.create({
      data: { id, buyerType: buyer.type, buyerId: buyer.id, buyerName: buyer.name, sku: product.sku, productName: product.name, customerNo, cost: product.cost, price, dedupeKey },
    });
  }).catch((error) => {
    if ((error as { code?: string }).code === 'P2002') throw new DigiflazzError('Transaksi yang sama baru saja dikirim. Cek riwayat.', 409);
    throw error;
  });

  // Jawaban yang tidak jelas dibiarkan menunggu; cron mengirim ulang ref_id yang sama.
  await send(trx).catch((error) => console.error(`[Digiflazz] ${trx.id}:`, error.message));
  return prisma.digiflazzTransaction.findUniqueOrThrow({
    where: { id },
    select: { id: true, status: true, message: true, sn: true, price: true },
  });
}

/**
 * Cek transaksi yang menggantung dengan mengirim ulang ref_id yang sama. Dibatasi 3 hari:
 * Digiflazz bisa menganggap ref_id lama sebagai transaksi baru.
 */
export async function checkPending() {
  const now = Date.now();
  const pending = await prisma.digiflazzTransaction.findMany({
    where: { status: 'PENDING', createdAt: { gt: new Date(now - 3 * 86_400_000), lt: new Date(now - 60_000) } },
    orderBy: { createdAt: 'asc' },
    take: 20,
  });
  const errors: string[] = [];
  for (const trx of pending) await send(trx).catch((e) => errors.push(`${trx.id}: ${e.message}`));
  return { success: errors.length === 0, checked: pending.length, ...(errors.length && { error: errors.slice(0, 3).join('; ') }) };
}
