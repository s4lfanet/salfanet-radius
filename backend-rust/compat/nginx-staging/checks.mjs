// Behaviour of the area package behind the test Nginx (docs/rust-migration/24): routing, fallback, rollback and the Redis cache.
// Runs ON THE DEV VM against the test Nginx (192.168.54.132:8088). Needs the two test backends (3101 Node, 3102 Rust, each on its own database
// of a clean pair), a Redis of its own (REDIS_TEST_PORT, never 6379) that BOTH backends use, and the test Nginx instance.
//
//   DATABASE_URL=… COMPAT_FIXTURES=… REDIS_TEST_PORT=6390 RUST_START="…" RUST_STOP="…" node checks.mjs
//
// RUST_START / RUST_STOP are shell commands that start and stop the Rust test server (the caller knows its environment).

import '../guard.mjs';
import net from 'node:net';
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
if (!fixtures.rustDatabase) throw new Error('run clone.mjs first');
const PORT = Number(process.env.REDIS_TEST_PORT || 0);
if (!PORT || PORT === 6379) throw new Error('REDIS_TEST_PORT must name a Redis of its own, not 6379');
const { RUST_START, RUST_STOP } = process.env;
if (!RUST_START || !RUST_STOP) throw new Error('RUST_START and RUST_STOP are required');
const NGINX = process.env.NGINX_URL || 'http://192.168.54.132:8088'; // the instance listens on the VM address only
const NODE = 'http://127.0.0.1:3101';
const RUST = 'http://127.0.0.1:3102';
const CONF = '/opt/rust-staging/nginx/conf';
const KEY = 'pppoe:areas';
const cookie = `next-auth.session-token=${fixtures.tokens.admin.super}`;

const sh = (command) => execSync(command, { stdio: 'pipe' }).toString();
const mode = (name) => {
  sh(`cp ${CONF}/rust-paths.${name}.conf ${CONF}/rust-paths.conf && nginx -p /opt/rust-staging/nginx -c conf/nginx.conf -s reload 2>&1`);
  sh('sleep 1');
};
const redis = (...args) => new Promise((resolve, reject) => {
  const socket = net.connect(PORT, '127.0.0.1');
  let data = '';
  socket.setTimeout(3000, () => { socket.destroy(); reject(new Error('redis timeout')); });
  socket.on('error', reject);
  socket.on('data', (chunk) => {
    data += chunk;
    if (!data.endsWith('\r\n')) return;
    socket.end();
    resolve(data.startsWith(':') ? Number(data.slice(1)) : data.trim());
  });
  socket.write(`*${args.length}\r\n${args.map((x) => `$${Buffer.byteLength(String(x))}\r\n${x}\r\n`).join('')}`);
});
const connect = (database) => {
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `/${database}`;
  return new PrismaClient({ datasourceUrl: url.href });
};
const db = { node: connect(fixtures.database), rust: connect(fixtures.rustDatabase) };
const rows = async (side, name) => Number((await db[side].$queryRawUnsafe('SELECT COUNT(*) AS n FROM pppoe_areas WHERE name = ?', name))[0].n);

let failures = 0;
const ok = (label) => console.log(`ok   ${label}`);
const fail = (label, detail) => { failures++; console.log(`DIFF ${label}: ${detail}`); };
const expect = (condition, label, detail = '') => (condition ? ok(label) : fail(label, detail));

const call = async (base, method, path, body) => {
  try {
    const response = await fetch(base + path, {
      method,
      headers: { cookie, connection: 'close', ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    return { status: response.status, upstream: response.headers.get('x-upstream'), text: await response.text() };
  } catch (error) {
    return { status: 0, upstream: null, text: String(error) };
  }
};
const via = (method, path, body) => call(NGINX, method, path, body);
const run = Date.now().toString(36); // area names are unique, so a second run must not collide with the first
const area = (name) => ({ name: `${name} ${run}`, description: 'uji nginx' });
const served = (r) => (r.upstream || '').replace(/127\.0\.0\.1:/g, '');

try {
  // (a) Everything on Node.
  mode('off');
  await redis('DEL', KEY);
  const [n1, d1] = [await via('GET', '/api/pppoe/areas'), await call(NODE, 'GET', '/api/pppoe/areas')];
  expect(n1.status === 200 && n1.text === d1.text && served(n1) === '3101', 'a. all paths on Node: GET through Nginx is the direct Node answer', `${n1.status} ${served(n1)}`);
  expect(JSON.parse(n1.text).areas.length >= 500, 'a. the answer carries the 500 test areas');
  expect(await redis('EXISTS', KEY) === 1, 'a. Node filled the test Redis cache (pppoe:areas)');

  // (b) The area path on Rust: reads and all three writes.
  mode('area');
  const r1 = await via('GET', '/api/pppoe/areas');
  expect(r1.status === 200 && served(r1) === '3102', 'b. GET is served by Rust', `${r1.status} ${served(r1)}`);
  // the cache entry Node wrote is stale on purpose after the write below unless Rust deletes it (ADR 020)
  const created = await via('POST', '/api/pppoe/areas', area('Nginx uji satu'));
  expect(created.status === 200 && served(created) === '3102', 'b. POST goes to Rust', `${created.status} ${served(created)}`);
  expect(await rows('rust', `Nginx uji satu ${run}`) === 1 && await rows('node', `Nginx uji satu ${run}`) === 0, 'b. the row is in the Rust database only');
  expect(await redis('EXISTS', KEY) === 0, 'f. Rust deleted pppoe:areas after the write (ADR 020)');
  const afterWrite = await call(NODE, 'GET', '/api/pppoe/areas');
  // The two databases are separate copies here, so Node cannot see the row; what is proved is the key, not the data.
  expect(afterWrite.status === 200 && await redis('EXISTS', KEY) === 1, 'f. Node refilled the cache from the database after the delete');
  const id = JSON.parse(created.text).area?.id ?? JSON.parse(created.text).id;
  const put = await via('PUT', '/api/pppoe/areas', { id, name: 'Nginx uji satu b', description: 'x' });
  expect(put.status === 200 && served(put) === '3102', 'b. PUT goes to Rust', `${put.status} ${served(put)}`);
  const del = await via('DELETE', `/api/pppoe/areas?id=${id}`);
  expect(del.status === 200 && served(del) === '3102', 'b. DELETE goes to Rust', `${del.status} ${served(del)}`);
  const other = await via('GET', '/api/company/info');
  expect(other.status === 200 && served(other) === '3101', 'b. another path (company/info) still goes to Node', served(other));

  // (c) Rust is down.
  sh(RUST_STOP);
  sh('sleep 1');
  const g = await via('GET', '/api/pppoe/areas');
  expect(g.status === 200 && g.upstream.includes('3101') && g.upstream.includes('3102'), 'c. GET with Rust down: tried Rust, answered by Node', `${g.status} ${g.upstream}`);
  expect(JSON.parse(g.text).areas.length >= 500, 'c. that answer is the full list');
  const w = await via('POST', '/api/pppoe/areas', area('Nginx uji tanpa Rust'));
  expect(w.status === 502, 'c. POST with Rust down answers 502', `${w.status} ${served(w)}`);
  expect(await rows('node', `Nginx uji tanpa Rust ${run}`) === 0 && await rows('rust', `Nginx uji tanpa Rust ${run}`) === 0, 'c. the write reached neither database (it did not move to Node)');
  const wp = await via('PUT', '/api/pppoe/areas', { id: 'x', name: 'y' });
  const wd = await via('DELETE', '/api/pppoe/areas?id=x');
  expect(wp.status === 502 && wd.status === 502, 'c. PUT and DELETE with Rust down answer 502 too', `${wp.status} ${wd.status}`);

  // Negative control: the fallback group for writes. A POST to a dead Rust is then served by Node, which proves the
  // separate `rust_only` group is what keeps writes from moving, and that this check can see a write that moved.
  mode('area-unsafe');
  const moved = await via('POST', '/api/pppoe/areas', area('Nginx uji pindah'));
  expect(moved.status === 200 && served(moved).endsWith('3101') && await rows('node', `Nginx uji pindah ${run}`) === 1, 'control. with writes in the fallback group a POST DOES move to Node (this is what the config avoids)', `${moved.status} ${moved.upstream}`);
  await db.node.$executeRawUnsafe('DELETE FROM pppoe_areas WHERE name = ?', `Nginx uji pindah ${run}`);

  // (d) Rust back, cache cleared.
  mode('area');
  sh(RUST_START);
  for (let i = 0; i < 30; i++) { if ((await call(RUST, 'GET', '/api/pppoe/areas')).status === 200) break; sh('sleep 1'); }
  const back = await via('GET', '/api/pppoe/areas');
  expect(back.status === 200 && served(back) === '3102', 'd. Rust is back and serves the path again', `${back.status} ${served(back)}`);
  await call(NODE, 'GET', '/api/pppoe/areas'); // Node (a separate reader) may have filled the key while Rust was down
  expect(await redis('DEL', KEY) >= 0 && await redis('EXISTS', KEY) === 0, 'd. DEL pppoe:areas at the moment of switching back leaves no key');

  // (e) Rollback: remove the include and reload only this instance.
  mode('off');
  const rb = await via('GET', '/api/pppoe/areas');
  const direct = await call(NODE, 'GET', '/api/pppoe/areas');
  expect(rb.status === 200 && served(rb) === '3101' && rb.text === direct.text, 'e. after the rollback GET is the direct Node answer from Node', `${rb.status} ${served(rb)}`);
  const rbw = await via('POST', '/api/pppoe/areas', area('Nginx uji rollback'));
  expect(rbw.status === 200 && served(rbw) === '3101' && await rows('node', `Nginx uji rollback ${run}`) === 1, 'e. after the rollback POST goes to Node');
  expect(await redis('EXISTS', KEY) === 0, 'e. Node deleted pppoe:areas after its write (legacy behaviour)');
} finally {
  mode('off');
  await Promise.all(Object.values(db).map((p) => p.$disconnect()));
}
console.log(failures ? `${failures} check(s) failed` : 'all checks passed');
process.exit(failures ? 1 : 0);
