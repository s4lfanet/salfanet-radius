/**
 * Pembantu rollback updater (deploy/update-lib.sh): cadangan, pemulihan, dan cek kesehatan.
 * Run with: npx tsx tests/update-lib.test.ts
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';

const run = promisify(execFile);
const lib = path.resolve(__dirname, '../../deploy/update-lib.sh');
const app = fs.mkdtempSync(path.join(os.tmpdir(), 'update-lib-'));

async function sh(script: string, env: Record<string, string> = {}): Promise<string> {
  const { stdout } = await run('bash', ['-c', `APP_DIR="${app}"; source "${lib}"; ${script}`], { env: { ...process.env, ...env } });
  return stdout.trim();
}
const write = (rel: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(app, rel)), { recursive: true });
  fs.writeFileSync(path.join(app, rel), text);
};
const read = (rel: string) => fs.readFileSync(path.join(app, rel), 'utf8');

async function main() {
  // Build lama dicadangkan (tanpa cache), build baru menimpa, pemulihan mengembalikan yang lama.
  write('backend/.next/standalone/server.js', 'backend-lama');
  write('backend/.next/cache/besar.bin', 'cache');
  write('frontend/.next/standalone/server.js', 'frontend-lama');
  await sh('backup_builds');
  assert.ok(!fs.existsSync(path.join(app, 'backend/.next.prev/cache')), 'cache tidak ikut dicadangkan');
  assert.equal(read('backend/.next.prev/standalone/server.js'), 'backend-lama');

  fs.rmSync(path.join(app, 'backend/.next'), { recursive: true });
  write('backend/.next/standalone/server.js', 'backend-baru-rusak');
  write('frontend/.next/standalone/server.js', 'frontend-baru');
  await sh('restore_builds');
  assert.equal(read('backend/.next/standalone/server.js'), 'backend-lama');
  assert.equal(read('frontend/.next/standalone/server.js'), 'frontend-lama');
  assert.ok(!fs.existsSync(path.join(app, 'backend/.next.prev')), 'cadangan dipakai habis');

  // Tanpa cadangan, restore gagal (kode keluar bukan 0) dan tidak menghapus build yang ada.
  let failed = false;
  try { await sh('restore_builds'); } catch { failed = true; }
  assert.ok(failed, 'restore tanpa cadangan harus gagal');
  assert.equal(read('backend/.next/standalone/server.js'), 'backend-lama');

  // discard_backups membersihkan.
  await sh('backup_builds');
  await sh('discard_backups');
  assert.ok(!fs.existsSync(path.join(app, 'frontend/.next.prev')));

  // wait_healthy: server sehat lolos, port mati gagal sesuai batas waktu.
  const server = http.createServer((req, res) => { res.statusCode = req.url === '/sakit' ? 500 : 200; res.end('ok'); });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  try {
    await sh(`wait_healthy http://127.0.0.1:${port}/`, { WAIT_HEALTHY_TIMEOUT: '3' });
    let unhealthy = false;
    try { await sh(`wait_healthy http://127.0.0.1:${port}/sakit`, { WAIT_HEALTHY_TIMEOUT: '3' }); } catch { unhealthy = true; }
    assert.ok(unhealthy, 'status 500 dianggap tidak sehat');
    unhealthy = false;
    try { await sh('wait_healthy http://127.0.0.1:1/', { WAIT_HEALTHY_TIMEOUT: '3' }); } catch { unhealthy = true; }
    assert.ok(unhealthy, 'port mati dianggap tidak sehat');
  } finally {
    server.close();
    fs.rmSync(app, { recursive: true, force: true });
  }
  console.log('update-lib.test.ts: semua lolos');
}
main().catch((e) => { console.error(e); process.exit(1); });
