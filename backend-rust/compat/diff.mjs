// Sends the same request to the legacy backend and to the Rust API, which must
// share the database made by generate.mjs, and fails on any difference.
//
//   COMPAT_FIXTURES=path.json node diff.mjs
//
// Numbers are compared as written ("7" and "7.0" differ), because Dart clients
// decode them into different types.

import { readFileSync } from 'node:fs';

const LEGACY = process.env.LEGACY_URL || 'http://127.0.0.1:3001';
const RUST = process.env.RUST_URL || 'http://127.0.0.1:3002';
const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));

const ENDPOINTS = ['/api/pppoe/areas', '/api/pppoe/profiles', '/api/hotspot/profiles', '/api/network/routers', '/api/pppoe/installers', '/api/invoices', '/api/pppoe/users', '/api/pppoe/users/cust_acct',
  '/api/pppoe/users/online-status', '/api/notifications', '/api/manual-payments', '/api/admin/registrations',
  '/api/invoices/counts?userIds=cust_1,cust_2,nobody', '/api/admin/users/finance/permissions',
  '/api/dashboard/payment-activity', '/api/dashboard/new-customers?month=2026-01', '/api/dashboard/revenue-trend',
  '/api/dashboard/stats', '/api/dashboard/analytics', '/api/company/info',
  '/api/public/areas', '/api/public/promo-banners', '/api/public/company',
  '/api/settings/company', '/api/permissions/role-templates'];
// Query strings, compared as super admin and as a role-template user.
const VARIANTS = [
  ...['type=revenue', 'type=users', 'type=hotspot', 'type=sessions', 'type=financial', 'type=bogus', 'type='].map((q) => `/api/dashboard/analytics?${q}`),
  ...['', '?month=2026-01', '?month=2026-02', '?month=2025-12', '?month=2026-13', '?month=2026-00', '?month=bad', '?month=2099-05'].map((q) => `/api/dashboard/stats${q}`),
  ...['limit=1', 'limit=0', 'limit=abc', 'unreadOnly=true', 'unreadOnly=1', 'type=payment_received', 'type=none', 'since=2026-01-02T03:04:05.678Z', 'since=2026-01-03', 'since=bogus'].map((q) => `/api/notifications?${q}`),
  ...['status=ALL', 'status=PENDING', 'status=APPROVED', 'status=REJECTED', 'status=bogus', 'userId=cust_2', 'month=2026-01', 'month=2026-02', 'month=x'].map((q) => `/api/manual-payments?${q}`),
  ...['status=all', 'status=PENDING', 'status=bogus', 'search=Calon+2', 'search=a_b', 'search=%25', 'search=6287'].map((q) => `/api/admin/registrations?${q}`),
  ...['', '?userIds=', '?userIds=,,', '?userIds=cust_3', '?userIds=nobody'].map((q) => `/api/invoices/counts${q}`),
  ...['super', 'viewer', 'reader_customers', 'finance_custom', 'disabled', 'nobody', 'undefined', 'null'].map((id) => `/api/admin/users/${id}/permissions`),
  ...['usernames=user1,acct-online', 'usernames=cust-online', 'usernames=stopped-one', 'usernames=nobody', 'usernames=+user1+,,', 'usernames='].map((q) => `/api/pppoe/users/online-status?${q}`),
  ...['limit=2', 'limit=0', 'limit=999', 'limit=abc', 'limit=-4'].map((q) => `/api/dashboard/payment-activity?${q}`),
  ...['', '?month=2026-02', '?month=2026-13', '?month=2025-01', '?month=bad'].map((q) => `/api/dashboard/new-customers${q}`),
  ...['days=7', 'days=90', 'days=30', 'days=15', 'days=7.0', 'days=abc'].map((q) => `/api/dashboard/revenue-trend?${q}`),
  ...['cust_1', 'cust_2', 'cust_3', 'cust_4', 'cust_live', 'cust_dead', 'cust_stop', 'cust_pending', 'nobody'].map((id) => `/api/pppoe/users/${id}`),
  ...[
    'search=user', 'search=cust-online', 'search=75', 'search=_', 'search=%25',
    'status=stop', 'status=active', 'status=isolated', 'status=pending_approval', 'status=',
    'profileId=plan_full', 'routerId=nas_2', 'areaId=area_b', 'installerId=none', 'installerId=ins_off',
    'limit=2&page=2', 'limit=0', 'limit=abc', 'page=abc', 'page=-3', 'limit=-1', 'limit=9999', 'page=50',
    'sortBy=username&sortOrder=asc', 'sortBy=name', 'sortBy=customerId&sortOrder=asc', 'sortBy=bogus&sortOrder=up',
  ].map((q) => `/api/pppoe/users?${q}`),
  ...['active=1', 'active=0'].map((q) => `/api/pppoe/installers?${q}`),
  ...[
    'limit=2&page=2', 'limit=3abc', 'limit=0', 'page=0', 'page=abc', 'page=99', 'limit=&page=',
    'status=PAID', 'status=PENDING', 'status=UNPAID', 'status=OVERDUE', 'status=CANCELLED', 'status=all', 'status=bogus',
    'month=2026-01', 'month=2026-02', 'month=2026-02&status=PAID', 'month=2026-03', 'month=2026-13', 'month=26-1',
    'startDate=2026-01-02&endDate=2026-01-04', 'startDate=2026-01-02', 'startDate=bad&endDate=bad',
    'userId=cust_1', 'userId=nobody',
    'search=user', 'search=USER+1', 'search=+++', 'search=%25', 'search=_', 'search=%5C', 'search=anton', 'search=lepas', 'search=INV-202601-3',
    'installerId=none', 'installerId=ins_andi', 'installerId=all', 'installerId=ins_andi&status=PAID', 'installerId=none&search=Tanpa',
    'groupBy=installer', 'groupBy=installer&status=UNPAID', 'groupBy=installer&installerId=none', 'groupBy=installer&limit=3&page=2',
  ].map((q) => `/api/invoices?${q}`),
];
const HEADERS = ['cache-control', 'access-control-allow-origin', 'access-control-allow-methods', 'access-control-allow-headers', 'access-control-allow-credentials'];
const ACTORS = ['anonymous', 'super', 'finance', 'viewer', 'reader_customers', 'reader_hotspot', 'reader_routers', 'reader_vouchers'];

// Numbers are compared as written. Keys are NOT sorted: the order of keys is
// part of the contract (a client may read an object by position, and the text
// is what the user sees), so a different order is a difference.
const canonical = (text) => JSON.parse(text, (_, value, context) => (typeof value === 'number' ? `number:${context.source}` : value));

// "online" and "permissions" are used as sets; "timestamp" is the time of the call.
const normalise = (url, body) => {
  if (url.includes('/online-status') && body.online) {
    body.online.sort();
    delete body.timestamp;
  }
  if (url.endsWith('/permissions') && body.permissions) body.permissions.sort();
  return body;
};

const call = async (base, url, actor) => {
  const token = fixtures.tokens.admin[actor];
  const response = await fetch(base + url, {
    headers: token ? { cookie: `next-auth.session-token=${token}` } : {},
    signal: AbortSignal.timeout(120_000),
  });
  const text = await response.text();
  return {
    status: response.status,
    type: response.headers.get('content-type')?.split(';')[0],
    headers: Object.fromEntries(HEADERS.map((h) => [h, response.headers.get(h)])),
    body: normalise(url, canonical(text)),
  };
};

// The legacy backend writes missing permission definitions on its first
// permission check, so it is always asked first.
let failures = 0;
let requests = 0;
const matrix = {};
const compare = async (url, actor) => {
  requests++;
  const legacy = await call(LEGACY, url, actor);
  const rust = await call(RUST, url, actor);
  for (const part of ['status', 'type', 'headers', 'body']) {
    const [a, b] = [JSON.stringify(legacy[part]), JSON.stringify(rust[part])];
    if (a !== b) {
      failures++;
      const at = [...a].findIndex((c, i) => c !== b[i]);
      console.log(`DIFF ${url} as ${actor} [${part}]\n  legacy: …${a.slice(Math.max(0, at - 60), at + 120)}\n  rust:   …${b.slice(Math.max(0, at - 60), at + 120)}`);
    }
  }
  return legacy;
};
for (const url of ENDPOINTS) {
  for (const actor of ACTORS) {
    const legacy = await compare(url, actor);
    (matrix[url] ||= []).push(`${actor}=${legacy.status}`);
  }
}
const outcomes = {};
for (const url of VARIANTS) {
  for (const actor of ['super', 'finance']) {
    const legacy = await compare(url, actor);
    outcomes[legacy.status] = (outcomes[legacy.status] || 0) + 1;
  }
}
for (const [url, row] of Object.entries(matrix)) console.log(url, row.join(' '));
console.log('query variants by legacy status:', JSON.stringify(outcomes));
console.log(failures ? `${failures} difference(s) in ${requests} requests` : `no differences in ${requests} requests`);
process.exit(failures ? 1 : 0);
