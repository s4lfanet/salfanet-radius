/**
 * WhatsApp Cloud API resmi dari Meta (WhatsApp Business Platform).
 *
 * Dipakai sebagai salah satu tipe provider di WhatsAppService. Tidak memakai SMS dan tidak
 * butuh BSP: cukup akun WhatsApp Business (WABA), Phone Number ID, dan access token permanen.
 *
 * Aturan Meta yang memengaruhi cara kirim:
 *  - Pesan teks bebas hanya boleh dalam 24 jam setelah pelanggan terakhir membalas.
 *  - Di luar itu wajib template yang sudah disetujui Meta. Saat Meta menolak teks dengan
 *    kode 131047, pesan dikirim ulang memakai template provider (templateName), dengan seluruh
 *    isi pesan dimasukkan ke variabel {{1}}.
 */
import { createLogger } from '@/lib/logger';

const log = createLogger('whatsapp.meta');

export const META_DEFAULT_BASE_URL = 'https://graph.facebook.com/v22.0';

export interface MetaProviderConfig {
  apiKey: string;
  apiUrl?: string | null;
  /** Phone Number ID (bukan nomor telepon). */
  senderNumber?: string | null;
  templateName?: string | null;
  templateLang?: string | null;
}

export interface MetaError {
  code?: number;
  subcode?: number;
  message: string;
  traceId?: string;
}

export function metaBaseUrl(apiUrl?: string | null): string {
  const v = (apiUrl || '').trim().replace(/\/+$/, '');
  return /^https:\/\/graph\.facebook\.com\/v\d+\.\d+$/.test(v) ? v : META_DEFAULT_BASE_URL;
}

/** Nomor Indonesia ke format E.164 tanpa plus: 0812... dan 62812... jadi 62812... */
export function toMetaPhone(phone: string): string {
  let p = phone.replace(/[^0-9]/g, '');
  if (p.startsWith('0')) p = `62${p.slice(1)}`;
  else if (!p.startsWith('62')) p = `62${p}`;
  return p;
}

export function buildTextPayload(to: string, body: string) {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: { preview_url: false, body },
  };
}

/**
 * Parameter template tidak boleh berisi baris baru, tab, atau lebih dari 4 spasi beruntun,
 * dan panjangnya terbatas. Baris baru diganti " | " agar isi pesan tetap terbaca.
 */
export function flattenForTemplate(message: string): string {
  const flat = message
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.replace(/\t/g, ' ').replace(/ {2,}/g, ' ').trim())
    .filter(Boolean)
    .join(' | ');
  return flat.length > 1000 ? `${flat.slice(0, 997)}...` : flat;
}

export function buildTemplatePayload(to: string, name: string, lang: string, message: string) {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'template',
    template: {
      name,
      language: { code: lang },
      components: [{ type: 'body', parameters: [{ type: 'text', text: flattenForTemplate(message) }] }],
    },
  };
}

export function parseMetaError(json: any, status: number): MetaError {
  const e = json?.error;
  return {
    code: typeof e?.code === 'number' ? e.code : undefined,
    subcode: typeof e?.error_subcode === 'number' ? e.error_subcode : undefined,
    message: e?.error_user_msg || e?.message || `HTTP ${status}`,
    traceId: e?.fbtrace_id,
  };
}

/** 131047 = pesan bebas di luar jendela 24 jam, harus pakai template. */
export function isWindowClosedError(err: MetaError): boolean {
  return err.code === 131047;
}

/** Pesan galat berbahasa Indonesia dengan petunjuk perbaikan untuk kode yang sering muncul. */
export function friendlyMetaError(err: MetaError): string {
  const hint: Record<number, string> = {
    190: 'Access token tidak valid atau kedaluwarsa. Buat token permanen lewat System User di Meta Business.',
    10: 'Izin whatsapp_business_messaging belum diberikan pada token.',
    100: 'Parameter tidak valid. Periksa Phone Number ID dan nama template.',
    131047: 'Di luar jendela 24 jam dan template belum diisi. Isi nama template yang sudah disetujui Meta.',
    131026: 'Pesan tidak bisa dikirim: nomor tidak memakai WhatsApp atau belum menyetujui syarat WhatsApp.',
    131030: 'Nomor penerima belum ada di daftar uji. Tambahkan nomor di Meta, atau pakai nomor produksi.',
    131042: 'Masalah pembayaran di akun WhatsApp Business. Periksa metode pembayaran di Meta.',
    131056: 'Terlalu banyak pesan ke nomor yang sama. Coba lagi nanti.',
    130429: 'Batas kecepatan kirim tercapai. Kurangi ukuran batch atau perbesar jeda.',
    132001: 'Template tidak ditemukan. Periksa nama dan bahasa template (harus sama persis dan sudah disetujui).',
    132012: 'Parameter template tidak cocok. Template harus punya tepat satu variabel {{1}} di body.',
    132015: 'Template dijeda atau dinonaktifkan oleh Meta karena kualitas rendah.',
    132016: 'Template dinonaktifkan oleh Meta.',
  };
  const h = err.code !== undefined ? hint[err.code] : undefined;
  const code = err.code !== undefined ? ` (kode ${err.code})` : '';
  const trace = err.traceId ? ` [trace ${err.traceId}]` : '';
  return `Meta Cloud API${code}: ${h ?? err.message}${trace}`;
}

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<any>;
}>;

export interface MetaSendResult {
  mode: 'text' | 'template';
  messageId?: string;
  waId?: string;
}

/**
 * Kirim satu pesan lewat Cloud API. Teks dulu; bila ditolak karena di luar jendela 24 jam dan
 * template tersedia, kirim ulang sebagai template. Melempar Error berpesan Indonesia bila gagal.
 */
export async function sendViaMetaCloud(
  provider: MetaProviderConfig,
  phone: string,
  message: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<MetaSendResult> {
  const phoneNumberId = (provider.senderNumber || '').trim();
  if (!/^\d{8,20}$/.test(phoneNumberId)) {
    throw new Error('Meta Cloud API membutuhkan Phone Number ID (angka) di kolom Nomor Pengirim.');
  }
  if (!provider.apiKey?.trim()) throw new Error('Meta Cloud API membutuhkan access token.');

  const url = `${metaBaseUrl(provider.apiUrl)}/${phoneNumberId}/messages`;
  const to = toMetaPhone(phone);

  const post = async (payload: unknown) => {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${provider.apiKey.trim()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      // Respons bukan JSON; ditangani lewat status HTTP.
    }
    return { ok: res.ok, status: res.status, json };
  };

  let mode: MetaSendResult['mode'] = 'text';
  let res = await post(buildTextPayload(to, message));

  if (!res.ok) {
    const err = parseMetaError(res.json, res.status);
    const templateName = provider.templateName?.trim();
    if (isWindowClosedError(err) && templateName) {
      log.info('Di luar jendela 24 jam, kirim ulang memakai template', { template: templateName });
      mode = 'template';
      res = await post(buildTemplatePayload(to, templateName, provider.templateLang?.trim() || 'id', message));
    }
  }

  if (!res.ok) {
    const err = parseMetaError(res.json, res.status);
    log.warn('Meta Cloud API menolak pesan', { code: err.code, status: res.status, traceId: err.traceId });
    throw new Error(friendlyMetaError(err));
  }

  return { mode, messageId: res.json?.messages?.[0]?.id, waId: res.json?.contacts?.[0]?.wa_id };
}
