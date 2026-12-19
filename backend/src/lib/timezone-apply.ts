import { existsSync } from 'fs';
import path from 'path';

/**
 * Helpers for POST /api/settings/timezone (kept out of the route file because Next route files may only export handlers).
 */

/** Message of a failed child process WITHOUT the command line. execFile's own message is "Command failed: <cmd> <args>",
 *  and the args can carry a password (mysql -p...). Prefer the first meaningful line of stderr; as a last resort strip the
 *  command line and any -p/--password argument. */
export function execErrorMessage(error: unknown): string {
  const e = error as { stderr?: unknown; message?: unknown } | null | undefined;
  const stderr = typeof e?.stderr === 'string' ? e.stderr : '';
  const line = stderr
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l && !/^(mysql:\s*)?\[?warning\]?:?/i.test(l));
  if (line) return redact(line);
  const msg = typeof e?.message === 'string' ? e.message : String(error);
  const firstLine = msg.split(/\r?\n/).find((l) => l.trim() && !/^command failed:/i.test(l.trim()));
  return redact(firstLine ?? 'command failed');
}

function redact(s: string): string {
  return s
    .replace(/(\s)-p\S+/g, '$1-p***')
    .replace(/(--password=)\S+/gi, '$1***')
    .replace(/(MYSQL_PWD=)\S+/g, '$1***');
}

/** MySQL refuses SET GLOBAL when the DATABASE_URL user lacks SUPER / SYSTEM_VARIABLES_ADMIN. */
export function isMysqlPrivilegeError(message: string): boolean {
  return /ERROR 1227|SYSTEM_VARIABLES_ADMIN|SUPER privilege|Access denied; you need/i.test(message);
}

/** The installed ecosystem.config.js. A production (standalone) install does not have a `production/` folder under the
 *  server's cwd, so look where the installed app really keeps it: APP_DIR, PM2's cwd, /var/www/salfanet-radius, then up
 *  from cwd; `production/ecosystem.config.js` stays as the last candidate for older layouts. */
export function findEcosystemPath(
  env: NodeJS.ProcessEnv = process.env,
  cwd: string = process.cwd(),
  exists: (p: string) => boolean = existsSync,
): string | null {
  const dirs: Array<string | undefined> = [env.APP_DIR, env.pm_cwd, '/var/www/salfanet-radius'];
  let dir = cwd;
  for (let i = 0; i < 6; i++) {
    dirs.push(dir);
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  for (const d of dirs) {
    if (!d) continue;
    const p = path.join(d, 'ecosystem.config.js');
    if (exists(p)) return p;
  }
  const legacy = path.join(cwd, 'production', 'ecosystem.config.js');
  return exists(legacy) ? legacy : null;
}

export function isFileMissing(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'ENOENT';
}
