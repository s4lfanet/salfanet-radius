/**
 * GoKaChat WhatsApp Unofficial API (nomor WhatsApp biasa yang ditautkan lewat scan QR).
 * Docs: dashboard GoKaChat > WhatsApp Unofficial > Dokumentasi.
 * Auth: "Authorization: Bearer <token>" (token berawalan gkc_). Pengiriman asinkron: API menjawab
 * 202 dan pesan masuk antrean; status akhir (sent/delivered/failed) tidak ditunggu di sini.
 * senderNumber (opsional) = deviceId bila akun punya beberapa device; kosong = device pertama.
 */
export interface GokachatProviderConfig {
  apiKey: string;
  apiUrl?: string | null;
  senderNumber?: string | null;
}

type FetchLike = (url: string, init: any) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>;

export interface GokachatSendResult {
  id?: string;
  status?: string;
  queuePosition?: number;
}

export const GOKACHAT_BASE = 'https://gokachat.com/api/v1/unofficial';

/** Hanya alamat resmi yang diterima agar token tidak terkirim ke host lain. */
export function gokachatBaseUrl(apiUrl?: string | null): string {
  const u = (apiUrl || '').trim().replace(/\/+$/, '');
  return u === GOKACHAT_BASE ? u : GOKACHAT_BASE;
}

/** 0812... dan +62 812... menjadi 62812... (format yang diminta API). */
export function gokachatPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

export async function sendViaGokachat(
  provider: GokachatProviderConfig,
  phone: string,
  message: string,
  fetchImpl: FetchLike = fetch as unknown as FetchLike,
): Promise<GokachatSendResult> {
  const token = (provider.apiKey || '').trim();
  if (!token) throw new Error('GoKaChat membutuhkan API token (gkc_...)');

  const body: Record<string, string> = { to: gokachatPhone(phone), text: message };
  const deviceId = (provider.senderNumber || '').trim();
  if (deviceId) body.deviceId = deviceId;

  const res = await fetchImpl(`${gokachatBaseUrl(provider.apiUrl)}/messages`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20000),
  });

  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // Bukan JSON; ditangani lewat status HTTP.
  }

  if (res.status === 401 || res.status === 403) throw new Error('GoKaChat: API token tidak valid atau ditolak');
  if (res.status === 429) throw new Error('GoKaChat: batas 120 request per menit tercapai, coba lagi sebentar');
  if (!res.ok) {
    const detail = json?.error?.message || json?.message || (typeof json?.error === 'string' ? json.error : '');
    throw new Error(`GoKaChat error ${res.status}${detail ? `: ${detail}` : ''}`);
  }
  const data = json?.data;
  return { id: data?.id, status: data?.status, queuePosition: data?.queuePosition };
}
