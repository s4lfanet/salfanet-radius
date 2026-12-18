// Cache coherence of the area package (ADR 020). The legacy GET /api/pppoe/areas reads through a Redis cache
// (`pppoe:areas`, 300 s) and its writers delete the key. Rust deletes the same key after its writes. This proves it with a
// Redis of its own: a second legacy backend (NODE_B_URL) reads the database the Rust API writes to, through that Redis, and
// must see every change at once.
//
//   DATABASE_URL=… COMPAT_FIXTURES=path.json NODE_B_URL=http://127.0.0.1:3103 RUST_URL=http://127.0.0.1:3102 \
//   REDIS_TEST_PORT=6390 node areas-cache.mjs
//
// Optional: RUST_NO_REDIS_URL=http://127.0.0.1:3104 names a Rust API whose Redis port is closed; writes through it must
// still succeed (the invalidation fails open).
//
// Refuses to run against port 6379, the default of the legacy code and of the application's own Redis.

import './guard.mjs';
import net from 'node:net';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
if (!fixtures.rustDatabase) throw new Error('run clone.mjs first');
const NODE_B = process.env.NODE_B_URL || 'http://127.0.0.1:3103';
const RUST = process.env.RUST_URL || 'http://127.0.0.1:3102';
const PORT = Number(process.env.REDIS_TEST_PORT || 0);
if (!PORT || PORT === 6379) throw new Error('REDIS_TEST_PORT must name a Redis of its own, not 6379');
const KEY = 'pppoe:areas';
const cookie = `next-auth.session-token=${fixtures.tokens.admin.super}`;

// A minimal RESP client: one command per connection. Only integer replies are used here (EXISTS, TTL, DEL).
const redis = (...args) => new Promise((resolve, reject) => {
  const socket = net.connect(PORT, '127.0.0.1');
  let data = '';
  socket.setTimeout(3000, () => { socket.destroy(); reject(new Error('redis timeout')); });
  socket.on('error', reject);
  socket.on('data', (chunk) => {
    data += chunk;
    if (!data.endsWith('\r\n')) return;
    socket.end();
    if (data.startsWith(':')) resolve(Number(data.slice(1)));
    else reject(new Error(`unexpected redis reply: ${data.trim()}`));
  });
  socket.write(`*${args.length}\r\n${args.map((x) => `$${Buffer.byteLength(String(x))}\r\n${x}\r\n`).join('')}`);
});

const url = new URL(process.env.DATABASE_URL);
url.pathname = `/${fixtures.rustDatabase}`;
const prisma = new PrismaClient({ datasourceUrl: url.href });

let failures = 0;
const ok = (label, detail = '') => console.log(`ok   ${label}${detail ? ` (${detail})` : ''}`);
const fail = (label, detail) => { failures++; console.log(`DIFF ${label}: ${detail}`); };
const expect = (condition, label, detail) => (condition ? ok(label) : fail(label, detail));

const call = async (base, method, path, body) => {
  const response = await fetch(base + path, {
    method,
    headers: { cookie, 'x-forwarded-for': '203.0.113.9', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, text: await response.text() };
};
const read = (base) => call(base, 'GET', '/api/pppoe/areas');
const cached = async () => (await redis('EXISTS', KEY)) === 1;

// Same text from the legacy and the Rust reader, key order included.
const sameList = async (label) => {
  const [a, b] = [await read(NODE_B), await read(RUST)];
  expect(a.status === 200 && a.text === b.text, label, `legacy ${a.status} ${a.text.slice(0, 160)} | rust ${b.status} ${b.text.slice(0, 160)}`);
  return a;
};

await redis('DEL', KEY);
expect(!(await cached()), 'start: the test Redis holds no pppoe:areas', 'key exists');

// 1. The legacy reader fills the cache (proves the cache is active and has a TTL of at most 300 s).
let list = await read(NODE_B);
const before = JSON.parse(list.text).areas.length;
const ttl = await redis('TTL', KEY);
expect(list.status === 200 && (await cached()) && ttl > 0 && ttl <= 300, 'legacy read fills the cache with a TTL of at most 300 s', `status ${list.status}, ttl ${ttl}`);

// 2. A write through Rust deletes the key, and the legacy reader then sees the new area.
const created = await call(RUST, 'POST', '/api/pppoe/areas', { name: 'Cache Uji Émile ✓', description: 'baris 1\nbaris 2' });
const id = JSON.parse(created.text).area?.id;
expect(created.status === 200 && id, 'rust POST creates the area', `${created.status} ${created.text.slice(0, 160)}`);
expect(!(await cached()), 'rust POST deleted the cache key', 'the key is still there');
list = await sameList('legacy (through Redis) and rust lists are identical after POST');
expect(JSON.parse(list.text).areas.length === before + 1 && (await cached()), 'the legacy reader sees the new area and refilled the cache', `count ${JSON.parse(list.text).areas.length}, before ${before}`);

// 3. PUT.
const renamed = await call(RUST, 'PUT', '/api/pppoe/areas', { id, name: 'Cache Uji Diubah', description: null, isActive: false });
expect(renamed.status === 200, 'rust PUT renames the area', `${renamed.status} ${renamed.text.slice(0, 160)}`);
expect(!(await cached()), 'rust PUT deleted the cache key', 'the key is still there');
list = await sameList('lists are identical after PUT');
expect(list.text.includes('Cache Uji Diubah') && !list.text.includes('Cache Uji Émile'), 'the legacy reader shows the new name, not the old one', list.text.slice(0, 200));

// 4. A refused write must NOT delete the key (the legacy handlers return before they invalidate).
expect(await cached(), 'precondition: the cache is filled', 'not filled');
for (const [label, request] of [
  ['duplicate name (400)', () => call(RUST, 'POST', '/api/pppoe/areas', { name: 'Cache Uji Diubah' })],
  ['missing id (400)', () => call(RUST, 'PUT', '/api/pppoe/areas', { name: 'x' })],
  ['unknown id (404)', () => call(RUST, 'DELETE', '/api/pppoe/areas?id=tidak-ada')],
]) {
  const r = await request();
  expect(r.status >= 400 && r.status < 500 && (await cached()), `refused write keeps the cache: ${label}`, `status ${r.status}, cached ${await cached()}`);
}

// 5. DELETE.
const removed = await call(RUST, 'DELETE', `/api/pppoe/areas?id=${id}`);
expect(removed.status === 200, 'rust DELETE removes the area', `${removed.status} ${removed.text.slice(0, 160)}`);
expect(!(await cached()), 'rust DELETE deleted the cache key', 'the key is still there');
list = await sameList('lists are identical after DELETE');
expect(JSON.parse(list.text).areas.length === before, 'the list is back to its first length', `count ${JSON.parse(list.text).areas.length}`);

// 6. Negative control: a change that does not delete the key (what Rust did before this change) must show up as stale.
await read(NODE_B); // fill
const target = JSON.parse((await read(RUST)).text).areas[0];
await prisma.$executeRawUnsafe('UPDATE pppoe_areas SET description = ? WHERE id = ?', 'diubah tanpa menghapus kunci', target.id);
const [stale, fresh] = [await read(NODE_B), await read(RUST)];
expect(stale.text !== fresh.text && !stale.text.includes('diubah tanpa menghapus kunci') && fresh.text.includes('diubah tanpa menghapus kunci'),
  'negative control: a write that leaves the key makes the legacy reader stale (and this test notices)', 'the stale list was not detected');
await redis('DEL', KEY);
await sameList('negative control undone: after DEL both readers agree again');
await prisma.$executeRawUnsafe('UPDATE pppoe_areas SET description = ? WHERE id = ?', target.description, target.id);
await redis('DEL', KEY);

// 7. Fail open: a Rust API whose Redis is unreachable must still write.
if (process.env.RUST_NO_REDIS_URL) {
  const base = process.env.RUST_NO_REDIS_URL;
  const c = await call(base, 'POST', '/api/pppoe/areas', { name: 'Tanpa Redis' });
  const newId = JSON.parse(c.text).area?.id;
  expect(c.status === 200 && newId, 'redis unreachable: the write still succeeds (fails open)', `${c.status} ${c.text.slice(0, 160)}`);
  const d = await call(base, 'DELETE', `/api/pppoe/areas?id=${newId}`);
  expect(d.status === 200, 'redis unreachable: the delete still succeeds', `${d.status} ${d.text.slice(0, 160)}`);
  await redis('DEL', KEY);
}

await prisma.$disconnect();
console.log(failures ? `${failures} difference(s)` : 'no differences');
process.exit(failures ? 1 : 0);
