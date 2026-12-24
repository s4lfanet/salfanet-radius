/**
 * Merapikan alamat server ACS sebelum disimpan atau dipakai.
 * - hanya http/https, tanpa query/fragment, tanpa garis miring di akhir (`//devices` ditolak Native ACS);
 * - Native ACS mandiri melayani NBI di `/nbi`; alamat yang hanya berisi domain ditambah `/nbi`.
 *   Alamat NMS (`/api/v1/acs/nbi`) dan alamat dengan sub-path lain dibiarkan.
 */
export type AcsProvider = 'genieacs' | 'native';

export interface NormalizedHost {
  host: string;
  /** Catatan bila alamat diubah otomatis. */
  note?: string;
}

export function normalizeAcsHost(input: string, provider: AcsProvider): NormalizedHost | { error: string } {
  let url: URL;
  try {
    url = new URL(String(input).trim());
  } catch {
    return { error: 'Format alamat tidak valid. Contoh: http://192.168.1.100:7557 atau https://acs.contoh.id/nbi' };
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return { error: 'Alamat harus diawali http:// atau https://' };
  }
  let path = url.pathname.replace(/\/+$/, '');
  let note: string | undefined;
  if (provider === 'native' && path === '') {
    path = '/nbi';
    note = 'Alamat Native ACS ditambah /nbi otomatis.';
  }
  return { host: `${url.origin}${path}`, note };
}
