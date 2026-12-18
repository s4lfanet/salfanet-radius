// The legacy backend writes the full permission catalogue into its database
// on the first permission check. With two database copies the Rust one never
// sees that, so this makes one legacy call and copies the two permission
// tables across. In production both share a database and need none of this.
//
//   DATABASE_URL=… COMPAT_FIXTURES=path.json node prime.mjs

import './guard.mjs';
import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';

const fixtures = JSON.parse(readFileSync(process.env.COMPAT_FIXTURES, 'utf8'));
if (!fixtures.rustDatabase) throw new Error('run clone.mjs first');
const legacy = process.env.LEGACY_URL || 'http://127.0.0.1:3101';

// The legacy backend writes the permission catalogue, and each role's defaults,
// when it first checks them, so the checks that matter are made before copying.
for (const path of ['/api/pppoe/areas', '/api/admin/users/finance/permissions', '/api/invoices', '/api/dashboard/stats', '/api/notifications']) {
  const response = await fetch(legacy + path, { headers: { cookie: `next-auth.session-token=${fixtures.tokens.admin.super}` } });
  if (response.status !== 200) throw new Error(`legacy answered ${response.status} for ${path}`);
}

const url = new URL(process.env.DATABASE_URL);
url.pathname = `/${fixtures.database}`;
const prisma = new PrismaClient({ datasourceUrl: url.href });
await prisma.$transaction(async (tx) => {
  await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
  for (const table of ['user_permissions', 'role_permissions', 'permissions']) {
    await tx.$executeRawUnsafe(`DELETE FROM \`${fixtures.rustDatabase}\`.\`${table}\``);
  }
  for (const table of ['permissions', 'role_permissions', 'user_permissions']) {
    await tx.$executeRawUnsafe(`INSERT INTO \`${fixtures.rustDatabase}\`.\`${table}\` SELECT * FROM \`${fixtures.database}\`.\`${table}\``);
  }
  await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
}, { timeout: 60_000 });
const [{ n }] = await prisma.$queryRawUnsafe('SELECT COUNT(*) AS n FROM permissions');
console.log(`permission catalogue copied: ${n} definitions`);
await prisma.$disconnect();
