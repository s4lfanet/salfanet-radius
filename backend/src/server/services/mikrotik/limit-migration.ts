import type { PrismaClient } from '@prisma/client';
import { mikrotikRate, swapPairs } from './speed-order';

/**
 * Sekali jalan per paket (ditandai limitVersion / speedOrder), aman diulang.
 * Jumlah perangkat tidak berubah: centang Shared User disamakan dengan yang
 * benar-benar berlaku di RADIUS.
 */
export async function migrateProfileLimits(prisma: PrismaClient, log: (line: string) => void = console.log) {
  for (const p of await prisma.pppoeProfile.findMany({ where: { limitVersion: null } })) {
    const restricted = await prisma.radgroupcheck.findFirst({ where: { groupname: p.groupName, attribute: 'Simultaneous-Use' } });
    const data: { limitVersion: number; sharedUser: boolean; rateLimit?: string } = { limitVersion: 1, sharedUser: !restricted };

    const main = p.rateLimit?.trim().split(/\s+/)[0];
    if (p.rateLimit && p.downloadSpeed !== p.uploadSpeed && main === `${p.downloadSpeed}M/${p.uploadSpeed}M`) {
      data.rateLimit = swapPairs(p.rateLimit);
    }
    const correct = mikrotikRate(p.downloadSpeed, p.uploadSpeed);
    const wrong = `${p.downloadSpeed}M/${p.uploadSpeed}M`;
    if (p.downloadSpeed !== p.uploadSpeed) {
      await prisma.radgroupreply.updateMany({
        where: { groupname: p.groupName, attribute: 'Mikrotik-Rate-Limit', value: { in: [wrong, ...(p.rateLimit && data.rateLimit ? [p.rateLimit] : [])] } },
        data: { value: data.rateLimit ?? correct },
      });
    }
    await prisma.pppoeProfile.update({ where: { id: p.id }, data });
    if (data.rateLimit) log(`PPPoE "${p.name}": rate limit ${p.rateLimit} menjadi ${data.rateLimit}`);
  }

  for (const h of await prisma.hotspotProfile.findMany({ where: { speedOrder: null } })) {
    const speed = swapPairs(h.speed);
    if (speed !== h.speed) {
      await prisma.radgroupreply.updateMany({ where: { attribute: 'Mikrotik-Rate-Limit', value: h.speed, groupname: { startsWith: 'hotspot-' } }, data: { value: speed } });
      log(`Hotspot "${h.name}": kecepatan ${h.speed} menjadi ${speed}`);
    }
    await prisma.hotspotProfile.update({ where: { id: h.id }, data: { speed, speedOrder: 1 } });
  }
}
