import { PrismaClient } from '@prisma/client';
import { syncIsolationTemplateDefaults } from './isolation-template-defaults';

// Run on every update (deploy.sh): adds/upgrades the built-in isolation
// templates without overwriting templates an admin has edited.
const prisma = new PrismaClient();
syncIsolationTemplateDefaults(prisma)
  .catch((e) => { console.error('[isolation-templates] sync failed:', e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
