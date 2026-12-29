import 'server-only';
import { AdminRole } from '@prisma/client';
import { prisma } from '@/server/db/client';
import { PERMISSIONS, ROLE_TEMPLATES } from '../../../prisma/seeds/permissions';

/**
 * Brings the permission tables in line with prisma/seeds/permissions.ts:
 *  1. adds permissions that are in the code but not in the database;
 *  2. links KEPEGAWAIAN and INVENTORY permissions to the roles whose template lists them;
 *  3. gives the same permissions to users with custom permissions, following
 *     their role template (a custom list replaces the role template, so new
 *     permissions would never reach them otherwise).
 * Never deletes anything; permissions outside those categories are not touched.
 */
export async function syncPermissions(): Promise<{ created: number; userLinks: number }> {
  const existing = await prisma.permission.findMany({ select: { id: true, key: true } });
  const idByKey = new Map(existing.map((p) => [p.key, p.id]));
  let created = 0;

  for (const perm of PERMISSIONS) {
    if (idByKey.has(perm.key)) continue;
    const row = await prisma.permission.create({
      data: { id: crypto.randomUUID(), key: perm.key, name: perm.name, description: perm.description, category: perm.category, isActive: true },
    });
    idByKey.set(perm.key, row.id);
    created++;
  }

  // Kategori yang ditambahkan setelah seed awal harus disambungkan ke role di sini.
  const syncedCategories = ['KEPEGAWAIAN', 'INVENTORY', 'PPOB'];
  const syncedKeys = PERMISSIONS.filter((p) => syncedCategories.includes(p.category)).map((p) => p.key);

  for (const [role, keys] of Object.entries(ROLE_TEMPLATES)) {
    for (const key of keys.filter((k) => syncedKeys.includes(k))) {
      const permissionId = idByKey.get(key);
      if (!permissionId) continue;
      await prisma.rolePermission.upsert({
        where: { role_permissionId: { role: role as AdminRole, permissionId } },
        update: {},
        create: { id: crypto.randomUUID(), role: role as AdminRole, permissionId },
      });
    }
  }

  const customUsers = await prisma.adminUser.findMany({
    where: { userPermissions: { some: {} } },
    select: { id: true, role: true, userPermissions: { select: { permissionId: true } } },
  });
  let userLinks = 0;
  for (const u of customUsers) {
    const have = new Set(u.userPermissions.map((x) => x.permissionId));
    const template = ROLE_TEMPLATES[u.role as keyof typeof ROLE_TEMPLATES] ?? [];
    for (const key of template.filter((k) => syncedKeys.includes(k))) {
      const permissionId = idByKey.get(key);
      if (!permissionId || have.has(permissionId)) continue;
      await prisma.userPermission.create({ data: { id: crypto.randomUUID(), userId: u.id, permissionId } });
      userLinks++;
    }
  }

  return { created, userLinks };
}

// Runs once per server process, the first time any user's permissions are read,
// so every install heals itself after an update, whichever way it was updated.
let syncOnce: Promise<void> | null = null;
export function ensurePermissionsSynced(): Promise<void> {
  if (!syncOnce) {
    syncOnce = syncPermissions()
      .then((r) => {
        if (r.created || r.userLinks) console.log(`[permissions] synced: ${r.created} new, ${r.userLinks} user links`);
      })
      .catch((e) => {
        console.error('[permissions] auto-sync failed, will retry:', e);
        syncOnce = null;
      });
  }
  return syncOnce;
}
