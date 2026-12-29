/** Dijalankan updater setelah db push. Run: npx tsx prisma/seeds/fix-profile-limits.ts */
import { PrismaClient } from '@prisma/client';
import { migrateProfileLimits } from '../../src/server/services/mikrotik/limit-migration';

const prisma = new PrismaClient();

migrateProfileLimits(prisma)
  .catch((e) => {
    console.error('Profile limit migration failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
