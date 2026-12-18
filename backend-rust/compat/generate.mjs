// Seeds a disposable database through Prisma, issues credentials the way the
// legacy backend does, and records what the legacy permission code answers.
// The Rust tests then have to reach the same verdicts.
//
//   DATABASE_URL=mysql://user:pass@127.0.0.1:3307/any COMPAT_FIXTURES=path.json node generate.mjs
//
// Every run creates a new database (salfanet_compat_<time>) on that server and
// never resets or deletes an existing one. Drop old ones by hand when wanted.

import './guard.mjs';
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { seedCatalog } from './seed-catalog.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, '../..');
const work = path.join(here, 'generated');
const { DATABASE_URL, COMPAT_FIXTURES } = process.env;

if (!DATABASE_URL) throw new Error('DATABASE_URL (a development database server) is required');
if (!COMPAT_FIXTURES) throw new Error('COMPAT_FIXTURES (output file) is required');
const url = new URL(DATABASE_URL);
if (!['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname)) {
  throw new Error('Refusing to run against a database that is not on this machine');
}
// COMPAT_DATABASE names an existing empty database (staging: rs_node); by default a new one is created.
const database = process.env.COMPAT_DATABASE || `salfanet_compat_${Date.now()}`;
if (!/^[A-Za-z0-9_]+$/.test(database)) throw new Error('COMPAT_DATABASE may only contain letters, digits and underscores');
url.pathname = `/${database}`;
process.env.DATABASE_URL = url.href;

mkdirSync(work, { recursive: true });
copyFileSync(path.join(repo, 'backend/prisma/schema.prisma'), path.join(work, 'schema.prisma'));
execSync('npx prisma db push --skip-generate --schema=generated/schema.prisma', { cwd: here, stdio: ['ignore', 'ignore', 'inherit'] });
execSync('npx prisma generate --schema=generated/schema.prisma', { cwd: here, stdio: 'ignore' });

const { PrismaClient } = await import('@prisma/client');
const { encode } = await import('next-auth/jwt');
const { SignJWT } = await import('jose');
const prisma = new PrismaClient();

// Run the real permissions.ts, with only its Next.js-specific imports replaced.
writeFileSync(path.join(work, 'client.mjs'), "import { PrismaClient } from '@prisma/client';\nexport const prisma = new PrismaClient();\n");
const source = readFileSync(path.join(repo, 'backend/src/server/auth/permissions.ts'), 'utf8')
  .replace(/^import 'server-only'.*$/m, '')
  .replace(/^import \{ AdminRole \} from '@prisma\/client';.*$/m, "import type { AdminRole } from '@prisma/client';")
  .replace("'@/server/db/client'", "'./client.mjs'")
  .replace(/^import \{ ensurePermissionsSynced \}.*$/m, 'const ensurePermissionsSynced = async () => {};');
writeFileSync(path.join(work, 'permissions.ts'), source);
const legacy = await import(pathToFileURL(path.join(work, 'permissions.ts')).href);
const legacyClient = await import(pathToFileURL(path.join(work, 'client.mjs')).href);

const secrets = {
  nextauth: randomBytes(32).toString('base64'),
  portal: randomBytes(32).toString('base64'),
  agent: randomBytes(32).toString('base64'),
};
const now = new Date();
const hours = (n) => new Date(now.getTime() + n * 3_600_000);

const perm = (key, isActive = true) => ({ id: `p_${key}`, key, name: key, category: 'TEST', isActive });
await prisma.permission.createMany({ data: [perm('users.view'), perm('users.edit'), perm('invoices.view'), perm('network.view'), perm('retired.view', false)] });
await prisma.rolePermission.createMany({
  data: [['FINANCE', 'invoices.view'], ['FINANCE', 'users.view'], ['FINANCE', 'retired.view']]
    .map(([role, key]) => ({ id: `rp_${role}_${key}`, role, permissionId: `p_${key}` })),
});

const admin = (id, role, extra = {}) => ({ id, username: id, password: 'unused', name: `Name ${id}`, role, ...extra });
await prisma.adminUser.createMany({
  data: [
    admin('super', 'SUPER_ADMIN'),
    admin('finance', 'FINANCE'),
    admin('finance_custom', 'FINANCE'),
    admin('finance_retired_only', 'FINANCE'),
    admin('viewer', 'VIEWER'),
    admin('disabled', 'SUPER_ADMIN', { isActive: false }),
    admin('legacy_tech', 'TECHNICIAN'),
    admin('collector', 'COLLECTOR'),
    admin('ex_collector', 'FINANCE'),
  ],
});
await prisma.userPermission.createMany({
  data: [['finance_custom', 'network.view'], ['finance_retired_only', 'retired.view']]
    .map(([userId, key]) => ({ id: `up_${userId}_${key}`, userId, permissionId: `p_${key}` })),
});
await prisma.technician.createMany({
  data: [
    { id: 'tech', name: 'Tech', phoneNumber: '628100000001' },
    { id: 'tech_off', name: 'Off', phoneNumber: '628100000002', isActive: false },
  ],
});
await prisma.agent.createMany({
  data: [
    { id: 'agent', name: 'Agent', phone: '628200000001', sessionVersion: 3 },
    { id: 'agent_off', name: 'Off', phone: '628200000002', isActive: false },
  ],
});
// customer_sessions expiry is written by Prisma in UTC. The one-hour margin is
// smaller than the server's UTC offset, so a local-time comparison would fail.
await prisma.customerSession.createMany({
  data: [
    { userId: 'customer_ok', phone: '628300000001', token: 'tok_valid', expiresAt: hours(1), verified: true },
    { userId: 'customer_old', phone: '628300000002', token: 'tok_expired', expiresAt: hours(-1), verified: true },
  ],
});
// Every field the public company endpoint returns is filled, with awkward values: a JSON column whose keys are not in
// alphabetical order and whose numbers are written as JavaScript would not, text with accents, emoji and line breaks.
await prisma.company.create({
  data: {
    id: 'co', name: 'Test Émile ✓', email: 'test@example.invalid', phone: '0', address: '-', createdAt: now,
    logo: '/uploads/logo.png', adminPhone: '628111', baseUrl: 'https://isp.example.invalid', timezone: 'Asia/Jakarta',
    poweredBy: 'SALFANET RADIUS',
    footerAdmin: 'Footer admin\nbaris 2', footerCustomer: '© 2026 “kutip” 🙂', footerTechnician: '', footerAgent: null,
    isolationMessage: 'Silakan bayar\ttagihan',
    bankAccounts: [
      { bankName: 'BCA', accountNumber: '0123456789', accountName: 'PT Contoh', priority: 1.0, balance: 12345678901234567, ratio: 0.1, tags: ['a', null, true] },
      { zeta: 1, alpha: { y: 2, x: 1 } },
    ],
  },
});

const session = (id, maxAge = 3600, secret = secrets.nextauth) =>
  encode({ token: { id, username: id, name: `Name ${id}`, role: 'SUPER_ADMIN' }, secret, maxAge });
const hs256 = (payload, secret, exp = '7d') =>
  new SignJWT(payload).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime(exp).sign(new TextEncoder().encode(secret));
// Rows for the read endpoints compared by diff.mjs.
const readers = await seedCatalog(prisma);

const past = Math.floor(now.getTime() / 1000) - 60;

const tokens = {
  admin: Object.fromEntries(await Promise.all(
    ['super', 'finance', 'finance_custom', 'finance_retired_only', 'viewer', 'disabled', 'ghost', ...readers].map(async (id) => [id, await session(id)]),
  )),
  adminExpired: await session('super', -60),
  adminWrongSecret: await session('super', 3600, randomBytes(32).toString('base64')),
  technician: await hs256({ id: 'tech', role: 'technician' }, secrets.portal),
  technicianLegacy: await hs256({ id: 'legacy_tech', role: 'technician', type: 'admin_user' }, secrets.portal),
  technicianDisabled: await hs256({ id: 'tech_off', role: 'technician' }, secrets.portal),
  technicianExpired: await hs256({ id: 'tech', role: 'technician' }, secrets.portal, past),
  collector: await hs256({ id: 'collector', role: 'collector', type: 'admin_user' }, secrets.portal),
  collectorRoleChanged: await hs256({ id: 'ex_collector', role: 'collector', type: 'admin_user' }, secrets.portal),
  agent: await hs256({ agentId: 'agent', phone: '628200000001', sessionVersion: 3 }, secrets.agent),
  agentRevoked: await hs256({ agentId: 'agent', phone: '628200000001', sessionVersion: 2 }, secrets.agent),
  agentDisabled: await hs256({ agentId: 'agent_off', phone: '628200000002', sessionVersion: 0 }, secrets.agent),
};

const permissions = {};
for (const id of ['super', 'finance', 'finance_custom', 'finance_retired_only', 'viewer']) {
  permissions[id] = (await legacy.getUserPermissions(id)).sort();
}

const [clock] = await prisma.$queryRawUnsafe('SELECT @@session.time_zone AS tz, @@session.sql_mode AS mode');
const written = await prisma.company.findFirstOrThrow({ select: { createdAt: true } });

writeFileSync(COMPAT_FIXTURES, JSON.stringify({
  database, secrets, tokens, permissions,
  prismaSession: { timeZone: clock.tz, sqlMode: clock.mode },
  prismaWrittenUtc: written.createdAt.toISOString(),
}));
await prisma.$disconnect();
await legacyClient.prisma.$disconnect();
console.log('fixtures written');
