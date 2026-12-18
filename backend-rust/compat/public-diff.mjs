// The public read endpoints on the legacy backend (database A) and on Rust
// (database B, an identical copy): GET /api/public/areas, /promo-banners and
// /company. Each is compared with data, with nothing to show, and with the read
// failing (the table renamed). The body is compared as text, so the order of
// keys counts; so do the status and the headers next.config.ts sets.
//
//   COMPAT_FIXTURES=… DATABASE_URL=… node public-diff.mjs [areas|banners|company]
//
// No exception is made anywhere: these routes never put a database message in
// their answer, so every case must come out identical. The data is changed in
// BOTH test databases at once, by SQL, and put back at the end of each case.

import './guard.mjs';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
if (!fixtures.rustDatabase) throw new Error('run clone.mjs first');
const LEGACY = process.env.LEGACY_URL || 'http://127.0.0.1:3101';
const RUST = process.env.RUST_URL || 'http://127.0.0.1:3102';
const HEADERS = ['content-type', 'cache-control', 'access-control-allow-origin', 'access-control-allow-methods', 'access-control-allow-headers', 'access-control-allow-credentials'];
const only = process.argv[2];

let failures = 0;
let checks = 0;
const note = (line) => console.log(line);
const fail = (line) => { failures++; note(`DIFF ${line}`); };

const connect = (database) => {
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `/${database}`;
  return new PrismaClient({ datasourceUrl: url.href });
};
const sides = { legacy: connect(fixtures.database), rust: connect(fixtures.rustDatabase) };
const sql = (statement) => Promise.all(Object.values(sides).map((p) => p.$executeRawUnsafe(statement)));
const rustOnly = (statement) => sides.rust.$executeRawUnsafe(statement);

const get = async (base, path) => {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(60_000) });
  return {
    status: response.status,
    headers: Object.fromEntries(HEADERS.map((h) => [h, response.headers.get(h)])),
    text: await response.text(),
  };
};
const both = async (path) => [await get(LEGACY, path), await get(RUST, path)];

const compare = (a, b) => {
  const parts = [];
  if (a.status !== b.status) parts.push(`status ${a.status} vs ${b.status}`);
  if (JSON.stringify(a.headers) !== JSON.stringify(b.headers)) parts.push(`headers ${JSON.stringify(a.headers)} vs ${JSON.stringify(b.headers)}`);
  if (a.text !== b.text) parts.push(`body\n    legacy: ${a.text.slice(0, 400)}\n    rust:   ${b.text.slice(0, 400)}`);
  return parts.length ? parts.join('\n  ') : null;
};

// One comparison. `expect` states what the legacy answer must look like, so a
// case cannot pass by both sides saying nothing: the status, and a test on the
// parsed body.
const check = async (label, path, { status = 200, expect }) => {
  checks++;
  const [a, b] = await both(path);
  if (a.status !== status) return fail(`${label}: legacy answered ${a.status}, expected ${status}; the case would prove nothing`);
  let parsed;
  try { parsed = JSON.parse(a.text); } catch { return fail(`${label}: legacy body is not JSON`); }
  const why = expect(parsed);
  if (why !== true) return fail(`${label}: the legacy answer is not what the case needs (${why})`);
  const diff = compare(a, b);
  if (diff) fail(`${label}: ${diff}`);
  else note(`ok   ${label}: ${a.status}, ${a.text.length} bytes identical`);
};

// The comparer itself must be able to fail.
const control = async (what, path, tamper, undo) => {
  await tamper();
  const [a, b] = await both(path);
  const caught = compare(a, b) !== null;
  await undo();
  if (caught) note(`caught ${what}`);
  else fail(`negative control: ${what} was not noticed`);
  const [c, d] = await both(path);
  if (compare(c, d)) fail(`negative control: the pair did not match again after "${what}" was undone`);
};
const selfTest = async (path) => {
  const [a] = await both(path);
  const variants = {
    'keys in another order': { ...a, text: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(a.text)).reverse())) },
    'a key missing': { ...a, text: JSON.stringify(Object.fromEntries(Object.entries(JSON.parse(a.text)).slice(1))) },
    'another status': { ...a, status: a.status === 200 ? 500 : 200 },
    'a header changed': { ...a, headers: { ...a.headers, 'cache-control': 'public' } },
  };
  for (const [what, other] of Object.entries(variants)) {
    if (compare(a, other)) note(`caught ${what}`);
    else fail(`negative control: ${what} was not noticed`);
  }
};

const rename = async (table, during) => {
  await sql(`RENAME TABLE ${table} TO ${table}_away`);
  try { await during(); } finally { await sql(`RENAME TABLE ${table}_away TO ${table}`); }
};

// ── GET /api/public/areas ───────────────────────────────────────────────────
const areas = async () => {
  note('== GET /api/public/areas');
  const path = '/api/public/areas';
  const names = ['Zeta ✓', 'alpha', 'Émile “kutip”', 'área 10', 'área 2', 'Kebon', 'Mawar'];
  for (const [i, name] of names.entries()) {
    await sql(`INSERT INTO pppoe_areas (id, name, isActive, createdAt, updatedAt) VALUES ('pub_a${i}', '${name}', 1, '2026-03-10 09:00:00.000', '2026-03-10 09:00:00.000')`);
  }
  await sql("INSERT INTO pppoe_areas (id, name, isActive, createdAt, updatedAt) VALUES ('pub_off', 'Nonaktif', 0, '2026-03-10 09:00:00.000', '2026-03-10 09:00:00.000')");
  await check('areas: 200 with active and inactive areas', path, {
    expect: (b) => (b.areas.length >= 7 && !b.areas.some((x) => x.name === 'Nonaktif') && Object.keys(b).join() === 'success,areas') || `got ${JSON.stringify(b).slice(0, 120)}`,
  });
  await selfTest(path);
  await control('an area renamed only in the Rust copy', path,
    () => rustOnly("UPDATE pppoe_areas SET name = 'Mawar!' WHERE id = 'pub_a6'"),
    () => rustOnly("UPDATE pppoe_areas SET name = 'Mawar' WHERE id = 'pub_a6'"));
  await sql('UPDATE pppoe_areas SET isActive = 0 WHERE isActive = 1');
  await check('areas: 200 with nothing active', path, { expect: (b) => (Array.isArray(b.areas) && b.areas.length === 0) || 'not an empty list' });
  await sql("UPDATE pppoe_areas SET isActive = 1 WHERE id LIKE 'pub_a%'");
  await rename('pppoe_areas', () => check('areas: 500 when the read fails', path, {
    status: 500,
    expect: (b) => (JSON.stringify(b) === '{"success":false,"areas":[]}') || `got ${JSON.stringify(b)}`,
  }));
  await check('areas: 200 again once the table is back', path, { expect: (b) => b.areas.length >= 7 || 'no areas' });
};

// ── GET /api/public/promo-banners ───────────────────────────────────────────
const banners = async () => {
  note('== GET /api/public/promo-banners');
  const path = '/api/public/promo-banners';
  const rows = [
    // id, order, createdAt, active, linkUrl, title
    ['b1', 2, '2026-03-01 10:00:00.000', 1, "'https://x.example/a'", "'Dua'"],
    ['b2', 1, '2026-03-02 10:00:00.000', 1, 'NULL', 'NULL'],
    ['b3', 1, '2026-03-05 10:00:00.000', 1, "'/promo?x=1&y=2'", "'Promo “akhir” ✓ 🙂'"],
    ['b4', 1, '2026-03-05 10:00:00.000', 1, 'NULL', "'Kembar 1'"],   // ties with b3 on order and createdAt
    ['b5', 1, '2026-03-05 10:00:00.000', 1, 'NULL', "'Kembar 2'"],   // and with b4
    ['b6', 0, '2026-02-01 10:00:00.000', 1, 'NULL', "''"],
    ['b7', 0, '2026-02-01 10:00:00.000', 0, "'/hidden'", "'Nonaktif'"],
    ['b8', -3, '2026-01-01 10:00:00.000', 1, "''", "'Negatif'"],
    ['b9', 2, '2026-03-01 10:00:00.000', 1, 'NULL', "'Sama dengan Dua'"], // ties with b1
  ];
  for (const [id, order, at, active, link, title] of rows) {
    await sql(`INSERT INTO promo_banners (id, imageUrl, linkUrl, title, \`order\`, isActive, createdAt, updatedAt)
               VALUES ('${id}', '/uploads/banners/${id}.png', ${link}, ${title}, ${order}, ${active}, '${at}', '${at}')`);
  }
  await check('banners: 200 with ties on order and createdAt', path, {
    expect: (b) => {
      const ids = b.banners.map((x) => x.id);
      return (ids.length === 8 && !ids.includes('b7') && Object.keys(b).join() === 'success,banners' && Object.keys(b.banners[0]).join() === 'id,imageUrl,linkUrl,title') || `got ${ids.join()}`;
    },
  });
  await selfTest(path);
  await control('a banner changed only in the Rust copy', path,
    () => rustOnly("UPDATE promo_banners SET title = 'Dua!' WHERE id = 'b1'"),
    () => rustOnly("UPDATE promo_banners SET title = 'Dua' WHERE id = 'b1'"));
  await control('banners swapped in order only in the Rust copy', path,
    () => rustOnly("UPDATE promo_banners SET `order` = 5 WHERE id = 'b8'"),
    () => rustOnly("UPDATE promo_banners SET `order` = -3 WHERE id = 'b8'"));
  await sql('UPDATE promo_banners SET isActive = 0');
  await check('banners: 200 with nothing active', path, { expect: (b) => (Array.isArray(b.banners) && b.banners.length === 0) || 'not an empty list' });
  await sql("UPDATE promo_banners SET isActive = 1 WHERE id <> 'b7'");
  await rename('promo_banners', () => check('banners: 500 when the read fails', path, {
    status: 500,
    expect: (b) => (JSON.stringify(b) === '{"success":false,"error":"Failed to load promo banners"}') || `got ${JSON.stringify(b)}`,
  }));
  await check('banners: 200 again once the table is back', path, { expect: (b) => b.banners.length === 8 || 'wrong count' });
};

// ── GET /api/public/company ─────────────────────────────────────────────────
const company = async () => {
  note('== GET /api/public/company');
  const path = '/api/public/company';
  await sql('CREATE TABLE companies_saved AS SELECT * FROM companies');
  const saved = await Promise.all(Object.values(sides).map((p) => p.$queryRawUnsafe('SELECT COUNT(*) AS n FROM companies_saved')));
  if (saved.some((r) => Number(r[0].n) < 1)) throw new Error('no company row to start from');
  const restore = async () => {
    await sql('DELETE FROM companies');
    await sql('INSERT INTO companies SELECT * FROM companies_saved');
  };
  try {
    await check('company: 200, every field set (footerTechnician is "" and footerAgent NULL in the data)', path, {
      expect: (b) => (b.company.name && b.company.logo && b.company.footerTechnician === null && b.company.footerAgent === null && 'speedtestUrl' in b.company && Object.keys(b.company).join() === 'name,logo,phone,poweredBy,footerAdmin,footerCustomer,footerTechnician,footerAgent,footerCollector,timezone,speedtestUrl') || `got ${JSON.stringify(b).slice(0, 200)}`,
    });
    await selfTest(path);
    await control('a field changed only in the Rust copy', path,
      () => rustOnly("UPDATE companies SET phone = '1'"),
      () => sides.rust.$executeRawUnsafe('UPDATE companies SET phone = (SELECT phone FROM companies_saved LIMIT 1)'));

    // The legacy `x || fallback`: an empty string is as good as missing.
    await sql("UPDATE companies SET name = '', logo = '', phone = '', poweredBy = '', footerAdmin = '', footerCustomer = '', footerTechnician = '', footerAgent = '', footerCollector = '', timezone = '', speedtestUrl = ''");
    await check('company: empty strings become null or the fallback (JavaScript ||)', path, {
      expect: (b) => (b.company.name === '' && b.company.poweredBy === '' && b.company.logo === null && b.company.phone === null && b.company.footerAdmin === null && b.company.footerCollector === null && b.company.speedtestUrl === null && b.company.timezone === 'Asia/Jakarta') || `got ${JSON.stringify(b.company)}`,
    });
    // Whitespace is not empty; NULL is.
    await sql("UPDATE companies SET name = ' ', logo = ' ', phone = '0', poweredBy = NULL, footerAdmin = '\\n', footerCustomer = '0', timezone = NULL, speedtestUrl = ' https://speed.example '");
    await check('company: whitespace stays, NULL takes the fallback', path, {
      expect: (b) => (b.company.name === ' ' && b.company.logo === ' ' && b.company.poweredBy === '' && b.company.timezone === 'Asia/Jakarta' && b.company.footerAdmin === '\n' && b.company.footerCustomer === '0') || `got ${JSON.stringify(b.company)}`,
    });
    await restore();

    // No row at all: still 200, still with speedtestUrl.
    await sql('DELETE FROM companies');
    await check('company: 200 with every default when there is no company row', path, {
      expect: (b) => (b.company.name === '' && b.company.timezone === 'Asia/Jakarta' && 'speedtestUrl' in b.company && b.company.speedtestUrl === null) || `got ${JSON.stringify(b.company)}`,
    });
    await restore();

    // The read fails: 200 as well, but the object has no speedtestUrl.
    await rename('companies', () => check('company: 200 with blanks and NO speedtestUrl key when the read fails', path, {
      expect: (b) => (b.success === true && !('speedtestUrl' in b.company) && Object.keys(b.company).length === 10 && b.company.timezone === 'Asia/Jakarta') || `got ${JSON.stringify(b).slice(0, 220)}`,
    }));
    await check('company: 200 again once the table is back', path, { expect: (b) => ('speedtestUrl' in b.company && b.company.name !== '') || 'company not back' });
  } finally {
    await sql('DROP TABLE IF EXISTS companies_saved');
  }
};

const all = { areas, banners, company };
for (const [name, run] of Object.entries(all)) {
  if (only && only !== name) continue;
  await run();
}
await Promise.all(Object.values(sides).map((p) => p.$disconnect()));
console.log(failures ? `${failures} difference(s) in ${checks} comparisons` : `no differences in ${checks} comparisons (every case had data on the legacy side that proves what it tests)`);
process.exit(failures ? 1 : 0);
