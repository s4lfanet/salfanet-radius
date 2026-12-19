/**
 * Langkah Rust di deploy/update-lib.sh (opt-in, mati secara bawaan): bendera mati tidak melakukan apa pun, bendera
 * hidup memasang biner dengan aman dan tidak pernah membuat update gagal.
 * Butuh Linux (atau bash dengan curl, sha256sum, node): `uname` dan `pm2` diganti rintisan di PATH, biner "Rust" adalah
 * skrip Node kecil. Run with: npx tsx tests/update-lib-rust.test.ts
 */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import crypto from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';

const run = promisify(execFile);
const repo = path.resolve(__dirname, '../..');
const lib = path.join(repo, 'deploy/update-lib.sh');
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'update-lib-rust-'));
const app = path.join(root, 'app');
const stubs = path.join(root, 'stubs');
const releases = path.join(root, 'releases');
const calls = path.join(root, 'calls.log');
const state = path.join(root, 'pm2.pid');
const posix = (p: string) => p.replace(/\\/g, '/');

const freePort = () => new Promise<number>((resolve) => {
  const s = net.createServer().listen(0, '127.0.0.1', () => { const p = (s.address() as net.AddressInfo).port; s.close(() => resolve(p)); });
});
const write = (file: string, text: string, mode?: number) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, { mode });
};
const log = () => (fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8') : '');
const sha = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// Biner palsu. MODE: ok | noversion | crash | badservice (sehat di port uji, sakit di port layanan).
const fakeBinary = (mode: string, tag: string) => `#!/usr/bin/env node
// MODE=${mode} TAG=${tag}
if (process.argv[2] === '--version') { if ('${mode}' === 'noversion') process.exit(1); console.log('salfanet-api 0.0.1 (${tag})'); process.exit(0); }
if ('${mode}' === 'crash') process.exit(1);
const [host, port] = (process.env.RUST_API_BIND || '').split(':');
const sick = '${mode}' === 'badservice' && port === process.env.FAKE_SERVICE_PORT;
require('http').createServer((q, r) => { r.statusCode = q.url === '/health' && !sick ? 200 : 500; r.end('x'); }).listen(Number(port), host);
`;

async function main() {
  const servicePort = await freePort();
  const testPort = await freePort();

  // Rintisan. Semua panggilan dicatat; curl sungguhan tetap dipakai untuk mengambil file:// dan /health.
  const realCurl = (await run('bash', ['-c', 'command -v curl'])).stdout.trim();
  write(path.join(stubs, 'uname'), `#!/bin/bash\ncase "$1" in -s) echo Linux;; -m) echo "\${FAKE_ARCH:-x86_64}";; *) echo Linux;; esac\n`, 0o755);
  write(path.join(stubs, 'curl'), `#!/bin/bash\necho "curl $*" >> "${posix(calls)}"\nexec "${posix(realCurl)}" "$@"\n`, 0o755);
  write(path.join(stubs, 'pm2'), `#!/bin/bash
echo "pm2 $*" >> "${posix(calls)}"
alive() { [ -f "${posix(state)}" ] && kill -0 "$(cat "${posix(state)}")" 2>/dev/null; }
stop() { alive && { kill "$(cat "${posix(state)}")" 2>/dev/null; sleep 0.3; }; rm -f "${posix(state)}"; }
start() { APP_DIR="$APP_DIR" nohup bash "$APP_DIR/deploy/rust-run.sh" >/dev/null 2>&1 & echo $! > "${posix(state)}"; }
case "$1" in
  describe) alive ;;
  start) stop; start ;;
  reload|restart) stop; start ;;
  save) : ;;
  *) : ;;
esac
`, 0o755);

  // A fresh app tree with only what the step reads.
  const prepare = (env: string) => {
    fs.rmSync(app, { recursive: true, force: true });
    for (const f of ['rust-run.sh', 'ecosystem.rust.config.js', 'update-lib.sh', 'rust-backend.sh']) write(path.join(app, 'deploy', f), fs.readFileSync(path.join(repo, 'deploy', f), 'utf8'), 0o755);
    write(path.join(app, 'backend/.env'), env);
  };
  const release = (tag: string, mode: string) => {
    const file = path.join(releases, tag, 'salfanet-api-x86_64-linux-musl');
    write(file, fakeBinary(mode, tag), 0o755);
    return sha(file);
  };
  const pin = (tag: string, digest: string) => write(path.join(app, 'deploy/rust-backend.version'), `tag=${tag}\nsha256=${digest}\n`);
  const baseEnv = (extra = '') => `DATABASE_URL="mysql://x:y@127.0.0.1:3306/z"\nNEXTAUTH_SECRET="s"\nNEXTAUTH_URL="http://localhost"\nRUST_BACKEND_PORT=${servicePort}\nRUST_BACKEND_TEST_PORT=${testPort}\nRUST_BACKEND_RELEASES_URL="file://${posix(releases)}"\n${extra}`;
  const sh = async (script: string, env: Record<string, string> = {}) => {
    const { stdout } = await run('bash', ['-c', `APP_DIR="${posix(app)}"; source "${posix(lib)}"; ${script}`], {
      env: { ...process.env, PATH: `${posix(stubs)}:${process.env.PATH}`, RUST_BACKEND_ALLOW_INSECURE: '1', FAKE_SERVICE_PORT: String(servicePort), ...env },
    });
    return stdout;
  };
  const binDir = () => path.join(app, 'backend-rust/bin');
  const stopService = () => { try { process.kill(Number(fs.readFileSync(state, 'utf8'))); } catch { /* not running */ } };
  const reset = () => { stopService(); fs.rmSync(calls, { force: true }); fs.rmSync(state, { force: true }); };

  const v1 = release('rust-v1', 'ok');

  // ── a. Bendera mati: tidak ada apa pun selain membaca bendera ───────────────
  for (const flag of ['', 'RUST_BACKEND_ENABLED="false"\n', 'RUST_BACKEND_ENABLED="0"\n', 'RUST_BACKEND_ENABLED="tidak"\n']) {
    reset();
    prepare(baseEnv(flag));
    pin('rust-v1', v1);
    const out = await sh('rust_update_step; echo "rc=$?"');
    assert.equal(out.trim(), 'rc=0', `bendera mati menghasilkan keluaran: ${out}`);
    assert.equal(log(), '', 'bendera mati tidak boleh memanggil curl atau pm2');
    assert.ok(!fs.existsSync(path.join(app, 'backend-rust')), 'bendera mati tidak boleh membuat berkas');
  }
  // Fungsi lain tetap ada dan perilaku lama tidak berubah: rust_update_step tidak mengubah kode keluar update.
  console.log('a. bendera mati: tidak ada curl, pm2, atau berkas');

  // ── platform tidak didukung ─────────────────────────────────────────────────
  reset(); prepare(baseEnv('RUST_BACKEND_ENABLED=true\n')); pin('rust-v1', v1);
  const arch = await sh('rust_update_step; echo "rc=$?"', { FAKE_ARCH: 'aarch64' });
  assert.match(arch, /tidak didukung: hanya Linux x86_64/);
  assert.match(arch, /rc=0/);
  assert.equal(log(), '', 'platform tidak didukung: tidak ada jaringan atau pm2');
  console.log('   aarch64: ditolak dengan pesan jelas, update tetap rc=0');

  // ── b. Bendera hidup, biner valid ───────────────────────────────────────────
  reset(); prepare(baseEnv('RUST_BACKEND_ENABLED=true\n')); pin('rust-v1', v1);
  const b = await sh('rust_update_step; echo "rc=$?"');
  assert.match(b, /biner rust-v1 terpasang/);
  assert.match(b, /sehat di 127.0.0.1:/);
  assert.match(b, /rc=0/);
  assert.equal(sha(path.join(binDir(), 'salfanet-api')), v1);
  assert.match(fs.readFileSync(path.join(binDir(), 'VERSION'), 'utf8'), /tag=rust-v1/);
  const pm2Calls = log().split('\n').filter((l) => l.startsWith('pm2 ')).join('\n');
  assert.match(pm2Calls, /pm2 describe salfanet-rust/);
  assert.match(pm2Calls, /pm2 start .*ecosystem\.rust\.config\.js --only salfanet-rust/);
  assert.ok(!/salfanet-(frontend|backend|cron|wa)/.test(log()), 'tidak ada proses PM2 lain yang disentuh');
  assert.ok(!/nginx/i.test(log()), 'Nginx tidak disentuh');
  assert.ok(fs.existsSync(state), 'layanan berjalan');
  assert.ok((await sh(`curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:${servicePort}/health`)).trim() === '200', 'layanan menjawab /health di loopback');
  assert.ok(!fs.existsSync(path.join(binDir(), '.salfanet-api.new.1')), 'tidak ada berkas sementara tersisa');
  console.log('b. bendera hidup, biner valid: terpasang, sehat, PM2 hanya salfanet-rust');

  // ── f. Update kedua berturut-turut: tanpa jaringan, tanpa restart ──────────
  fs.rmSync(calls, { force: true });
  const again = await sh('rust_update_step; echo "rc=$?"');
  assert.match(again, /sudah terpasang/);
  assert.ok(!/^curl /m.test(log()), 'sudah mutakhir: tidak ada unduhan');
  assert.ok(!/pm2 (start|reload|restart)/.test(log()), 'sudah mutakhir: layanan tidak dimulai ulang');
  console.log('f1. update kedua: sudah mutakhir, tanpa unduhan dan tanpa restart');

  // ── c. sha256 salah: dibatalkan, biner lama utuh ────────────────────────────
  const v2 = release('rust-v2', 'ok');
  pin('rust-v2', 'a'.repeat(64)); // sha yang dipin berbeda dari berkas rilis v2 dan dari biner terpasang
  fs.rmSync(calls, { force: true });
  const c = await sh('rust_update_step; echo "rc=$?"');
  assert.match(c, /sha256 tidak cocok/);
  assert.match(c, /rc=0/);
  assert.equal(sha(path.join(binDir(), 'salfanet-api')), v1, 'biner lama utuh');
  assert.ok(!/pm2 (start|reload|restart)/.test(log()), 'sha salah: layanan tidak disentuh');
  assert.deepEqual(fs.readdirSync(binDir()).filter((n) => n.startsWith('.')), [], 'tidak ada berkas sementara');
  console.log('c. sha256 salah: dibatalkan, biner lama utuh, rc=0');

  // ── d. biner rusak: --version gagal, crash, dan sakit di layanan ───────────
  for (const [mode, expect] of [['noversion', /tidak menjawab --version/], ['crash', /tidak sehat di port sementara/]] as const) {
    const bad = release(`rust-bad-${mode}`, mode);
    pin(`rust-bad-${mode}`, bad);
    const out = await sh('rust_update_step; echo "rc=$?"');
    assert.match(out, expect, mode);
    assert.match(out, /rc=0/);
    assert.equal(sha(path.join(binDir(), 'salfanet-api')), v1, `${mode}: biner lama utuh`);
  }
  // Lolos uji port sementara tetapi sakit di port layanan: dipasang, lalu dipulihkan otomatis.
  const sick = release('rust-bad-service', 'badservice');
  pin('rust-bad-service', sick);
  const d = await sh('rust_update_step; echo "rc=$?"', { RUST_BACKEND_HEALTH_TIMEOUT: '6' });
  assert.match(d, /biner baru tidak sehat setelah dimuat/);
  assert.match(d, /biner sebelumnya dipulihkan/);
  assert.match(d, /rc=0/);
  assert.equal(sha(path.join(binDir(), 'salfanet-api')), v1, 'pemulihan otomatis ke biner lama');
  assert.ok((await sh(`curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:${servicePort}/health`)).trim() === '200', 'layanan lama berjalan lagi');
  console.log('d. biner rusak: dibatalkan atau dipulihkan otomatis, update rc=0');

  // ── e. tanpa jaringan ───────────────────────────────────────────────────────
  pin('rust-v9', v2); // tag yang tidak ada di sumber
  fs.rmSync(calls, { force: true });
  const e = await sh('rust_update_step; echo "rc=$?"');
  assert.match(e, /unduhan gagal/);
  assert.match(e, /rc=0/);
  assert.equal(sha(path.join(binDir(), 'salfanet-api')), v1);
  const e2 = await sh('rust_update_step; echo "rc=$?"', { RUST_BACKEND_RELEASES_URL: 'file:///tidak/ada' });
  assert.match(e2, /unduhan gagal/);
  console.log('e. tanpa sumber: dilewati dengan peringatan, rc=0');

  // ── f. versi baru lalu rollback satu perintah ───────────────────────────────
  pin('rust-v2', v2);
  const up = await sh('rust_update_step; echo "rc=$?"');
  assert.match(up, /biner rust-v2 terpasang/);
  assert.equal(sha(path.join(binDir(), 'salfanet-api')), v2);
  assert.equal(sha(path.join(binDir(), 'salfanet-api.prev')), v1, 'versi sebelumnya disimpan');
  fs.rmSync(calls, { force: true });
  const rb = await run('bash', [path.join(app, 'deploy/rust-backend.sh'), 'rollback'], { env: { ...process.env, APP_DIR: posix(app), PATH: `${posix(stubs)}:${process.env.PATH}`, FAKE_SERVICE_PORT: String(servicePort) } });
  assert.match(rb.stdout, /biner sebelumnya dipulihkan/);
  assert.equal(sha(path.join(binDir(), 'salfanet-api')), v1);
  assert.match(log(), /pm2 (reload|restart) .*--only salfanet-rust/);
  const status = await run('bash', [path.join(app, 'deploy/rust-backend.sh'), 'status'], { env: { ...process.env, APP_DIR: posix(app), PATH: `${posix(stubs)}:${process.env.PATH}` } });
  assert.match(status.stdout, /health:\s+ok/);
  console.log('f2. versi baru dipasang, rollback satu perintah memulihkan versi sebelumnya');

  // Tanpa biner sebelumnya, rollback gagal tanpa merusak apa pun.
  fs.rmSync(path.join(binDir(), 'salfanet-api.prev'));
  const none = await sh('rollback_rust_binary; echo "rc=$?"');
  assert.match(none, /tidak ada biner sebelumnya/);
  assert.match(none, /rc=20/);

  reset();
  fs.rmSync(root, { recursive: true, force: true });
  console.log('semua skenario lulus');
}

main().catch((error) => {
  try { process.kill(Number(fs.readFileSync(state, 'utf8'))); } catch { /* ignore */ }
  console.error(error);
  process.exit(1);
});
