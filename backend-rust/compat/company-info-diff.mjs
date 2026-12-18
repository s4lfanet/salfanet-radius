// GET /api/company/info on the legacy backend (database A) and on Rust
// (database B, an identical copy), through the cases the ordinary read
// comparison cannot reach. The body is compared as text, so the order of keys
// counts; the status and the headers that next.config.ts sets are compared too.
//
//   COMPAT_FIXTURES=… DATABASE_URL=… node company-info-diff.mjs main   (about 75 s)
//   COMPAT_FIXTURES=… DATABASE_URL=… node company-info-diff.mjs down   (database stopped by hand)
//
// "main" takes the company row out of both copies for the 404 case and puts it
// back, and renames the table for the 500 case and renames it back. Only the
// two test databases named in the fixtures are touched.

import './guard.mjs';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
if (!fixtures.rustDatabase) throw new Error('run clone.mjs first');
const LEGACY = process.env.LEGACY_URL || 'http://127.0.0.1:3101';
const RUST = process.env.RUST_URL || 'http://127.0.0.1:3102';
const PATH = '/api/company/info';
const HEADERS = ['content-type', 'cache-control', 'access-control-allow-origin', 'access-control-allow-methods', 'access-control-allow-headers', 'access-control-allow-credentials'];
const mode = process.argv[2] || 'main';

let failures = 0;
let expected = 0; // differences the design accepts, listed in the report
const note = (line) => console.log(line);
const fail = (line) => { failures++; note(`DIFF ${line}`); };
const known = (line) => { expected++; note(`KNOWN ${line}`); };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const get = async (base, ip) => {
  const response = await fetch(base + PATH, { headers: ip ? { 'x-real-ip': ip } : {}, signal: AbortSignal.timeout(60_000) });
  return {
    status: response.status,
    headers: Object.fromEntries(HEADERS.map((h) => [h, response.headers.get(h)])),
    text: await response.text(),
  };
};
const both = async (ip) => [await get(LEGACY, ip), await get(RUST, ip)];

// The comparison: status, headers and the body as written. Key order is part of
// the text, so a reordered object is a difference.
const compare = (label, a, b) => {
  const parts = [];
  if (a.status !== b.status) parts.push(`status ${a.status} vs ${b.status}`);
  if (JSON.stringify(a.headers) !== JSON.stringify(b.headers)) parts.push(`headers ${JSON.stringify(a.headers)} vs ${JSON.stringify(b.headers)}`);
  if (a.text !== b.text) parts.push(`body\n    legacy: ${a.text.slice(0, 300)}\n    rust:   ${b.text.slice(0, 300)}`);
  return parts.length ? parts.join('\n  ') : null;
};
const check = (label, a, b) => {
  const diff = compare(label, a, b);
  if (diff) fail(`${label}: ${diff}`);
  else note(`ok   ${label}: ${a.status}, ${a.text.length} bytes identical`);
  return !diff;
};

const connect = (database) => {
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `/${database}`;
  return new PrismaClient({ datasourceUrl: url.href });
};

if (mode === 'down') {
  // The database is stopped: both must fail, and the status is what matters.
  const started = Date.now();
  const [a, b] = await both('203.0.113.60');
  note(`legacy answered ${a.status} after ${Math.round((Date.now() - started) / 1000)} s (both calls): ${a.text.slice(0, 160)}`);
  note(`rust   answered ${b.status}: ${b.text.slice(0, 160)}`);
  if (a.status !== b.status) fail(`database down: status ${a.status} vs ${b.status}`);
  else note(`ok   database down: both ${a.status}`);
  if (a.text !== b.text) known('database down: the body differs (the legacy route returns the Prisma message, Rust a generic one)');
  process.exit(failures ? 1 : 0);
}

const sides = { legacy: connect(fixtures.database), rust: connect(fixtures.rustDatabase) };
const both_db = (sql) => Promise.all(Object.values(sides).map((p) => p.$executeRawUnsafe(sql)));
const count = async () => (await Promise.all(Object.values(sides).map((p) => p.$queryRawUnsafe('SELECT COUNT(*) AS n FROM companies')))).map((r) => Number(r[0].n));

// ── Negative controls: the comparer must be able to fail ────────────────────
note('-- negative control: the comparer');
{
  const [a] = await both('203.0.113.1');
  if (a.status !== 200 || !a.text.includes('"bankAccounts"')) throw new Error('the test data has no company; nothing would be compared');
  const reordered = { ...a, text: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(a.text).data).reverse().map(([k, v]) => [k, v]))) };
  const swapped = { ...a, text: a.text.replace('"success":true,"data"', '"data"').replace(/\}\}$/, '},"success":true}') };
  const changed = { ...a, text: a.text.replace('"name":"Test', '"name":"Tes') };
  const statusOff = { ...a, status: 201 };
  for (const [what, other] of [['keys in another order', reordered], ['"success" moved to the end', swapped], ['one value changed', changed], ['another status', statusOff]]) {
    if (compare('control', a, other)) note(`caught ${what}`);
    else { fail(`negative control: ${what} was not noticed`); }
  }
}

// ── 200 with data ───────────────────────────────────────────────────────────
note('-- 200: company present on both sides');
{
  const [a, b] = await both('203.0.113.2');
  if (a.status !== 200) throw new Error(`legacy answered ${a.status}; the case needs data`);
  check('200 with the company', a, b);
  // Rust's copy changed on purpose: the comparison must see it.
  const row = (await sides.rust.$queryRawUnsafe('SELECT name FROM companies LIMIT 1'))[0].name;
  await sides.rust.$executeRawUnsafe("UPDATE companies SET name = CONCAT(name, '!')");
  const [c, d] = await both('203.0.113.3');
  if (compare('control', c, d)) note('caught a changed row (negative control on the data)');
  else fail('negative control: a changed name in the Rust copy was not noticed');
  await sides.rust.$executeRawUnsafe('UPDATE companies SET name = ?', row);
  const [e, f] = await both('203.0.113.4');
  check('200 again after the control was undone', e, f);
}

// ── 404: no company ─────────────────────────────────────────────────────────
note('-- 404: the company table is empty on both sides');
{
  await both_db('CREATE TABLE companies_saved AS SELECT * FROM companies');
  const saved = await Promise.all(Object.values(sides).map((p) => p.$queryRawUnsafe('SELECT COUNT(*) AS n FROM companies_saved')));
  if (saved.some((r) => Number(r[0].n) < 1)) throw new Error('the copy of the company row is empty; refusing to continue');
  try {
    await both_db('DELETE FROM companies');
    note(`rows in companies now: ${(await count()).join(', ')}`);
    const [a, b] = await both('203.0.113.5');
    if (a.status !== 404) fail(`404 case: legacy answered ${a.status}, not 404`);
    check('404 company not found', a, b);
  } finally {
    await both_db('INSERT INTO companies SELECT * FROM companies_saved');
    await both_db('DROP TABLE companies_saved');
    note(`rows in companies restored: ${(await count()).join(', ')}`);
  }
  const [a, b] = await both('203.0.113.6');
  check('200 once the row is back', a, b);
}

// ── 500: the query fails ────────────────────────────────────────────────────
note('-- 500: the table is renamed, so the query fails');
{
  await both_db('RENAME TABLE companies TO companies_away');
  try {
    const [a, b] = await both('203.0.113.7');
    if (a.status !== 500) fail(`500 case: legacy answered ${a.status}, not 500`);
    const diff = compare('500', a, b);
    if (!diff) note(`ok   500 query failed: identical`);
    else if (a.status === b.status && JSON.stringify(a.headers) === JSON.stringify(b.headers)) {
      known(`500 query failed: same status ${a.status}, different message\n    legacy: ${a.text.slice(0, 260)}\n    rust:   ${b.text.slice(0, 260)}`);
    } else fail(`500 query failed: ${diff}`);
  } finally {
    await both_db('RENAME TABLE companies_away TO companies');
  }
  const [a, b] = await both('203.0.113.8');
  check('200 once the table is back', a, b);
}

// ── Rate limit window: 500 per 60 seconds per address ──────────────────────
note('-- rate limit window (about 70 s)');
{
  const ip = '203.0.113.9';
  const t0 = Date.now();
  const run = { legacy: [], rust: [] };
  const send = async () => {
    const [a, b] = await both(ip);
    run.legacy.push(a.status); run.rust.push(b.status);
    return [a, b];
  };
  const at = async (seconds) => { const wait = t0 + seconds * 1000 - Date.now(); if (wait > 0) await sleep(wait); };
  let last;
  for (let i = 1; i <= 500; i++) last = await send();
  check('request 500 (the last one allowed)', ...last);
  last = await send();
  check('request 501 (the first refused)', ...last);
  if (last[0].status !== 429) fail(`request 501: legacy answered ${last[0].status}, not 429`);
  const used = (Date.now() - t0) / 1000;
  note(`first 501 requests took ${used.toFixed(1)} s`);
  if (used > 50) throw new Error('the requests took too long for the window test to mean anything');
  await at(55);
  last = await send();
  check('request 502 at 55 s (window still open)', ...last);
  if (last[0].status !== 429) fail('at 55 s the legacy window should still refuse');
  await at(61.5);
  last = await send();
  check('first request after the window ended (61.5 s)', ...last);
  if (last[0].status !== 200) fail(`after the window legacy answered ${last[0].status}, not 200`);
  for (let i = 2; i <= 500; i++) last = await send();
  check('request 500 of the new window', ...last);
  last = await send();
  check('request 501 of the new window', ...last);
  const sameRun = JSON.stringify(run.legacy) === JSON.stringify(run.rust);
  const counts = (s) => s.reduce((o, v) => ({ ...o, [v]: (o[v] || 0) + 1 }), {});
  if (sameRun) note(`ok   all ${run.legacy.length} statuses in order are identical: ${JSON.stringify(counts(run.legacy))}`);
  else fail(`status sequences differ: legacy ${JSON.stringify(counts(run.legacy))}, rust ${JSON.stringify(counts(run.rust))}`);
  // Negative control: a limiter that is off by one would show up as a shifted run.
  const shifted = [200, ...run.rust.slice(0, -1)];
  if (JSON.stringify(run.legacy) !== JSON.stringify(shifted)) note('caught a status sequence shifted by one (negative control)');
  else fail('negative control: a shifted sequence was not noticed');
}

await Promise.all(Object.values(sides).map((p) => p.$disconnect()));
console.log(failures ? `${failures} difference(s), ${expected} known` : `no unexpected differences (${expected} known and listed above)`);
process.exit(failures ? 1 : 0);
