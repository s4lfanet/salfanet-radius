import 'server-only'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { JWT_SECRET_VALUE } from '@/server/auth/technician-secret'

// Key is derived from the server secret, so a database dump alone does not
// expose provider API keys.
const KEY = createHash('sha256').update(`ai-settings:${JWT_SECRET_VALUE}`).digest()

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', KEY, iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  return [iv, cipher.getAuthTag(), enc].map((b) => b.toString('base64')).join('.')
}

export function decryptSecret(blob: string | null | undefined): string {
  if (!blob) return ''
  try {
    const [iv, tag, enc] = blob.split('.').map((p) => Buffer.from(p, 'base64'))
    const d = createDecipheriv('aes-256-gcm', KEY, iv)
    d.setAuthTag(tag)
    return Buffer.concat([d.update(enc), d.final()]).toString('utf8')
  } catch {
    return ''
  }
}
