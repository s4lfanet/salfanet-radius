// Local stand-in for nginx during the transition: the same split the production
// config would use, so the web app can be tried with Rust serving the reads it
// has taken over. Loopback only; development use.
//
//   node dev-proxy.mjs                    everything goes to Node (the default)
//   RUST=on node dev-proxy.mjs            the 19 reads Rust has taken over go to Rust
//   RUST=on RUST_WRITES=on node …         and the 6 writes too (needs RUST=on as well)
//   PROXY_PORT sets the port (8080)
//
// Every API response carries `x-served-by: rust | node`.

import http from 'node:http';

const PORT = Number(process.env.PROXY_PORT || 8080);
const FRONTEND = 3000;
const NODE_API = 3001;
const RUST_API = 3002;
// Rust serves nothing unless it is switched on here.
const RUST_ON = process.env.RUST === 'on';
const RUST_WRITES_ON = RUST_ON && process.env.RUST_WRITES === 'on';

const RUST_PATHS = new Set([
  '/api/pppoe/areas', '/api/pppoe/profiles', '/api/pppoe/installers', '/api/pppoe/users',
  '/api/hotspot/profiles', '/api/network/routers', '/api/invoices', '/api/pppoe/users/online-status',
  '/api/notifications', '/api/manual-payments', '/api/admin/registrations', '/api/invoices/counts',
  '/api/dashboard/payment-activity', '/api/dashboard/stats', '/api/dashboard/analytics', '/api/dashboard/new-customers', '/api/dashboard/revenue-trend',
]);
// Static routes that share the prefix of the customer detail route. They stay
// on Node: anything else directly under /api/pppoe/users/ is a customer id.
// The list is every folder in backend/src/app/api/pppoe/users except [id].
const NODE_UNDER_USERS = new Set([
  'bulk', 'bulk-migrate-radius', 'bulk-status', 'bulk-sync-radius', 'bulk-update', 'check-isolation', 'export',
  'migrate-local-auth', 'send-notification', 'status', 'sync-audit', 'sync-check', 'sync-mikrotik',
]);

// Writes that Rust has taken over, by path.
const RUST_WRITES = {
  '/api/pppoe/areas': ['POST', 'PUT', 'DELETE'],
  '/api/notifications': ['PUT', 'DELETE'],
  '/api/pppoe/installers': ['POST'],
};

function route(method, path) {
  if (path.startsWith('/api/auth/')) return [FRONTEND, null];
  if (!path.startsWith('/api/')) return [FRONTEND, null];
  if (!RUST_ON) return [NODE_API, 'node'];
  if (RUST_WRITES_ON && RUST_WRITES[path]?.includes(method)) return [RUST_API, 'rust'];
  if (method === 'GET') {
    if (RUST_PATHS.has(path)) return [RUST_API, 'rust'];
    if (/^\/api\/admin\/users\/[^/]+\/permissions$/.test(path)) return [RUST_API, 'rust'];
    const id = path.match(/^\/api\/pppoe\/users\/([^/]+)$/)?.[1];
    if (id && !NODE_UNDER_USERS.has(id)) return [RUST_API, 'rust'];
  }
  return [NODE_API, 'node'];
}

http.createServer((request, response) => {
  const path = new URL(request.url, 'http://localhost').pathname;
  const [port, served] = route(request.method, path);
  const peer = request.socket.remoteAddress;
  const upstream = http.request(
    {
      host: '127.0.0.1', port, method: request.method, path: request.url,
      headers: { ...request.headers, 'x-real-ip': peer, 'x-forwarded-for': peer, 'x-forwarded-proto': 'http' },
    },
    (reply) => {
      response.writeHead(reply.statusCode, served ? { ...reply.headers, 'x-served-by': served } : reply.headers);
      reply.pipe(response);
      if (served) reply.on('end', () => console.log(`${served.padEnd(4)} ${reply.statusCode} ${request.method} ${path}`));
    },
  );
  upstream.on('error', (error) => {
    console.error(`:${port} ${error.code} ${request.method} ${path}`);
    if (!response.headersSent) response.writeHead(502, { 'content-type': 'text/plain' });
    response.end('upstream unavailable');
  });
  request.pipe(upstream);
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}  (reads on rust: ${RUST_ON}, writes on rust: ${RUST_WRITES_ON})`));
