// Logs in to the local demo the way the web page does, then calls the API
// through the proxy and shows who answered. Local use only.
//
//   node demo-check.mjs           (PROXY_URL defaults to http://localhost:8080)

const BASE = process.env.PROXY_URL || 'http://localhost:8080';
const USER = process.env.DEMO_USER || 'superadmin';
const PASSWORD = process.env.DEMO_PASSWORD || 'admin123';

const jar = new Map();
const call = async (path, init = {}) => {
  const response = await fetch(BASE + path, {
    ...init,
    redirect: 'manual',
    headers: { ...(init.headers ?? {}), cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
    signal: AbortSignal.timeout(90_000),
  });
  for (const line of response.headers.getSetCookie()) {
    const [pair] = line.split(';');
    const at = pair.indexOf('=');
    jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
  return response;
};

const { csrfToken } = await (await call('/api/auth/csrf')).json();
await call('/api/auth/callback/credentials', {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ csrfToken, username: USER, password: PASSWORD, json: 'true' }),
});
const session = await (await call('/api/auth/session')).json();
console.log('login:', session.user ? `${session.user.username} (${session.user.role})` : 'GAGAL');
if (!session.user) process.exit(1);

const summary = {
  '/api/pppoe/users?limit=10': (b) => `${b.total} pelanggan, online: ${b.users.filter((u) => u.isOnline).map((u) => u.username).join(', ') || '-'}`,
  '/api/invoices': (b) => `${b.total} tagihan, belum bayar ${b.stats.unpaid}`,
  '/api/notifications': (b) => `${b.notifications.length} notifikasi, belum dibaca ${b.unreadCount}`,
  '/api/admin/registrations': (b) => `${b.stats.total} pendaftar, menunggu ${b.stats.pending}`,
  '/api/manual-payments': (b) => `${b.data.length} bukti transfer`,
  '/api/pppoe/users/online-status': (b) => `online ${b.onlineCount} dari ${b.total}`,
  '/api/dashboard/payment-activity': (b) => `${b.activities.length} pembayaran terakhir`,
  '/api/dashboard/new-customers': (b) => `${b.count} pelanggan baru bulan ini`,
  '/api/dashboard/revenue-trend?days=30': (b) => `pemasukan ${b.totals.income}, pengeluaran ${b.totals.expense}`,
};
const paths = [
  ...Object.keys(summary), '/api/pppoe/areas', '/api/pppoe/profiles', '/api/pppoe/installers', '/api/hotspot/profiles', '/api/network/routers',
  `/api/admin/users/${session.user.id}/permissions`, '/api/pppoe/users/demo_cust_1',
  // These stay on Node.
  '/api/dashboard/stats', '/api/company', '/api/pppoe/users/export?format=excel',
];
let failed = 0;
for (const path of paths) {
  const started = Date.now();
  const response = await call(path);
  const text = await response.text();
  let note = '';
  try {
    note = summary[path]?.(JSON.parse(text)) ?? '';
  } catch {
    note = 'isi tidak terbaca';
  }
  if (response.status !== 200) failed++;
  const label = path.length > 44 ? `${path.slice(0, 43)}…` : path;
  console.log(`${label.padEnd(45)} ${response.status} ${String(response.headers.get('x-served-by')).padEnd(5)} ${((Date.now() - started) / 1000).toFixed(1).padStart(4)}s  ${note}`);
}
console.log(failed ? `${failed} permintaan gagal` : 'semua permintaan berhasil');
process.exit(failed ? 1 : 0);
