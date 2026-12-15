/**
 * Xendit Payment Session (pengganti Invoice API yang sudah legacy dan dikenai
 * Monthly Maintenance Fee sejak 1 Okt 2026). Murni: tanpa database, bisa dites.
 *
 * POST https://api.xendit.co/sessions, mode PAYMENT_LINK, auth HTTP Basic (secret key).
 * Webhook: payment_session.completed / payment_session.expired, diverifikasi lewat header x-callback-token.
 */
import { createLogger } from '@/lib/logger';

const log = createLogger('xendit.session');

export const XENDIT_SESSIONS_URL = 'https://api.xendit.co/sessions';

export interface XenditSessionParams {
  referenceId: string;
  amount: number;
  description: string;
  customerName: string;
  successUrl?: string;
  cancelUrl?: string;
  /** Masa berlaku dalam detik; bawaan Xendit hanya 30 menit, Invoice lama 24 jam. */
  expiresInSeconds?: number;
}

export interface XenditSessionResult {
  /** payment_session_id (ps-...). Nama `id` dan `invoiceUrl` dipertahankan agar pemanggil lama tidak berubah. */
  id: string;
  invoiceUrl: string;
  expiresAt?: string;
  status?: string;
}

type FetchLike = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;

const isHttps = (u?: string) => !!u && /^https:\/\//i.test(u);

export function buildSessionPayload(p: XenditSessionParams, now: Date = new Date()) {
  const amount = Math.round(p.amount);
  if (!(amount > 0)) throw new Error('Nominal pembayaran harus lebih dari nol.');
  if (!p.referenceId || p.referenceId.length > 64) {
    throw new Error('Reference ID Xendit harus 1-64 karakter.');
  }
  const name = (p.customerName || '').trim().slice(0, 50) || 'Pelanggan';
  const expiresAt = new Date(now.getTime() + (p.expiresInSeconds ?? 86400) * 1000).toISOString();
  return {
    reference_id: p.referenceId,
    session_type: 'PAY',
    mode: 'PAYMENT_LINK',
    amount,
    currency: 'IDR',
    country: 'ID',
    capture_method: 'AUTOMATIC',
    description: (p.description || '').slice(0, 1000),
    customer: {
      reference_id: `cust-${p.referenceId}`.slice(0, 64),
      type: 'INDIVIDUAL',
      individual_detail: { given_names: name },
    },
    expires_at: expiresAt,
    // Xendit mensyaratkan HTTPS; di lingkungan lokal (http) alamat kembali dilewati.
    ...(isHttps(p.successUrl) && { success_return_url: p.successUrl }),
    ...(isHttps(p.cancelUrl) && { cancel_return_url: p.cancelUrl }),
  };
}

export async function createXenditSession(
  secretKey: string,
  params: XenditSessionParams,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<XenditSessionResult> {
  const key = (secretKey || '').trim();
  if (!key) throw new Error('Xendit API key belum diisi.');

  const res = await fetchImpl(XENDIT_SESSIONS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${key}:`).toString('base64')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(buildSessionPayload(params)),
    signal: AbortSignal.timeout(20000),
  });

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // Bukan JSON; ditangani lewat status HTTP.
  }

  if (!res.ok || !json?.payment_link_url) {
    const code = json?.error_code || json?.code;
    const msg = json?.message || `HTTP ${res.status}`;
    log.warn('Xendit menolak pembuatan session', { status: res.status, code });
    if (res.status === 401 || res.status === 403) {
      throw new Error('Xendit menolak API key. Periksa secret key di pengaturan payment gateway.');
    }
    throw new Error(`Xendit: ${msg}${code ? ` (${code})` : ''}`);
  }

  return {
    id: json.payment_session_id,
    invoiceUrl: json.payment_link_url,
    expiresAt: json.expires_at,
    status: json.status,
  };
}

export interface SessionWebhook {
  orderId: string;
  status: string; // dinormalkan: settlement | expire | status lain huruf kecil
  transactionId: string;
  amount?: number;
  paymentType: string;
  paidAt: Date | null;
}

/** Mengenali webhook Payment Session. Mengembalikan null bila bukan webhook session. */
export function parseSessionWebhook(body: any, now: Date = new Date()): SessionWebhook | null {
  const event = body?.event;
  const data = body?.data;
  if (typeof event !== 'string' || !event.startsWith('payment_session.') || !data?.reference_id) return null;

  let status: string;
  let paidAt: Date | null = null;
  if (event === 'payment_session.completed') {
    status = 'settlement';
    paidAt = now;
  } else if (event === 'payment_session.expired') {
    status = 'expire';
  } else {
    status = String(data.status || event.split('.')[1] || '').toLowerCase();
  }

  const amount = Number(data.amount);
  return {
    orderId: String(data.reference_id),
    status,
    transactionId: String(data.payment_session_id || data.payment_id || ''),
    amount: Number.isFinite(amount) && amount > 0 ? Math.round(amount) : undefined,
    paymentType: String(data.payment_channel || data.channel_code || ''),
    paidAt,
  };
}
