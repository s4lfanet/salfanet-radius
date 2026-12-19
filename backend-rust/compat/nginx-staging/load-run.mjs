// Load driver, run on the LAPTOP against the test Nginx on the dev VM (docs/rust-migration/24). It switches the test
// instance between "all on Node" and "area package on Rust", samples the VM while loading, and writes every raw run to a
// JSON-lines file. It prints no verdict: the numbers and the six validity gates (doc 21 §6) are printed side by side.
//
//   SSH_KEY=~/.ssh/id_ed25519_staging2 AUTOCANNON_DIR=<folder with autocannon installed> OUT=runs.jsonl node load-run.mjs
//
// Gates, per run: (a) loader CPU under 60% of the threads it uses, plus a static run (`/_static`, no upstream) for the
// ceiling of loader and network; (b) no errors or non-2xx; (c) container CPU under 15% in the 3 s before the run;
// (d) spread between repetitions, judged by the summary; (e) identical data on both sides (checked once, below);
// (f) database connection pool sizes (Rust configured, Node default) and the most connections each side opened.
//
// Not coordinated-omission safe: autocannon's fixed rate (overallRate) times a request from when it is sent.

import { createRequire } from 'node:module';
import { spawn, execFileSync } from 'node:child_process';
import { appendFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';

const require = createRequire(`${process.env.AUTOCANNON_DIR}/`);
const autocannon = require('autocannon');
const KEY = (process.env.SSH_KEY || '').replace(/^~/, os.homedir());
const VM = process.env.VM || 'root@192.168.54.132';
const BASE = process.env.BASE || 'http://192.168.54.132:8088';
const OUT = process.env.OUT || 'runs.jsonl';
const DURATION = Number(process.env.DURATION || 15);
const WORKERS = Number(process.env.WORKERS || 4);
const REPS = Number(process.env.REPS || 5);
const RATE = Number(process.env.RATE || 100);
const PATHNAME = '/api/pppoe/areas';
const ENV = 'cd /opt/rust-staging; set -a; . ./.env.k; set +a;';

const ssh = (command, input) => execFileSync('ssh', ['-i', KEY, '-o', 'BatchMode=yes', VM, command], { input: input ?? '', stdio: ['pipe', 'pipe', 'pipe'] }).toString();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mode = (name) => {
  ssh(`cp /opt/rust-staging/nginx/conf/rust-paths.${name}.conf /opt/rust-staging/nginx/conf/rust-paths.conf && nginx -p /opt/rust-staging/nginx -c conf/nginx.conf -s reload 2>&1`);
};
// The token lives in memory only: fetched from the VM, never written or printed.
// (a token that lasts 6 h; the fixtures' own token expires after one hour)
const token = ssh(`${ENV} cd src/backend-rust/compat/nginx-staging && COMPAT_FIXTURES=/opt/rust-staging/fixtures_k.json node mint-token.mjs 6 2>/dev/null | tail -1`).trim();
const headers = { cookie: `next-auth.session-token=${token}` };
const pids = ssh('cat /opt/rust-staging/logs/node-k.pid /opt/rust-staging/logs/rust-k.pid').trim().split(/\s+/);

const sample = (seconds) => new Promise((resolve, reject) => {
  const child = spawn('ssh', ['-i', KEY, '-o', 'BatchMode=yes', VM, `${ENV} export MYSQL_PWD="$RS_DB_PASSWORD"; node src/backend-rust/compat/nginx-staging/sampler.mjs ${seconds} ${pids.join(' ')}`], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (c) => { out += c; });
  child.on('close', () => { try { resolve(JSON.parse(out.trim().split('\n').pop())); } catch { reject(new Error(`sampler said: ${out}`)); } });
});

// GET only, so a retry is safe: right after a reload Nginx may close a connection before it answers.
const get = async (path) => {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(BASE + path, { headers: { ...headers, connection: 'close' } });
      return { status: response.status, upstream: response.headers.get('x-upstream'), text: await response.text() };
    } catch (error) {
      if (attempt >= 4) throw error;
      await sleep(1000);
    }
  }
};

const load = (path, connections, rate) => new Promise((resolve, reject) => {
  // A fixed rate is only honoured with one worker: with several, each worker applies the rate (seen in the first series).
  const workers = rate ? 1 : WORKERS;
  const cpu0 = process.cpuUsage();
  const t0 = Date.now();
  autocannon({ url: BASE + path, connections, duration: DURATION, headers: path === '/_static_body' ? {} : headers, workers, ...(rate ? { overallRate: rate } : {}) }, (error, result) => {
    if (error) return reject(error);
    const cpu = process.cpuUsage(cpu0);
    const wall = (Date.now() - t0) / 1000;
    resolve({ result, loaderCpuPercentOfThreads: Number((((cpu.user + cpu.system) / 1e6) / wall / workers * 100).toFixed(1)) });
  });
});

const run = async (scenario, conn, rate, rep) => {
  const modeName = scenario === 'rust' ? 'area' : 'off';
  mode(modeName);
  await sleep(1500);
  const path = scenario === 'static' ? '/_static_body' : PATHNAME;
  const idle = await sample(3); // gate (c)
  for (let i = 0; i < 2; i++) await get(path); // the first request after a switch is not measured
  const sampling = sample(DURATION + 2);
  await sleep(500);
  const { result, loaderCpuPercentOfThreads } = await load(path, conn, rate);
  const server = await sampling;
  const row = {
    when: new Date().toISOString(), scenario, connections: conn, fixedRate: rate || null, rep, durationS: DURATION, workers: rate ? 1 : WORKERS,
    rps: result.requests.average, requests: result.requests.total, bytesPerSec: result.throughput.average,
    latencyMs: { p50: result.latency.p50, p90: result.latency.p90, p97_5: result.latency.p97_5, p99: result.latency.p99, max: result.latency.max },
    errors: result.errors, timeouts: result.timeouts, non2xx: result.non2xx, status2xx: result['2xx'],
    gates: { loaderCpuPercentOfThreads, idleContainerCpuPercentOfAllCores: idle.containerCpuPercentOfAllCores },
    server,
  };
  appendFileSync(OUT, `${JSON.stringify(row)}\n`);
  const bad = row.errors + row.non2xx + row.timeouts;
  console.log(`${scenario.padEnd(6)} c=${String(conn).padStart(2)}${rate ? ` rate=${rate}` : ''} rep=${rep}  rps=${String(Math.round(row.rps)).padStart(5)}  p50=${row.latencyMs.p50}ms p99=${row.latencyMs.p99}ms  err=${row.errors + row.non2xx + row.timeouts}  loader=${loaderCpuPercentOfThreads}%  idleCPU=${idle.containerCpuPercentOfAllCores}%`);
  if (bad) throw new Error(`gate b failed: ${bad} errors or non-2xx answers in this run (status codes: ${JSON.stringify(result.statusCodeStats)}); stopping`);
};

try {
  // (e) the same data and the same answer on both sides, before any number counts.
  mode('off');
  await sleep(1500);
  const a = await get(PATHNAME);
  mode('area');
  await sleep(1500);
  const b = await get(PATHNAME);
  const rowsOf = (db) => Number(ssh(`${ENV} export MYSQL_PWD="$RS_DB_PASSWORD"; mysql -N -h "$RS_DB_HOST" -P "$RS_DB_PORT" -u "$RS_DB_USER" ${db} -e "select count(*) from pppoe_areas"`).trim());
  const identity = {
    gate: 'e', nodeStatus: a.status, rustStatus: b.status, nodeServedBy: a.upstream, rustServedBy: b.upstream,
    sameBody: a.text === b.text, bodyBytes: a.text.length, sha256: createHash('sha256').update(a.text).digest('hex').slice(0, 16),
    rowsNode: rowsOf('rs_node_k'), rowsRust: rowsOf('rs_rust_k'),
    poolConfigured: { rust: 'DEFAULT_CONNECTIONS = 10 (no connection_limit in the URL)', node: 'Prisma default (no connection_limit in the URL)' },
  };
  console.log(`gate e: ${JSON.stringify(identity)}`);
  writeFileSync(OUT, `${JSON.stringify({ identity })}\n`);
  if (!identity.sameBody || identity.rowsNode !== identity.rowsRust) throw new Error('the two sides do not hold the same data: stop');

  // The static run uses a file of exactly the size of the real answer (public test data, not a secret).
  // (not under /opt/rust-staging: that folder is mode 700 because it holds the env files)
  ssh('mkdir -p /var/tmp/rs-static && cat > /var/tmp/rs-static/body.json && chmod 755 /var/tmp/rs-static && chmod 644 /var/tmp/rs-static/body.json', a.text);
  for (const conn of [4, 16, 64]) for (let rep = 1; rep <= 2; rep++) await run('static', conn, null, rep);
  for (const conn of [4, 16, 64]) {
    for (let rep = 1; rep <= REPS; rep++) {
      for (const scenario of rep % 2 ? ['node', 'rust'] : ['rust', 'node']) await run(scenario, conn, null, rep);
    }
  }
  for (let rep = 1; rep <= REPS; rep++) {
    for (const scenario of rep % 2 ? ['node', 'rust'] : ['rust', 'node']) await run(scenario, 16, RATE, rep);
  }
} finally {
  mode('off'); // leave the instance on Node
}
