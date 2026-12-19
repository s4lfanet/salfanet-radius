// GET /api/settings/company and GET /api/permissions/role-templates on the
// legacy backend (database A) and on Rust (database B, an identical copy).
// The body is compared as text, so the order of keys and of the array entries
// counts, and so do the status and the headers next.config.ts sets.
//
//   COMPAT_FIXTURES=… DATABASE_URL=… node settings-diff.mjs [company|templates]
//
// Both databases are changed at once, by SQL, and put back after each case.
// role-templates reads rows without ORDER BY, so the entries' order is whatever
// MySQL returns; the cases insert rows in an order that differs from their ids
// (and with the same createdAt) so that "sorted" and "as stored" cannot both pass.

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
const rows = (statement) => sides.legacy.$queryRawUnsafe(statement);

const get = async (base, path, actor) => {
  const token = actor && fixtures.tokens.admin[actor];
  const response = await fetch(base + path, {
    headers: token ? { cookie: `next-auth.session-token=${token}` } : {},
    signal: AbortSignal.timeout(60_000),
  });
  return {
    status: response.status,
    headers: Object.fromEntries(HEADERS.map((h) => [h, response.headers.get(h)])),
    text: await response.text(),
  };
};
const both = async (path, actor) => [await get(LEGACY, path, actor), await get(RUST, path, actor)];

const compare = (a, b) => {
  const parts = [];
  if (a.status !== b.status) parts.push(`status ${a.status} vs ${b.status}`);
  if (JSON.stringify(a.headers) !== JSON.stringify(b.headers)) parts.push(`headers ${JSON.stringify(a.headers)} vs ${JSON.stringify(b.headers)}`);
  if (a.text !== b.text) parts.push(`body\n    legacy: ${a.text.slice(0, 500)}\n    rust:   ${b.text.slice(0, 500)}`);
  return parts.length ? parts.join('\n  ') : null;
};

// `expect` states what the legacy answer must look like, so a case cannot pass
// by both sides saying nothing.
const check = async (label, path, { actor, status = 200, expect }) => {
  checks++;
  const [a, b] = await both(path, actor);
  if (a.status !== status) return fail(`${label}: legacy answered ${a.status}, expected ${status}; the case would prove nothing`);
  let parsed;
  try { parsed = JSON.parse(a.text); } catch { return fail(`${label}: legacy body is not JSON`); }
  const why = expect(parsed);
  if (why !== true) return fail(`${label}: the legacy answer is not what the case needs (${why})`);
  const diff = compare(a, b);
  if (diff) fail(`${label}: ${diff}`);
  else note(`ok   ${label}: ${a.status}, ${a.text.length} bytes identical`);
};

const control = async (what, path, actor, tamper, undo) => {
  await tamper();
  const [a, b] = await both(path, actor);
  const caught = compare(a, b) !== null;
  await undo();
  if (caught) note(`caught ${what}`);
  else fail(`negative control: ${what} was not noticed`);
  const [c, d] = await both(path, actor);
  if (compare(c, d)) fail(`negative control: the pair did not match again after "${what}" was undone`);
};
const selfTest = async (path, actor) => {
  const [a] = await both(path, actor);
  const body = JSON.parse(a.text);
  const variants = {
    'keys in another order': { ...a, text: JSON.stringify(Object.fromEntries(Object.entries(body).reverse())) },
    'a key missing': { ...a, text: JSON.stringify(Object.fromEntries(Object.entries(body).slice(1))) },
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

// ── GET /api/settings/company ───────────────────────────────────────────────
const company = async () => {
  note('== GET /api/settings/company');
  const path = '/api/settings/company';
  await sql('CREATE TABLE companies_saved AS SELECT * FROM companies');
  const restore = async () => {
    await sql('DELETE FROM companies');
    await sql('INSERT INTO companies SELECT * FROM companies_saved');
  };
  try {
    const keys = 'id,name,logo,address,phone,email,baseUrl';
    await check('company: 200 with the row', path, {
      expect: (b) => (b.success === true && Object.keys(b.company).length >= 7 && Boolean(b.company.id && b.company.name)) || `got ${JSON.stringify(b).slice(0, 200)}`,
    });
    const [first] = await Promise.all([get(LEGACY, path)]);
    note(`     key order the legacy backend gives: ${Object.keys(JSON.parse(first.text).company).join()} (select order is ${keys})`);
    await selfTest(path);
    await control('a field changed only in the Rust copy', path, undefined,
      () => rustOnly("UPDATE companies SET email = 'x@example.invalid'"),
      () => rustOnly('UPDATE companies SET email = (SELECT email FROM companies_saved LIMIT 1)'));

    await sql("UPDATE companies SET logo = NULL, address = NULL, phone = NULL, email = NULL, baseUrl = NULL");
    await check('company: 200 with NULL columns (null, not omitted)', path, {
      expect: (b) => (b.company.logo === null && b.company.address === null && b.company.baseUrl === null) || `got ${JSON.stringify(b.company)}`,
    });
    // No JavaScript `||` here: empty strings and unicode stay as they are.
    await sql("UPDATE companies SET name = '', logo = '', address = 'Jl. “Mawar” 1\\n✓ 🙂', phone = '0', email = ' ', baseUrl = ''");
    await check('company: empty and unusual strings stay as stored (no || on this route)', path, {
      expect: (b) => (b.company.name === '' && b.company.logo === '' && b.company.baseUrl === '' && b.company.phone === '0' && b.company.email === ' ') || `got ${JSON.stringify(b.company)}`,
    });
    await restore();

    await sql('DELETE FROM companies');
    await check('company: 200 with the five-key fallback when there is no row', path, {
      expect: (b) => (JSON.stringify(b) === '{"success":true,"company":{"name":"SALFANET RADIUS","logo":null,"address":null,"phone":null,"email":null}}') || `got ${JSON.stringify(b)}`,
    });
    await restore();

    await rename('companies', () => check('company: 500 with the constant message and the fallback when the read fails', path, {
      status: 500,
      expect: (b) => (JSON.stringify(b) === '{"error":"Failed to fetch company settings","company":{"name":"SALFANET RADIUS","logo":null,"address":null,"phone":null,"email":null}}') || `got ${JSON.stringify(b)}`,
    }));
    await check('company: 200 again once the table is back', path, { expect: (b) => (b.company.id !== undefined) || 'company not back' });
  } finally {
    await sql('DROP TABLE IF EXISTS companies_saved');
  }
};

// ── GET /api/permissions/role-templates ─────────────────────────────────────
const templates = async () => {
  note('== GET /api/permissions/role-templates');
  const path = '/api/permissions/role-templates';
  await sql('CREATE TABLE role_permissions_saved AS SELECT * FROM role_permissions');
  await sql('CREATE TABLE permissions_saved AS SELECT * FROM permissions');
  const restore = async () => {
    await sql('DELETE FROM role_permissions');
    await sql('INSERT INTO role_permissions SELECT * FROM role_permissions_saved');
    // Never DELETE permissions: the foreign key would cascade into role_permissions.
    await sql('UPDATE permissions p JOIN permissions_saved s ON s.id = p.id SET p.isActive = s.isActive');
  };
  try {
    // `users.permissions` has to exist for the requests to pass the permission check.
    await check('templates: 401 without a session', path, { actor: undefined, status: 401, expect: () => true });
    await check('templates: 403 for a role without users.permissions', path, { actor: 'viewer', status: 403, expect: () => true });
    await check('templates: 200 as super admin, data as seeded', path, {
      actor: 'super',
      expect: (b) => (b.success === true && Object.keys(b.templates).join() === 'SUPER_ADMIN,FINANCE,CUSTOMER_SERVICE,TECHNICIAN,MARKETING,VIEWER,COLLECTOR') || `got ${JSON.stringify(b).slice(0, 200)}`,
    });
    const [{ n }] = await rows('SELECT COUNT(*) AS n FROM role_permissions');
    note(`     ${n} role_permissions rows as seeded`);

    // Ties: same role, same createdAt, ids inserted in the opposite order from
    // their sort order, one key in several roles, one inactive permission, one
    // role with no rows at all (COLLECTOR is cleared first).
    await sql('DELETE FROM role_permissions');
    const perms = await rows("SELECT id, `key` FROM permissions ORDER BY `key` LIMIT 6");
    if (perms.length < 6) throw new Error('need at least 6 permissions');
    await sql(`UPDATE permissions SET isActive = 0 WHERE id = '${perms[5].id}'`);
    const at = '2026-03-05 10:00:00.000';
    const plan = [
      ['rt_z', 'FINANCE', 2], ['rt_a', 'FINANCE', 0], ['rt_m', 'FINANCE', 4], ['rt_b', 'FINANCE', 1],
      ['rt_y', 'VIEWER', 4], ['rt_c', 'VIEWER', 0],
      ['rt_x', 'SUPER_ADMIN', 5], // the inactive permission is still listed
      ['rt_k', 'TECHNICIAN', 2], ['rt_j', 'TECHNICIAN', 3],
    ];
    for (const [id, role, p] of plan) {
      await sql(`INSERT INTO role_permissions (id, role, permissionId, createdAt) VALUES ('${id}', '${role}', '${perms[p].id}', '${at}')`);
    }
    await check('templates: 200 with ties (insertion order is not id order)', path, {
      actor: 'super',
      expect: (b) => {
        const f = b.templates.FINANCE;
        const stored = [perms[0], perms[1], perms[4], perms[2]].map((x) => x.key); // by PK: rt_a, rt_b, rt_m, rt_z
        const inserted = [perms[2], perms[0], perms[4], perms[1]].map((x) => x.key); // by insertion: rt_z, rt_a, rt_m, rt_b
        if (JSON.stringify(f) === JSON.stringify(inserted) && JSON.stringify(f) !== JSON.stringify(stored)) return true;
        if (JSON.stringify(f) === JSON.stringify(stored)) return true; // MySQL gave key order of the clustered index; the case still compares
        return `FINANCE came as ${JSON.stringify(f)}`;
      },
    });
    const [a] = await both(path, 'super');
    const legacyFinance = JSON.parse(a.text).templates.FINANCE;
    note(`     FINANCE as the legacy backend returns it: ${legacyFinance.join()}`);
    note(`     inserted as rt_z,rt_a,rt_m,rt_b -> keys ${[2, 0, 4, 1].map((i) => perms[i].key).join()}; sorted by id rt_a,rt_b,rt_m,rt_z -> keys ${[0, 1, 4, 2].map((i) => perms[i].key).join()}`);
    const t = JSON.parse(a.text).templates;
    if (t.COLLECTOR.length !== 0 || t.CUSTOMER_SERVICE.length !== 0 || t.MARKETING.length !== 0) fail('empty roles are not empty arrays');
    if (!t.SUPER_ADMIN.includes(perms[5].key)) fail('the inactive permission is not listed for SUPER_ADMIN');
    await selfTest(path, 'super');
    await control('an entry changed only in the Rust copy', path, 'super',
      () => rustOnly(`UPDATE role_permissions SET permissionId = '${perms[3].id}' WHERE id = 'rt_b'`),
      () => rustOnly(`UPDATE role_permissions SET permissionId = '${perms[1].id}' WHERE id = 'rt_b'`));
    await control('a key renamed only in the Rust copy', path, 'super',
      () => rustOnly(`UPDATE permissions SET \`key\` = CONCAT(\`key\`, '!') WHERE id = '${perms[0].id}'`),
      () => rustOnly(`UPDATE permissions SET \`key\` = '${perms[0].key}' WHERE id = '${perms[0].id}'`));
    await control('a row removed only in the Rust copy', path, 'super',
      () => rustOnly("DELETE FROM role_permissions WHERE id = 'rt_y'"),
      () => rustOnly(`INSERT INTO role_permissions (id, role, permissionId, createdAt) VALUES ('rt_y', 'VIEWER', '${perms[4].id}', '${at}')`));

    await sql('DELETE FROM role_permissions');
    await check('templates: 200 with no rows, seven empty arrays', path, {
      actor: 'super',
      expect: (b) => Object.values(b.templates).every((l) => Array.isArray(l) && l.length === 0) || `got ${JSON.stringify(b)}`,
    });
    await restore();

    await rename('role_permissions', () => check('templates: 500 with the constant message when the read fails', path, {
      actor: 'super', status: 500,
      expect: (b) => (JSON.stringify(b) === '{"error":"Failed to fetch role templates"}') || `got ${JSON.stringify(b)}`,
    }));
    await check('templates: 200 again once the table is back', path, { actor: 'super', expect: (b) => b.success === true || 'not back' });
  } finally {
    await restore();
    await sql('DROP TABLE IF EXISTS role_permissions_saved');
    await sql('DROP TABLE IF EXISTS permissions_saved');
  }
};

const all = { company, templates };
for (const [name, run] of Object.entries(all)) {
  if (only && only !== name) continue;
  await run();
}
await Promise.all(Object.values(sides).map((p) => p.$disconnect()));
console.log(failures ? `${failures} difference(s) in ${checks} comparisons` : `no differences in ${checks} comparisons (every case had data on the legacy side that proves what it tests)`);
process.exit(failures ? 1 : 0);
