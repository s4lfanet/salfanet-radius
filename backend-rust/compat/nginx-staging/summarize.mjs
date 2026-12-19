// Turns the raw runs of load-run.mjs into tables: median and range per scenario, and the six gates, without a verdict.
//   node summarize.mjs runs.jsonl
import { readFileSync } from 'node:fs';

const lines = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const identity = lines.find((l) => l.identity)?.identity;
const runs = lines.filter((l) => !l.identity);
const median = (v) => { const s = [...v].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const spread = (v) => ((Math.max(...v) - Math.min(...v)) / median(v)) * 100;
const f = (n, d = 1) => Number(n).toFixed(d);

console.log('Gate (e):', JSON.stringify(identity));
const groups = new Map();
for (const r of runs) {
  const key = `${r.scenario}|${r.connections}|${r.fixedRate || 'closed'}`;
  (groups.get(key) || groups.set(key, []).get(key)).push(r);
}
const order = ['static', 'node', 'rust'];
const keys = [...groups.keys()].sort((a, b) => {
  const [sa, ca, ra] = a.split('|'), [sb, cb, rb] = b.split('|');
  return (ra === 'closed' ? 0 : 1) - (rb === 'closed' ? 0 : 1) || Number(ca) - Number(cb) || order.indexOf(sa) - order.indexOf(sb);
});
console.log('\n| scenario | conn | mode | runs | rps median (min-max, spread %) | p50 ms median (min-max) | p99 ms median (min-max) | errors | loader CPU max % | idle container CPU max % | server CPU % of 1 core median (nginx / node / rust) | RSS peak MB (nginx / node / rust) | DB conns peak (node db / rust db) |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const key of keys) {
  const g = groups.get(key);
  const [scenario, conn, mode] = key.split('|');
  const rps = g.map((r) => r.rps), p50 = g.map((r) => r.latencyMs.p50), p99 = g.map((r) => r.latencyMs.p99);
  const cpu = (name) => f(median(g.map((r) => r.server.processes[name].cpuPercentOfOneCore)), 0);
  const rss = (name) => f(Math.max(...g.map((r) => r.server.processes[name].rssPeakMB)), 0);
  const db = (name) => Math.max(...g.map((r) => r.server.peakDbConnections[name] || 0));
  console.log(`| ${scenario} | ${conn} | ${mode === 'closed' ? 'closed loop' : `fixed ${mode} rps`} | ${g.length} | ${f(median(rps), 0)} (${f(Math.min(...rps), 0)}-${f(Math.max(...rps), 0)}, ${f(spread(rps))}%) | ${f(median(p50), 0)} (${f(Math.min(...p50), 0)}-${f(Math.max(...p50), 0)}) | ${f(median(p99), 0)} (${f(Math.min(...p99), 0)}-${f(Math.max(...p99), 0)}) | ${g.reduce((a, r) => a + r.errors + r.non2xx + r.timeouts, 0)} | ${f(Math.max(...g.map((r) => r.gates.loaderCpuPercentOfThreads)))} | ${f(Math.max(...g.map((r) => r.gates.idleContainerCpuPercentOfAllCores)))} | ${cpu('nginx')} / ${cpu('node')} / ${cpu('rust')} | ${rss('nginx')} / ${rss('node')} / ${rss('rust')} | ${db('rs_node_k')} / ${db('rs_rust_k')} |`);
}
console.log('\nGates over all runs:');
console.log(`(a) loader CPU max ${f(Math.max(...runs.map((r) => r.gates.loaderCpuPercentOfThreads)))}% of its threads (limit 60)`);
console.log(`(b) errors+non-2xx+timeouts: ${runs.reduce((a, r) => a + r.errors + r.non2xx + r.timeouts, 0)} (limit 0)`);
console.log(`(c) idle container CPU before a run, max ${f(Math.max(...runs.map((r) => r.gates.idleContainerCpuPercentOfAllCores)))}% of all cores (limit 15)`);
const bad = keys.filter((k) => groups.get(k).length > 1 && spread(groups.get(k).map((r) => r.rps)) > 15);
console.log(`(d) groups whose rps spread exceeds 15% of the median: ${bad.length ? bad.join('; ') : 'none'}`);
