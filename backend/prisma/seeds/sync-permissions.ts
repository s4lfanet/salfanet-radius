/**
 * Adds permissions that are in permissions.ts but not yet in the database, and
 * links them to the roles whose template lists them. Safe to run on every
 * update:
 *   - it never deletes anything and never touches a permission that already
 *     exists, so changes an admin made to role permissions are kept;
 *   - the full seed (seeds/permissions.ts) rewrites every role template and is
 *     meant for a fresh install only.
 *
 * Run: npx tsx prisma/seeds/sync-permissions.ts
 */
import { PrismaClient, AdminRole } from '@prisma/client';
import { PERMISSIONS, ROLE_TEMPLATES } from './permissions';

const prisma = new PrismaClient();

async function main() {
  const existing = new Set((await prisma.permission.findMany({ select: { key: true } })).map((p) => p.key));
  const missing = PERMISSIONS.filter((p) => !existing.has(p.key));

  if (missing.length === 0) {
    console.log('Permissions already up to date');
    return;
  }

  for (const perm of missing) {
    const created = await prisma.permission.create({
      data: {
        id: crypto.randomUUID(),
        key: perm.key,
        name: perm.name,
        description: perm.description,
        category: perm.category,
        isActive: true,
      },
    });

    for (const [role, keys] of Object.entries(ROLE_TEMPLATES)) {
      if (!keys.includes(perm.key)) continue;
      await prisma.rolePermission.upsert({
        where: { role_permissionId: { role: role as AdminRole, permissionId: created.id } },
        update: {},
        create: { id: crypto.randomUUID(), role: role as AdminRole, permissionId: created.id },
      });
    }
    console.log(`Added permission ${perm.key}`);
  }
}

main()
  .catch((e) => {
    console.error('Permission sync failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
