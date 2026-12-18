// The compatibility tools create databases, fill them and write through two
// backends. They must never be pointed at a database on another machine, so
// importing this file stops the run unless DATABASE_URL names this computer.
const LOCAL = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

const raw = process.env.DATABASE_URL;
if (!raw) throw new Error('DATABASE_URL is not set');
let host;
try { host = new URL(raw).hostname; } catch { throw new Error('DATABASE_URL is not a valid URL'); }
if (!LOCAL.has(host)) {
  throw new Error(`refusing to run: DATABASE_URL points at "${host}", not at this computer`);
}
