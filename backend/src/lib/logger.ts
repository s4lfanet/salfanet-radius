/**
 * Logger bersama backend.
 *
 * - Produksi: satu baris JSON per kejadian, mudah dicari dengan `pm2 logs`, grep, atau jq.
 * - Pengembangan: satu baris teks yang enak dibaca.
 * - Level lewat LOG_LEVEL (debug, info, warn, error); bawaan info di produksi, debug di dev.
 * - Nilai sensitif (password, token, secret, cookie, authorization) otomatis disamarkan.
 * - error dan warn ke stderr, sisanya ke stdout, sehingga PM2 memisahkannya ke berkas error dan out.
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const SENSITIVE = /pass(word)?|token|secret|authorization|cookie|api[-_]?key|pin\b|otp/i;
const MAX_DEPTH = 3;

function threshold(): number {
  const env = (process.env.LOG_LEVEL || '').toLowerCase() as LogLevel;
  if (env in ORDER) return ORDER[env];
  return process.env.NODE_ENV === 'production' ? ORDER.info : ORDER.debug;
}

/** Salin nilai untuk dicatat: samarkan kunci sensitif, batasi kedalaman dan panjang string. */
export function sanitize(value: unknown, depth = 0): unknown {
  if (value == null || typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'string') return value.length > 500 ? `${value.slice(0, 500)}…(${value.length} karakter)` : value;
  if (typeof value === 'bigint') return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) return serializeError(value);
  if (depth >= MAX_DEPTH) return '[terlalu dalam]';
  if (Array.isArray(value)) return value.slice(0, 20).map((v) => sanitize(v, depth + 1));
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE.test(k) ? '[disamarkan]' : sanitize(v, depth + 1);
    }
    return out;
  }
  return String(value);
}

export function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    const e = err as Error & { code?: unknown; cause?: unknown };
    return {
      name: e.name,
      message: e.message,
      ...(e.code !== undefined ? { code: e.code } : {}),
      stack: e.stack?.split('\n').slice(0, 8).join('\n'),
      ...(e.cause !== undefined ? { cause: e.cause instanceof Error ? e.cause.message : String(e.cause) } : {}),
    };
  }
  return { message: typeof err === 'string' ? err : JSON.stringify(sanitize(err)) };
}

type Context = Record<string, unknown>;

export interface Logger {
  debug(msg: string, ctx?: Context): void;
  info(msg: string, ctx?: Context): void;
  warn(msg: string, ctx?: Context): void;
  /** `err` boleh Error, string, atau nilai apa pun dari catch. */
  error(msg: string, err?: unknown, ctx?: Context): void;
  /** Logger turunan: scope dan konteks tetap ikut di setiap baris. */
  child(scope: string, ctx?: Context): Logger;
}

function emit(level: LogLevel, scope: string, base: Context, msg: string, err: unknown, ctx?: Context) {
  if (ORDER[level] < threshold()) return;
  const entry: Record<string, unknown> = {
    t: new Date().toISOString(),
    level,
    scope,
    msg,
    ...(sanitize({ ...base, ...ctx }) as Context),
  };
  if (err !== undefined) entry.err = serializeError(err);

  const prod = process.env.NODE_ENV === 'production';
  let line: string;
  if (prod) {
    line = JSON.stringify(entry);
  } else {
    const { t, level: l, scope: s, msg: m, err: e, ...rest } = entry;
    const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : '';
    const errText = e ? `\n${(e as { stack?: string; message?: string }).stack ?? (e as { message?: string }).message}` : '';
    line = `${String(t).slice(11, 23)} ${String(l).toUpperCase().padEnd(5)} [${s}] ${m}${extra}${errText}`;
  }
  (level === 'error' || level === 'warn' ? console.error : console.log)(line);
}

export function createLogger(scope: string, base: Context = {}): Logger {
  return {
    debug: (msg, ctx) => emit('debug', scope, base, msg, undefined, ctx),
    info: (msg, ctx) => emit('info', scope, base, msg, undefined, ctx),
    warn: (msg, ctx) => emit('warn', scope, base, msg, undefined, ctx),
    error: (msg, err, ctx) => emit('error', scope, base, msg, err, ctx),
    child: (childScope, ctx) => createLogger(`${scope}.${childScope}`, { ...base, ...ctx }),
  };
}

export const logger = createLogger('app');
