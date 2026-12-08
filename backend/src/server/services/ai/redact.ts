import 'server-only'

// Fields that must never reach the AI provider.
const SENSITIVE_FIELD = /pass|secret|token|api_?key|private|hash|otp|credential|webhook|authkey|community|^pin$|signature/i

// Tables holding credentials, sessions or one-time codes.
const BLOCKED_MODELS = new Set([
  'aiSettings',
  'radcheck',
  'session',
  'account',
  'verificationToken',
  'passwordReset',
  'customerSession',
  'technicianSession',
  'otpCode',
  'pushToken',
  'deviceToken',
])

export function isBlockedModel(name: string): boolean {
  if (BLOCKED_MODELS.has(name)) return true
  return /token|otp|session$/i.test(name)
}

export function isSensitiveField(name: string): boolean {
  return SENSITIVE_FIELD.test(name)
}

export function safeJson(value: unknown): string {
  return JSON.stringify(value, (_k, v) => (typeof v === 'bigint' ? v.toString() : v))
}
