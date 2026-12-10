import 'server-only';
import { randomBytes } from 'crypto';
import { existsSync, readdirSync, statSync } from 'fs';
import { readFile, unlink, writeFile } from 'fs/promises';
import { join } from 'path';
import { getUploadDir, getUploadPath } from '@/lib/upload-dir';

export const PHOTO_KINDS = ['otb', 'odc', 'odp', 'jc'] as const;
export type PhotoKind = (typeof PHOTO_KINDS)[number];

export const MAX_PHOTOS = 12;
export const MAX_BYTES = 6_000_000;
const NAME_RE = /^[a-f0-9]{16}\.(jpg|png|webp)$/;
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };

export const isKind = (k: string): k is PhotoKind => (PHOTO_KINDS as readonly string[]).includes(k);
export const isNodeId = (id: string) => ID_RE.test(id);
export const mimeOf = (name: string) => MIME[name.split('.').pop() ?? ''] ?? 'application/octet-stream';

/** Format from magic bytes, not from the file name the client sent. */
function detectExt(b: Buffer): 'jpg' | 'png' | 'webp' | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.length >= 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

const dirOf = (kind: PhotoKind, id: string) => getUploadPath('node-photos', kind, id);

export function listPhotos(kind: PhotoKind, id: string) {
  const dir = dirOf(kind, id);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => NAME_RE.test(n))
    .map((name) => {
      const st = statSync(join(dir, name));
      return { name, size: st.size, uploadedAt: st.mtime.toISOString(), url: `/api/network/photos/${kind}/${id}/${name}` };
    })
    .sort((a, b) => a.uploadedAt.localeCompare(b.uploadedAt));
}

export async function savePhoto(kind: PhotoKind, id: string, data: Buffer): Promise<{ name?: string; error?: string }> {
  if (data.length === 0) return { error: 'File kosong' };
  if (data.length > MAX_BYTES) return { error: `Foto terlalu besar (maks ${MAX_BYTES / 1_000_000} MB)` };
  const ext = detectExt(data);
  if (!ext) return { error: 'Format harus JPG, PNG, atau WEBP' };
  if (listPhotos(kind, id).length >= MAX_PHOTOS) return { error: `Maksimal ${MAX_PHOTOS} foto per node, hapus yang lama dulu` };
  const name = `${randomBytes(8).toString('hex')}.${ext}`;
  await writeFile(join(getUploadDir('node-photos', kind, id), name), data);
  return { name };
}

export async function readPhoto(kind: PhotoKind, id: string, name: string): Promise<Buffer | null> {
  if (!NAME_RE.test(name)) return null;
  const p = join(dirOf(kind, id), name);
  return existsSync(p) ? readFile(p) : null;
}

export async function deletePhoto(kind: PhotoKind, id: string, name: string): Promise<boolean> {
  if (!NAME_RE.test(name)) return false;
  const p = join(dirOf(kind, id), name);
  if (!existsSync(p)) return false;
  await unlink(p);
  return true;
}
