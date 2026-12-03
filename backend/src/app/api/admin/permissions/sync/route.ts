import { NextResponse } from 'next/server';
import { AdminRole } from '@prisma/client';
import { prisma } from '@/server/db/client';
import { checkAuth } from '@/server/middleware/api-auth';
import { isSuperAdmin } from '@/server/auth/permissions';
import { PERMISSIONS, ROLE_TEMPLATES } from '../../../../../../prisma/seeds/permissions';

export const dynamic = 'force-dynamic';

/**
 * POST /api/admin/permissions/sync - SUPER_ADMIN only.
 *
 * Same as prisma/seeds/sync-permissions.ts, run from the web app:
 *  1. adds permissions that are in the code but not in the database;
 *  2. links the KEPEGAWAIAN permissions to the roles whose template lists them;
 *  3. gives those KEPEGAWAIAN permissions to users who have custom permissions
 *     (their custom list replaces the role template, so new permissions never
 *     reach them otherwise), following their role's template.
 * Nothing is deleted and permissions outside KEPEGAWAIAN are not touched.
 */
export async function POST() {
  const auth = await checkAuth();
  if (!auth.authorized) return auth.response;
  if (!(await isSuperAdmin(auth.userId))) {
    return NextResponse.json({ success: false, error: 'Hanya SUPER_ADMIN' }, { status: 403 });
  }

  try {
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

    const kepKeys = PERMISSIONS.filter((p) => p.category === 'KEPEGAWAIAN').map((p) => p.key);
    let roleLinks = 0;
    for (const [role, keys] of Object.entries(ROLE_TEMPLATES)) {
      for (const key of keys.filter((k) => kepKeys.includes(k))) {
        const permissionId = idByKey.get(key);
        if (!permissionId) continue;
        const r = await prisma.rolePermission.upsert({
          where: { role_permissionId: { role: role as AdminRole, permissionId } },
          update: {},
          create: { id: crypto.randomUUID(), role: role as AdminRole, permissionId },
        });
        if (r) roleLinks++;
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
      for (const key of template.filter((k) => kepKeys.includes(k))) {
        const permissionId = idByKey.get(key);
        if (!permissionId || have.has(permissionId)) continue;
        await prisma.userPermission.create({
          data: { id: crypto.randomUUID(), userId: u.id, permissionId },
        });
        userLinks++;
      }
    }

    return NextResponse.json({ success: true, created, userLinks });
  } catch (error) {
    console.error('Sync permissions error:', error);
    return NextResponse.json({ success: false, error: 'Gagal sinkronisasi izin' }, { status: 500 });
  }
}
