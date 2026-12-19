// Runs ON THE DEV VM while the laptop loads the test Nginx: samples every 500 ms for N seconds and prints one JSON line.
// CPU and memory of the process trees of the test servers (from /proc), the container's CPU (cgroup), and the most
// connections each test database had open at once (a database connection pool is the thing that limits the two sides).
//
//   MYSQL_PWD=… RS_DB_HOST=… RS_DB_PORT=… RS_DB_USER=… node sampler.mjs <seconds> <node pid> <rust pid>
//
// Run with the password in the environment only (never an argument); nothing secret is printed.

import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';

const seconds = Number(process.argv[2]);
const roots = { node: Number(process.argv[3]), rust: Number(process.argv[4]), nginx: Number(readFileSync('/opt/rust-staging/nginx/logs/nginx.pid', 'utf8')) };
const TICKS = 100; // clock ticks per second on Linux
const cgroup = () => Number(/usage_usec (\d+)/.exec(readFileSync('/sys/fs/cgroup/cpu.stat', 'utf8'))[1]);

const children = (pid) => {
  try { return readFileSync(`/proc/${pid}/task/${pid}/children`, 'utf8').trim().split(/\s+/).filter(Boolean).map(Number); } catch { return []; }
};
const tree = (pid) => [pid, ...children(pid).flatMap(tree)];
const stat = (pid) => {
  try {
    const f = readFileSync(`/proc/${pid}/stat`, 'utf8');
    const after = f.slice(f.lastIndexOf(')') + 2).split(' ');
    const status = readFileSync(`/proc/${pid}/status`, 'utf8');
    const kb = (key) => Number(new RegExp(`${key}:\\s+(\\d+)`).exec(status)?.[1] || 0);
    return { ticks: Number(after[11]) + Number(after[12]), rss: kb('VmRSS'), hwm: kb('VmHWM') };
  } catch { return null; }
};
const sum = (root) => tree(root).map(stat).filter(Boolean).reduce((a, s) => ({ ticks: a.ticks + s.ticks, rss: a.rss + s.rss, hwm: a.hwm + s.hwm }), { ticks: 0, rss: 0, hwm: 0 });

const conns = () => {
  try {
    const out = execFileSync('mysql', ['-N', '-h', process.env.RS_DB_HOST, '-P', process.env.RS_DB_PORT, '-u', process.env.RS_DB_USER, '-e',
      "SELECT db, COUNT(*) FROM information_schema.processlist WHERE db LIKE 'rs\\_%' GROUP BY db"], { stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    return Object.fromEntries(out.trim().split('\n').filter(Boolean).map((l) => l.split('\t')).map(([db, n]) => [db, Number(n)]));
  } catch { return {}; }
};

const start = { t: Date.now(), cg: cgroup(), p: Object.fromEntries(Object.entries(roots).map(([k, v]) => [k, sum(v)])) };
const peak = {};
const peakRss = Object.fromEntries(Object.keys(roots).map((k) => [k, 0]));
const until = start.t + seconds * 1000;
while (Date.now() < until) {
  for (const [db, n] of Object.entries(conns())) peak[db] = Math.max(peak[db] || 0, n);
  for (const [k, v] of Object.entries(roots)) peakRss[k] = Math.max(peakRss[k], sum(v).rss);
  await new Promise((r) => setTimeout(r, 500));
}
const end = { t: Date.now(), cg: cgroup(), p: Object.fromEntries(Object.entries(roots).map(([k, v]) => [k, sum(v)])) };
const wall = (end.t - start.t) / 1000;
const result = {
  seconds: Number(wall.toFixed(2)),
  containerCpuPercentOfOneCore: Number((((end.cg - start.cg) / 1e6) / wall * 100).toFixed(1)),
  containerCpuPercentOfAllCores: Number((((end.cg - start.cg) / 1e6) / wall / readdirSync('/sys/devices/system/cpu').filter((d) => /^cpu\d+$/.test(d)).length * 100).toFixed(1)),
  processes: Object.fromEntries(Object.keys(roots).map((k) => [k, {
    cpuPercentOfOneCore: Number((((end.p[k].ticks - start.p[k].ticks) / TICKS) / wall * 100).toFixed(1)),
    rssPeakMB: Number((peakRss[k] / 1024).toFixed(1)),
    rssEndMB: Number((end.p[k].rss / 1024).toFixed(1)),
    hwmMB: Number((end.p[k].hwm / 1024).toFixed(1)),
  }])),
  peakDbConnections: peak,
};
console.log(JSON.stringify(result));
