import { PrismaClient } from '@prisma/client';

import { syncIsolationTemplateDefaults } from './isolation-template-defaults';

const prisma = new PrismaClient();

export async function seedIsolationTemplates() {
  console.log('🌱 Seeding isolation templates...');

  // Create or upgrade the built-in templates (admin-edited ones are kept).
  await syncIsolationTemplateDefaults(prisma);

  // Update company to use default templates
  await prisma.company.updateMany({
    where: {
      OR: [
        { isolationWhatsappTemplateId: null },
        { isolationEmailTemplateId: null },
        { isolationHtmlTemplateId: null }
      ]
    },
    data: {
      isolationWhatsappTemplateId: 'isolation-wa-default',
      isolationEmailTemplateId: 'isolation-email-default',
      isolationHtmlTemplateId: 'isolation-html-default'
    }
  });

  console.log('✅ Isolation templates seeded successfully!');
}

// Run if called directly
if (require.main === module) {
  seedIsolationTemplates()
    .catch((e) => {
      console.error('❌ Error seeding isolation templates:', e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
