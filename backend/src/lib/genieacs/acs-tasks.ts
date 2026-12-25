/**
 * Pengirim perintah ubah parameter modem yang cocok untuk GenieACS asli maupun Native ACS.
 *
 * GenieACS meneruskan daftar parameter apa adanya. Native ACS menolak SELURUH perintah (400) bila satu
 * jalur saja tidak dimiliki modem itu, terkunci, atau merupakan alias yang sudah digabung (kata sandi WiFi:
 * `PreSharedKey.1.KeyPassphrase` dan `KeyPassphrase` jadi satu kolom, ditulis ke keduanya oleh ACS).
 * Di sini jalur yang ditolak dibuang satu per satu lalu dikirim ulang; hasilnya jujur: kelompok wajib yang
 * tidak punya jalur sama sekali membuat perintah gagal, kelompok pilihan dilaporkan di `skipped`.
 */

export interface AcsCredentials {
  host: string;
  username: string;
  password: string;
  provider: 'genieacs' | 'native';
}

export type AcsParam = [path: string, value: string | number | boolean, type: string];

export interface AcsParamGroup {
  /** Nama untuk pesan ke pengguna. */
  label: string;
  /** Jalur alternatif/alias untuk satu nilai; cukup satu yang diterima. */
  params: AcsParam[];
  required?: boolean;
  /** Tidak perlu dilaporkan bila tidak diterapkan. */
  silent?: boolean;
  /** Dicoba bila semua `params` ditolak. */
  fallback?: AcsParam[];
}

export interface AcsSetResult {
  ok: boolean;
  /** Status HTTP balasan terakhir; 0 bila tidak ada yang dikirim. */
  status: number;
  /** true = sudah dijalankan modem (200); false = masuk antrean (202). */
  executed: boolean;
  taskId?: string;
  error?: string;
  skipped: string[];
}

type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

const REJECTED_PATH = /tidak boleh diubah lewat Native ACS: (\S+)/;
const REJECTED_VALUE = /^([A-Za-z0-9]+): /;

export function basicAuth(creds: Pick<AcsCredentials, 'username' | 'password'>): string {
  return 'Basic ' + Buffer.from(`${creds.username}:${creds.password}`).toString('base64');
}

/** Pesan dari ACS: Native memakai {message}, GenieACS teks biasa. */
export function acsErrorMessage(status: number, text: string): string {
  let detail = text.trim();
  try {
    const json = JSON.parse(detail);
    detail = String(json?.message ?? json?.error ?? json?.detail ?? '');
  } catch {
    if (detail.startsWith('<')) detail = '';
  }
  return detail ? `${detail.slice(0, 200)} (ACS ${status})` : `ACS menjawab ${status}`;
}

/** Native ACS membatasi daftar 1000 perangkat bila `limit` tidak disebut; GenieACS tidak membatasi. */
export function devicesListUrl(creds: Pick<AcsCredentials, 'host' | 'provider'>): string {
  return `${creds.host}/devices${creds.provider === 'native' ? '?limit=5000' : ''}`;
}

export async function setAcsParameters(
  creds: AcsCredentials,
  deviceId: string,
  groups: AcsParamGroup[],
  opts: { waitMs?: number; timeoutMs?: number; fetchImpl?: FetchLike } = {},
): Promise<AcsSetResult> {
  const send = opts.fetchImpl ?? (fetch as unknown as FetchLike);
  const url = `${creds.host}/devices/${encodeURIComponent(deviceId)}/tasks?timeout=${opts.waitMs ?? 10000}&connection_request`;
  let active = groups.filter((g) => g.params.length > 0).map((g) => ({ ...g, params: [...g.params] }));
  const skipped: string[] = [];
  const fail = (status: number, error: string): AcsSetResult => ({ ok: false, status, executed: false, error, skipped });

  // Tiap putaran membuang minimal satu jalur, jadi selalu berakhir.
  for (;;) {
    const parameterValues = active.flatMap((g) => g.params);
    if (parameterValues.length === 0) {
      return fail(0, `Tidak ada yang bisa diubah pada modem ini lewat Native ACS (${skipped.join(', ')}). Muat ulang data modem lalu coba lagi.`);
    }
    const res = await send(url, {
      method: 'POST',
      headers: { Authorization: basicAuth(creds), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'setParameterValues', parameterValues }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 15000),
    });
    const text = await res.text();
    if (res.ok) {
      let taskId: string | undefined;
      try {
        const id = JSON.parse(text)?._id;
        if (id !== undefined && id !== null) taskId = String(id);
      } catch {
        // Balasan tanpa JSON tetap berhasil.
      }
      return { ok: true, status: res.status, executed: res.status === 200, taskId, skipped };
    }

    if (res.status !== 400 || creds.provider !== 'native') return fail(res.status, acsErrorMessage(res.status, text));

    let message = '';
    try {
      message = String(JSON.parse(text)?.message ?? '');
    } catch {
      // bukan JSON
    }
    // ACS memotong jalur yang panjang menjadi 120 karakter.
    const path = REJECTED_PATH.exec(message)?.[1];
    // Nilai di luar pilihan pada kelompok pilihan ("WPAEncryptionModes: pilih salah satu dari ...").
    const leaf = path ? undefined : REJECTED_VALUE.exec(message)?.[1];
    const group = active.find((g) =>
      path
        ? g.params.some(([p]) => p === path || (path.length === 120 && p.startsWith(path)))
        : !!leaf && !g.required && g.params.some(([p]) => p.endsWith(`.${leaf}`)),
    );
    if (!group) return fail(res.status, acsErrorMessage(res.status, text));

    group.params = group.params.filter(([p]) =>
      path ? !(p === path || (path.length === 120 && p.startsWith(path))) : !p.endsWith(`.${leaf}`),
    );
    if (group.params.length > 0) continue;
    if (group.fallback?.length) {
      group.params = [...group.fallback];
      group.fallback = undefined;
      continue;
    }
    if (group.required) {
      return fail(
        res.status,
        `${group.label} tidak bisa diubah pada modem ini lewat Native ACS (data belum terbaca atau dikunci modem). Muat ulang data modem lalu coba lagi.`,
      );
    }
    if (!group.silent) skipped.push(group.label);
    active = active.filter((g) => g !== group);
  }
}

/** Kelompok kata sandi WiFi TR-098 dengan semua aliasnya. */
export function wifiPasswordGroup(base: string, password: string): AcsParamGroup {
  return {
    label: 'Kata sandi WiFi',
    required: true,
    params: [
      [`${base}.KeyPassphrase`, password, 'xsd:string'],
      [`${base}.PreSharedKey.1.KeyPassphrase`, password, 'xsd:string'],
    ],
    fallback: [[`${base}.PreSharedKey.1.PreSharedKey`, password, 'xsd:string']],
  };
}

export function skippedNote(result: AcsSetResult): string {
  return result.skipped.length > 0 ? ` Tidak didukung modem ini, jadi tidak diubah: ${result.skipped.join(', ')}.` : '';
}

/**
 * Perangkat milik satu username PPPoE. Mencari langsung di ACS agar tidak mengunduh seluruh data semua
 * modem setiap kali satu pelanggan membuka aplikasinya; bila tidak ketemu, baru daftar lengkap.
 */
export async function fetchDevicesForUsername(
  creds: AcsCredentials,
  username: string,
  paths: string[],
  signal?: AbortSignal,
): Promise<Response> {
  const headers = { Authorization: basicAuth(creds), Accept: 'application/json' };
  if (creds.provider === 'native') {
    const names = [...new Set([username, username.toLowerCase()])];
    const query = JSON.stringify({ $or: paths.map((p) => ({ [`${p}._value`]: { $in: names } })) });
    const direct = await fetch(`${creds.host}/devices?query=${encodeURIComponent(query)}`, { headers, signal, cache: 'no-store' });
    if (direct.ok) {
      const found = await direct.clone().json().catch(() => null);
      if (Array.isArray(found) && found.length > 0) return direct;
    }
  }
  return fetch(devicesListUrl(creds), { headers, signal, cache: 'no-store' });
}
