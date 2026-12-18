// Sends the same run of requests to the legacy backend and to Rust, each under
// the same client address, and compares the status of every request and the
// body of the refusals. The public company endpoint allows 500 per minute per
// address and path, so a run needs 501+ requests per case.
//
//   COMPAT_FIXTURES=… node rate-limit-diff.mjs
//
// The "no address" case shares one counter ("unknown"), so wait a minute
// before running again, or restart both servers. Needs no database access.

import { randomInt } from 'node:crypto';

const LEGACY = process.env.LEGACY_URL || 'http://127.0.0.1:3101';
const RUST = process.env.RUST_URL || 'http://127.0.0.1:3102';
const PATH = '/api/company/info';
const SENT = 520;

const fresh = () => `203.0.113.${randomInt(1, 254)}`;
const cases = {
  'x-real-ip': () => ({ 'x-real-ip': fresh() }),
  'x-forwarded-for, first address counts': () => { const a = fresh(); return { 'x-forwarded-for': `${a}, 10.0.0.1` }; },
  'cf-connecting-ip beats x-real-ip': () => ({ 'cf-connecting-ip': fresh(), 'x-real-ip': '198.51.100.1' }),
  'invalid cf-connecting-ip falls back to x-real-ip': () => ({ 'cf-connecting-ip': 'not an ip', 'x-real-ip': fresh() }),
  'IPv6': () => ({ 'x-real-ip': `2001:db8::${randomInt(1, 60000).toString(16)}` }),
  'octet over 255 is not an address': () => ({ 'x-real-ip': '999.1.1.1' }),
  'no usable header: the connection address (loopback here, so not counted)': () => ({}),
  'loopback is never counted (x-real-ip)': () => ({ 'x-real-ip': '127.0.0.1' }),
  'loopback is never counted (::1)': () => ({ 'x-real-ip': '::1' }),
};

let failures = 0;
const run = async (base, headers) => {
  const statuses = [];
  let refusal;
  for (let i = 0; i < SENT; i++) {
    const response = await fetch(base + PATH, { headers });
    statuses.push(response.status);
    if (response.status === 429 && !refusal) {
      refusal = { status: 429, type: response.headers.get('content-type'), cache: response.headers.get('cache-control'), body: await response.text() };
    } else await response.arrayBuffer();
  }
  return { statuses, refusal };
};
const summary = (statuses) => {
  const counts = {};
  for (const s of statuses) counts[s] = (counts[s] || 0) + 1;
  return { counts, firstRefused: statuses.indexOf(429) + 1 || null };
};

for (const [name, make] of Object.entries(cases)) {
  const headers = make();
  const [legacy, rust] = [await run(LEGACY, headers), await run(RUST, headers)];
  const same = JSON.stringify(legacy.statuses) === JSON.stringify(rust.statuses)
    && JSON.stringify(legacy.refusal) === JSON.stringify(rust.refusal);
  if (same) console.log(`ok   ${name}: ${JSON.stringify(summary(legacy.statuses))}`);
  else {
    failures++;
    console.log(`DIFF ${name}\n  legacy: ${JSON.stringify(summary(legacy.statuses))} ${JSON.stringify(legacy.refusal)}\n  rust:   ${JSON.stringify(summary(rust.statuses))} ${JSON.stringify(rust.refusal)}`);
  }
}
console.log(failures ? `${failures} difference(s)` : 'no differences');
process.exit(failures ? 1 : 0);
