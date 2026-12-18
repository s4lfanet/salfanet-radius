// Shows where the order of keys differs between the two backends, per endpoint,
// at the first object where it does. Values are not compared.
import { readFileSync } from 'node:fs';
const f = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
const L = process.env.LEGACY_URL || 'http://127.0.0.1:3101';
const R = process.env.RUST_URL || 'http://127.0.0.1:3102';
const urls = process.argv.slice(2);
const get = async (base, url, actor = 'super') => JSON.parse(await (await fetch(base + url, { headers: { cookie: `next-auth.session-token=${f.tokens.admin[actor]}` } })).text());
const walk = (a, b, path, out) => {
  if (Array.isArray(a) && Array.isArray(b)) { for (let i = 0; i < Math.min(a.length, b.length, 3); i++) walk(a[i], b[i], `${path}[${i}]`, out); return; }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const [ka, kb] = [Object.keys(a), Object.keys(b)];
    if (JSON.stringify(ka) !== JSON.stringify(kb)) { out.push(`${path || '.'}\n    legacy: ${ka.join(',')}\n    rust:   ${kb.join(',')}`); return; }
    for (const k of ka) walk(a[k], b[k], `${path}.${k}`, out);
  }
};
for (const url of urls) {
  const out = [];
  walk(await get(L, url), await get(R, url), '', out);
  console.log(`${url}: ${out.length ? '' : 'same order'}`);
  for (const line of out) console.log('  ' + line);
}
