// Runs the same write requests against the legacy backend (database A) and the
// Rust API (database B, a copy of A), then compares the responses and the rows
// left behind. Needs `clone.mjs` to have run, and both servers up.
//
//   DATABASE_URL=… COMPAT_FIXTURES=path.json node write-diff.mjs

import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
const sides = {
  legacy: { base: process.env.LEGACY_URL || 'http://127.0.0.1:3101', database: fixtures.database },
  rust: { base: process.env.RUST_URL || 'http://127.0.0.1:3102', database: fixtures.rustDatabase },
};
if (!sides.rust.database) throw new Error('run clone.mjs first');
for (const side of Object.values(sides)) {
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `/${side.database}`;
  side.prisma = new PrismaClient({ datasourceUrl: url.href });
  side.saved = {};
}

const started = Date.now();
const HEADERS = { 'x-forwarded-for': '203.0.113.7' };
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
let failures = 0;
const fail = (message) => { failures++; console.log(`DIFF ${message}`); };

const fill = (text, saved) => text.replace(/\{\{(\w+)\}\}/g, (_, name) => saved[name] ?? name);

// The legacy side makes cuids and the Rust side UUIDs. Ids that a scenario
// saves are replaced by their name, so a wrong id still shows; any other
// generated id is only checked for being one.
const GENERATED_ID = /\b(?:c[a-z0-9]{24}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/g;

const normalise = (value, saved) => {
  const names = Object.entries(saved);
  const walk = (v) => {
    if (typeof v === 'string') {
      if (ISO.test(v)) return '<time>';
      return names
        .reduce((text, [name, id]) => text.split(id).join(`{{${name}}}`), v)
        .replace(GENERATED_ID, '<id>');
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map((k) => [k, walk(v[k])]));
    return v;
  };
  return walk(value);
};

// A timestamp is right when it reads as UTC now: the legacy side proves what
// "right" is, and a local-time value would be hours away from it.
const checkTimes = (side, value, where) => {
  const walk = (v) => {
    if (typeof v === 'string' && ISO.test(v)) {
      const age = Math.abs(Date.parse(v) - Date.now());
      if (age > 10 * 60_000 && Date.parse(v) > started - 60_000) fail(`${where} [${side}] timestamp ${v} is not UTC now`);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(value);
};

const send = async (name, side, step) => {
  const { base, saved } = sides[side];
  const token = step.actor ? fixtures.tokens.admin[step.actor] : null;
  const init = {
    method: step.method,
    headers: { ...HEADERS, ...(token ? { cookie: `next-auth.session-token=${token}` } : {}), ...(step.body !== undefined ? { 'content-type': 'application/json' } : {}) },
    signal: AbortSignal.timeout(60_000),
  };
  if (step.body !== undefined) init.body = typeof step.body === 'string' ? fill(step.body, saved) : JSON.stringify(step.body, (k, v) => (typeof v === 'string' ? fill(v, saved) : v));
  const response = await fetch(base + fill(step.path, saved), init);
  const text = await response.text();
  let body;
  try { body = JSON.parse(text); } catch { body = text; }
  for (const [variable, field] of Object.entries(step.save ?? {})) saved[variable] = field.split('.').reduce((o, k) => o?.[k], body);
  return { status: response.status, body };
};

export async function scenario(name, steps) {
  for (const step of steps) {
    const [a, b] = [await send(name, 'legacy', step), await send(name, 'rust', step)];
    const label = `${name}: ${step.method} ${step.path}${step.note ? ` (${step.note})` : ''}`;
    checkTimes('legacy', a.body, label);
    checkTimes('rust', b.body, label);
    const [x, y] = [JSON.stringify(normalise(a, sides.legacy.saved)), JSON.stringify(normalise(b, sides.rust.saved))];
    if (x !== y) fail(`${label}\n  legacy: ${x.slice(0, 400)}\n  rust:   ${y.slice(0, 400)}`);
    else console.log(`ok   ${label} → ${a.status}`);
  }
}

// Rows of the given tables, ids and times removed, ids of this run named.
export async function compareTables(tables) {
  const dump = async (side) => {
    const rows = {};
    for (const table of tables) {
      const found = await sides[side].prisma.$queryRawUnsafe(`SELECT * FROM \`${table}\``);
      rows[table] = found
        .map((row) => {
          const clean = {};
          for (const [column, value] of Object.entries(row)) {
            if (value instanceof Date) {
              if (column !== 'createdAt' && column !== 'updatedAt') clean[column] = '<time>';
              continue;
            }
            if (column === 'id') continue;
            clean[column] = typeof value === 'bigint' ? Number(value) : value;
          }
          return JSON.stringify(normalise(clean, sides[side].saved));
        })
        .sort();
    }
    return rows;
  };
  const [a, b] = [await dump('legacy'), await dump('rust')];
  for (const table of tables) {
    const [x, y] = [a[table], b[table]];
    if (JSON.stringify(x) === JSON.stringify(y)) console.log(`ok   table ${table}: ${x.length} rows identical`);
    else {
      const only = (from, other) => from.filter((r) => !other.includes(r));
      fail(`table ${table}\n  only in legacy: ${JSON.stringify(only(x, y)).slice(0, 800)}\n  only in rust:   ${JSON.stringify(only(y, x)).slice(0, 800)}`);
    }
  }
}

// Created and updated rows must carry UTC times, like the legacy ones.
export async function checkRowTimes(table) {
  for (const [side, { prisma }] of Object.entries(sides)) {
    const [row] = await prisma.$queryRawUnsafe(`SELECT MAX(createdAt) AS newest FROM \`${table}\``);
    const skew = Math.abs(row.newest.getTime() - Date.now());
    if (skew > 10 * 60_000) fail(`${table} [${side}] newest row is ${Math.round(skew / 60_000)} minutes from UTC now`);
    else console.log(`ok   ${table} [${side}] newest row is within ${Math.round(skew / 1000)} s of UTC now`);
  }
}

export const finish = async () => {
  await Promise.all(Object.values(sides).map((s) => s.prisma.$disconnect()));
  console.log(failures ? `${failures} difference(s)` : 'no differences');
  process.exit(failures ? 1 : 0);
};
