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

// ─── Qiscus Omnichannel ───────────────────────────────────────────────────────

const QISCUS_HOSTS = ['https://omnichannel.qiscus.com', 'https://omnichannel-my.qiscus.com'];

/** Hanya dua host resmi Qiscus (Indonesia dan Malaysia) yang diterima. */
export function qiscusBaseUrl(apiUrl?: string | null): string {
  const u = (apiUrl || '').trim().replace(/\/+$/, '');
  return QISCUS_HOSTS.includes(u) ? u : QISCUS_HOSTS[0];
}

function errorText(json: any, status: number): string {
  const e = json?.error;
  return String(
    (typeof e === 'string' ? e : e?.message) || json?.message || json?.errors?.[0]?.message || json?.errors?.[0] || `HTTP ${status}`,
  );
}

/**
 * Qiscus: API Key = "AppID:SecretKey", Nomor Pengirim = Channel ID,
 * nama template = "namespace/nama_template" (dari Outbound, WhatsApp Broadcast Template).
 */
export async function sendViaQiscus(
  provider: BspProviderConfig,
  phone: string,
  message: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<BspSendResult> {
  const idx = (provider.apiKey || '').indexOf(':');
  const appId = idx > 0 ? provider.apiKey.slice(0, idx).trim() : '';
  const secret = idx > 0 ? provider.apiKey.slice(idx + 1).trim() : '';
  const channelId = (provider.senderNumber || '').trim();
  if (!appId || !secret) throw new Error('Qiscus: API Key harus berformat "AppID:SecretKey".');
  if (!/^[\w-]+$/.test(channelId) || !/^[\w-]+$/.test(appId)) {
    throw new Error('Qiscus membutuhkan Channel ID di kolom Nomor Pengirim.');
  }
  const url = `${qiscusBaseUrl(provider.apiUrl)}/whatsapp/v1/${appId}/${channelId}/messages`;
  const headers = { 'Qiscus-App-Id': appId, 'Qiscus-Secret-Key': secret, 'Content-Type': 'application/json' };
  const to = toMetaPhone(phone);

  let mode: BspSendResult['mode'] = 'text';
  let res = await postJson(
    fetchImpl, url, headers,
    JSON.stringify({ recipient_type: 'individual', to, type: 'text', text: { body: message } }),
  );

  if (!res.ok) {
    const tpl = provider.templateName?.trim() || '';
    const [namespace, name] = tpl.split('/').map((s) => s.trim());
    // Dokumentasi Qiscus tidak mencantumkan kode galat di luar 24 jam, jadi semua galat 4xx selain
    // kredensial/batas kirim dicoba ulang sebagai template (pesan yang gagal tidak terkirim).
    const retryable = res.status >= 400 && res.status < 500 && ![401, 403, 429].includes(res.status);
    if (retryable && namespace && name) {
      log.info('Pesan teks ditolak Qiscus, kirim ulang memakai template', { template: name, status: res.status });
      mode = 'template';
      res = await postJson(
        fetchImpl, url, headers,
        JSON.stringify({
          recipient_type: 'individual',
          to,
          type: 'template',
          template: {
            namespace,
            name,
            language: { policy: 'deterministic', code: provider.templateLang?.trim() || 'id' },
            components: [{ type: 'body', parameters: [{ type: 'text', text: flattenForTemplate(message) }] }],
          },
        }),
      );
    }
  }
  if (!res.ok) {
    log.warn('Qiscus menolak pesan', { status: res.status });
    if (res.status === 401 || res.status === 403) throw new Error('Qiscus menolak kredensial. Periksa AppID dan Secret Key.');
    if (!provider.templateName?.includes('/')) {
      throw new Error(`Qiscus: ${errorText(res.json, res.status)}. Bila pelanggan belum membalas dalam 24 jam, isi template dengan format namespace/nama_template.`);
    }
    throw new Error(`Qiscus: ${errorText(res.json, res.status)}`);
  }
  return { mode, messageId: res.json?.messages?.[0]?.id };
}

// ─── Mekari Qontak ────────────────────────────────────────────────────────────

const QONTAK_URL = 'https://service-chat.qontak.com/api/open/v1/broadcasts/whatsapp/direct';

/**
 * Qontak hanya mengirim lewat template (broadcast direct), tanpa teks bebas.
 * API Key = access token, Nomor Pengirim = Channel Integration ID, nama template = Message Template ID.
 * Template perlu satu variabel body {{1}} yang berisi seluruh pesan.
 */
export async function sendViaQontak(
  provider: BspProviderConfig,
  phone: string,
  message: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<BspSendResult> {
  const token = (provider.apiKey || '').trim();
  const channelId = (provider.senderNumber || '').trim();
  const templateId = (provider.templateName || '').trim();
  if (!token) throw new Error('Qontak membutuhkan access token di kolom API Key.');
  if (!channelId) throw new Error('Qontak membutuhkan Channel Integration ID di kolom Nomor Pengirim.');
  if (!templateId) throw new Error('Qontak hanya mengirim lewat template. Isi Message Template ID yang sudah disetujui.');

  const to = toMetaPhone(phone);
  const res = await postJson(
    fetchImpl,
    QONTAK_URL, // host dikunci agar token tidak terkirim ke alamat lain
    { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    JSON.stringify({
      to_name: to,
      to_number: to,
      message_template_id: templateId,
      channel_integration_id: channelId,
      language: { code: provider.templateLang?.trim() || 'id' },
      parameters: { body: [{ key: '1', value: 'pesan', value_text: flattenForTemplate(message) }] },
    }),
  );
  if (!res.ok) {
    log.warn('Qontak menolak pesan', { status: res.status });
    if (res.status === 401 || res.status === 403) throw new Error('Qontak menolak access token. Periksa token di kolom API Key.');
    throw new Error(`Qontak: ${errorText(res.json, res.status)}`);
  }
  return { mode: 'template', messageId: res.json?.data?.id || res.json?.id };
}
