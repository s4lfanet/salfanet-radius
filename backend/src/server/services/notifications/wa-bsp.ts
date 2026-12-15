/**
 * Penyedia WhatsApp Business API resmi lewat BSP: 360dialog dan Twilio.
 * Logikanya sama dengan meta-cloud.ts: teks bebas dulu, lalu template bila di luar jendela 24 jam.
 */
import { createLogger } from '@/lib/logger';
import { buildTemplatePayload, buildTextPayload, flattenForTemplate, toMetaPhone } from './meta-cloud';

const log = createLogger('whatsapp.bsp');

export interface BspProviderConfig {
  apiKey: string;
  apiUrl?: string | null;
  senderNumber?: string | null;
  templateName?: string | null;
  templateLang?: string | null;
}

type FetchLike = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;

export interface BspSendResult {
  mode: 'text' | 'template';
  messageId?: string;
}

const DIALOG_BASE = 'https://waba-v2.360dialog.io';
const TWILIO_BASE = 'https://api.twilio.com';

/** Hanya host resmi yang diterima agar kunci API tidak terkirim ke alamat lain. */
export function dialogBaseUrl(apiUrl?: string | null): string {
  const u = (apiUrl || '').trim().replace(/\/+$/, '');
  return u === DIALOG_BASE ? u : DIALOG_BASE;
}

async function postJson(fetchImpl: FetchLike, url: string, headers: Record<string, string>, body: string) {
  const res = await fetchImpl(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(20000) });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // Bukan JSON; ditangani lewat status HTTP.
  }
  return { ok: res.ok, status: res.status, json };
}

// ─── 360dialog ────────────────────────────────────────────────────────────────

function dialogErrorText(json: any, status: number): { code?: number; text: string } {
  const e = json?.error || json?.meta || {};
  const code = typeof e.code === 'number' ? e.code : undefined;
  const text = String(e.message || e.developer_message || e.error_data?.details || json?.detail || `HTTP ${status}`);
  return { code, text };
}

export function friendlyDialogError(code: number | undefined, text: string, status: number): string {
  if (status === 401 || status === 403) return '360dialog menolak API key. Periksa D360-API-KEY di kolom API Key.';
  if (code === 131047) return '360dialog: di luar jendela 24 jam. Isi nama template yang sudah disetujui.';
  if (code === 131030) return '360dialog: nomor tujuan belum terdaftar sebagai nomor sandbox/tidak diizinkan.';
  if (code === 131026) return '360dialog: nomor tujuan tidak memakai WhatsApp.';
  if (status === 429 || code === 130429) return '360dialog: terlalu banyak pesan, coba lagi sebentar.';
  return `360dialog: ${text}`;
}

export async function sendVia360dialog(
  provider: BspProviderConfig,
  phone: string,
  message: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<BspSendResult> {
  const key = (provider.apiKey || '').trim();
  if (!key) throw new Error('360dialog membutuhkan API key.');
  const url = `${dialogBaseUrl(provider.apiUrl)}/messages`;
  const to = toMetaPhone(phone);
  const headers = { 'D360-API-KEY': key, 'Content-Type': 'application/json' };

  let mode: BspSendResult['mode'] = 'text';
  let res = await postJson(fetchImpl, url, headers, JSON.stringify(buildTextPayload(to, message)));

  if (!res.ok) {
    const err = dialogErrorText(res.json, res.status);
    const tpl = provider.templateName?.trim();
    if (err.code === 131047 && tpl) {
      log.info('Di luar jendela 24 jam, kirim ulang memakai template', { template: tpl });
      mode = 'template';
      res = await postJson(
        fetchImpl, url, headers,
        JSON.stringify(buildTemplatePayload(to, tpl, provider.templateLang?.trim() || 'id', message)),
      );
    }
  }
  if (!res.ok) {
    const err = dialogErrorText(res.json, res.status);
    log.warn('360dialog menolak pesan', { code: err.code, status: res.status });
    throw new Error(friendlyDialogError(err.code, err.text, res.status));
  }
  return { mode, messageId: res.json?.messages?.[0]?.id };
}

// ─── Twilio ───────────────────────────────────────────────────────────────────

/** Nomor pengirim Twilio dalam bentuk whatsapp:+E164. */
export function twilioAddress(num: string): string {
  const digits = num.replace(/^whatsapp:/i, '').replace(/[^\d]/g, '');
  return `whatsapp:+${digits}`;
}

export function friendlyTwilioError(code: number | undefined, text: string, status: number): string {
  if (status === 401) return 'Twilio menolak kredensial. Format API Key: AccountSid:AuthToken.';
  if (code === 63016) return 'Twilio: di luar jendela 24 jam. Isi Content SID template (HX...) yang sudah disetujui.';
  if (code === 63007 || code === 63015) return 'Twilio: nomor pengirim tidak terdaftar untuk WhatsApp di akun ini.';
  if (code === 63024 || code === 21211) return 'Twilio: nomor tujuan tidak valid.';
  if (code === 63018 || status === 429) return 'Twilio: batas pengiriman tercapai, coba lagi sebentar.';
  return `Twilio: ${text}`;
}

export async function sendViaTwilio(
  provider: BspProviderConfig,
  phone: string,
  message: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<BspSendResult> {
  const [sid, token] = (provider.apiKey || '').split(':').map((s) => s.trim());
  if (!/^AC[0-9a-f]{32}$/i.test(sid || '') || !token) {
    throw new Error('Twilio: API Key harus berformat "AccountSid:AuthToken" (AccountSid diawali AC).');
  }
  if (!provider.senderNumber?.replace(/\D/g, '')) {
    throw new Error('Twilio membutuhkan nomor pengirim WhatsApp (mis. +14155238886).');
  }
  // Host dikunci agar AuthToken tidak terkirim ke alamat lain.
  const url = `${TWILIO_BASE}/2010-04-01/Accounts/${sid}/Messages.json`;
  const headers = {
    Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  };
  const from = twilioAddress(provider.senderNumber);
  const to = `whatsapp:+${toMetaPhone(phone)}`;

  let mode: BspSendResult['mode'] = 'text';
  let res = await postJson(fetchImpl, url, headers, new URLSearchParams({ From: from, To: to, Body: message }).toString());

  if (!res.ok) {
    const tpl = provider.templateName?.trim();
    if (res.json?.code === 63016 && tpl) {
      log.info('Di luar jendela 24 jam, kirim ulang memakai template', { template: tpl });
      mode = 'template';
      res = await postJson(
        fetchImpl, url, headers,
        new URLSearchParams({
          From: from, To: to, ContentSid: tpl,
          ContentVariables: JSON.stringify({ '1': flattenForTemplate(message) }),
        }).toString(),
      );
    }
  }
  if (!res.ok) {
    log.warn('Twilio menolak pesan', { code: res.json?.code, status: res.status });
    throw new Error(friendlyTwilioError(res.json?.code, String(res.json?.message || `HTTP ${res.status}`), res.status));
  }
  return { mode, messageId: res.json?.sid };
}
