/**
 * Enkripsi kata sandi/token yang disimpan di database (pengaturan GenieACS, VPN).
 * Format tersimpan tetap `iv:ciphertext` (AES-256-CBC, hex) agar baris lama tetap terbaca.
 * Kolomnya VARCHAR(191), dan hex menggandakan panjang: kata sandi 64 karakter (kata sandi NBI
 * Native ACS) menjadi 193 dan ditolak MySQL. Bila hex tidak muat, dipakai `v2:` + base64(iv+ciphertext).
 *
 * Kunci untuk menulis: ENCRYPTION_KEY bila ada; bila tidak, diturunkan dari JWT_SECRET/NEXTAUTH_SECRET
 * (selalu ada di instalasi produksi). Dulu produksi tanpa ENCRYPTION_KEY menolak menyimpan sama sekali
 * ("Failed to save settings") dan kunci pendek membuat createCipheriv gagal.
 * Kunci untuk membaca: semua kandidat di atas ditambah kunci bawaan lama, jadi data lama tidak hilang.
 */
import crypto from 'crypto';

const ALGORITHM = 'aes-256-cbc';
const LEGACY_DEFAULT_KEY = 'default-encryption-key-change-this-32';

const MAX_COLUMN = 191;
const COMPACT_PREFIX = 'v2:';

type Env = Record<string, string | undefined>;

/** Kunci 32 byte: teks >= 32 byte dipotong seperti dulu (agar data lama cocok), yang lebih pendek di-hash. */
function keyFrom(text: string): Buffer {
  const bytes = Buffer.from(text);
  return bytes.length >= 32 ? bytes.subarray(0, 32) : crypto.createHash('sha256').update(text).digest();
}

function writeKey(env: Env): Buffer | null {
  const explicit = (env.ENCRYPTION_KEY || '').trim();
  if (explicit) return keyFrom(explicit);
  const secret = env.JWT_SECRET || env.NEXTAUTH_SECRET;
  if (secret) return crypto.createHash('sha256').update(`stored-secret:${secret}`).digest();
  return env.NODE_ENV === 'production' ? null : keyFrom(LEGACY_DEFAULT_KEY);
}

function readKeys(env: Env): Buffer[] {
  const keys: Buffer[] = [];
  const explicit = (env.ENCRYPTION_KEY || '').trim();
  if (explicit) keys.push(keyFrom(explicit));
  const secret = env.JWT_SECRET || env.NEXTAUTH_SECRET;
  if (secret) keys.push(crypto.createHash('sha256').update(`stored-secret:${secret}`).digest());
  keys.push(keyFrom(LEGACY_DEFAULT_KEY));
  return keys;
}

export function encryptStoredSecret(text: string, env: Env = process.env): string {
  const key = writeKey(env);
  if (!key) throw new Error('ENCRYPTION_KEY atau NEXTAUTH_SECRET harus diisi di .env server');
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const hex = `${iv.toString('hex')}:${data.toString('hex')}`;
  if (hex.length <= MAX_COLUMN) return hex;
  const compact = COMPACT_PREFIX + Buffer.concat([iv, data]).toString('base64');
  if (compact.length <= MAX_COLUMN) return compact;
  throw new Error('Kata sandi/token terlalu panjang (maksimal 111 karakter)');
}

function split(stored: string): { iv: Buffer; data: Buffer } | null {
  if (stored.startsWith(COMPACT_PREFIX)) {
    const raw = Buffer.from(stored.slice(COMPACT_PREFIX.length), 'base64');
    return raw.length >= 32 && raw.length % 16 === 0 ? { iv: raw.subarray(0, 16), data: raw.subarray(16) } : null;
  }
  const [ivHex, data] = stored.split(':');
  if (!ivHex || !data || ivHex.length !== 32 || !/^[0-9a-f]+$/i.test(ivHex) || !/^[0-9a-f]+$/i.test(data)) return null;
  return { iv: Buffer.from(ivHex, 'hex'), data: Buffer.from(data, 'hex') };
}

/** Hasil null bila bukan format terenkripsi atau tidak ada kunci yang cocok (mis. data lama berupa teks biasa). */
export function decryptStoredSecret(stored: string, env: Env = process.env): string | null {
  const parts = split(stored);
  if (!parts) return null;
  for (const key of readKeys(env)) {
    try {
      const decipher = crypto.createDecipheriv(ALGORITHM, key, parts.iv);
      const plain = Buffer.concat([decipher.update(parts.data), decipher.final()]).toString('utf8');
      if (!plain.includes('\uFFFD')) return plain;
    } catch {
      // kunci salah: coba kandidat berikutnya
    }
  }
  return null;
}
