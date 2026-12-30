/**
 * Status transaksi langsung dari gateway, dipakai saat webhook tidak sampai.
 * Murni (tanpa database) agar bisa dites.
 */
import crypto from 'crypto';

/**
 * Nominal tagihan dari angka Tripay: `total` adalah yang dibayar pelanggan,
 * jadi biaya yang dibebankan ke pelanggan harus dikeluarkan dulu.
 */
export function tripayBaseAmount(total: unknown, feeCustomer: unknown): number | undefined {
  const paid = Number(total);
  if (!Number.isFinite(paid) || paid <= 0) return undefined;
  const fee = Number(feeCustomer);
  return Math.round(paid - (Number.isFinite(fee) && fee > 0 ? fee : 0));
}

export interface GatewayCredentials {
  midtransServerKey?: string | null;
  midtransEnvironment?: string | null;
  xenditApiKey?: string | null;
  duitkuMerchantCode?: string | null;
  duitkuApiKey?: string | null;
  duitkuEnvironment?: string | null;
  tripayApiKey?: string | null;
  tripayEnvironment?: string | null;
}

export interface PaidStatus {
  amount?: number;
  paymentType: string;
  transactionId: string;
}

type FetchLike = (url: string, init: any) => Promise<{ ok: boolean; json: () => Promise<any> }>;

const basic = (key: string) => `Basic ${Buffer.from(`${key}:`).toString('base64')}`;
const toAmount = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : undefined);

/**
 * Mengembalikan data pembayaran hanya bila gateway menyatakan sudah dibayar;
 * selain itu (masih menunggu, kedaluwarsa, tidak bisa dicek) null.
 */
export async function fetchPaidStatus(
  order: { gateway: string; orderId: string; transactionId?: string | null },
  config: GatewayCredentials,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<PaidStatus | null> {
  const { gateway, orderId, transactionId } = order;
  const signal = AbortSignal.timeout(10_000);
  const get = async (url: string, authorization: string) => {
    const res = await fetchImpl(url, { headers: { Authorization: authorization, Accept: 'application/json' }, signal });
    return res.ok ? res.json() : null;
  };

  if (gateway === 'midtrans') {
    if (!config.midtransServerKey) return null;
    const host = config.midtransEnvironment === 'production' ? 'https://api.midtrans.com' : 'https://api.sandbox.midtrans.com';
    const data = await get(`${host}/v2/${encodeURIComponent(orderId)}/status`, basic(config.midtransServerKey));
    const paid = data?.transaction_status === 'settlement' || (data?.transaction_status === 'capture' && data?.fraud_status === 'accept');
    if (!paid || data.order_id !== orderId) return null;
    return { amount: toAmount(data.gross_amount), paymentType: data.payment_type || '', transactionId: data.transaction_id || '' };
  }

  if (gateway === 'xendit') {
    // Hanya Payment Session (ps-...); tautan Invoice lama tidak dicek.
    if (!config.xenditApiKey || !transactionId?.startsWith('ps-')) return null;
    const data = await get(`https://api.xendit.co/sessions/${encodeURIComponent(transactionId)}`, basic(config.xenditApiKey.trim()));
    if (data?.status !== 'COMPLETED' || data.reference_id !== orderId) return null;
    return { amount: toAmount(data.amount), paymentType: '', transactionId };
  }

  if (gateway === 'duitku') {
    const { duitkuMerchantCode: merchantCode, duitkuApiKey: apiKey } = config;
    if (!merchantCode || !apiKey) return null;
    const host = config.duitkuEnvironment === 'sandbox' ? 'https://sandbox.duitku.com' : 'https://passport.duitku.com';
    const res = await fetchImpl(`${host}/webapi/api/merchant/transactionStatus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        merchantCode,
        merchantOrderId: orderId,
        signature: crypto.createHash('md5').update(`${merchantCode}${orderId}${apiKey}`).digest('hex'),
      }),
      signal,
    });
    const data = res.ok ? await res.json() : null;
    if (data?.statusCode !== '00' || data.merchantOrderId !== orderId) return null;
    return { amount: toAmount(data.amount), paymentType: '', transactionId: data.reference || '' };
  }

  if (gateway === 'tripay') {
    if (!config.tripayApiKey || !transactionId) return null;
    const host = config.tripayEnvironment === 'sandbox' ? 'https://tripay.co.id/api-sandbox' : 'https://tripay.co.id/api';
    const body = await get(`${host}/transaction/detail?reference=${encodeURIComponent(transactionId)}`, `Bearer ${config.tripayApiKey}`);
    const data = body?.data;
    if (!body?.success || data?.status !== 'PAID' || data.merchant_ref !== orderId) return null;
    return {
      amount: tripayBaseAmount(data.total_amount ?? data.amount, data.fee_customer),
      paymentType: data.payment_method || '',
      transactionId,
    };
  }

  return null;
}
