import 'server-only';
import crypto from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '@/server/db/client';
import { notifyAdmins } from '@/server/services/notifications/event-notices.service';
import { notifyOnuAreaTechnicians } from './incident.service';

const KEEP_DAYS = 14;
const BASELINE_DAYS = 7;
/** The last 2 hours stay out of the baseline so a fall in progress does not drag it down. */
const BASELINE_GAP_HOURS = 2;
const MIN_HOURS = 24;
const MIN_DROP_DB = 4;
const MAD_MULT = 4;

const hourStart = (d: Date) => new Date(Math.floor(d.getTime() / 3_600_000) * 3_600_000);

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Adds this poll's RX of each online ONU to its hourly bucket. Called after every OLT poll. */
export async function recordRxSamples(oltId: string): Promise<void> {
  const onus = await prisma.oltOnuStatus.findMany({
    where: { oltId, status: 'online', rxPower: { not: null } },
    select: { id: true, rxPower: true },
  });
  const hour = hourStart(new Date());
  for (let i = 0; i < onus.length; i += 200) {
    const chunk = onus.slice(i, i + 200).filter((o) => typeof o.rxPower === 'number' && o.rxPower < 0 && o.rxPower > -60);
    if (chunk.length === 0) continue;
    const rows = chunk.map((o) => Prisma.sql`(${crypto.randomUUID()}, ${o.id}, ${hour}, ${o.rxPower}, 1, ${o.rxPower}, ${o.rxPower})`);
    await prisma.$executeRaw`
      INSERT INTO olt_onu_rx_hourly (id, onuId, hour, sumRx, cnt, minRx, maxRx)
      VALUES ${Prisma.join(rows)}
      ON DUPLICATE KEY UPDATE sumRx = sumRx + VALUES(sumRx), cnt = cnt + 1, minRx = LEAST(minRx, VALUES(minRx)), maxRx = GREATEST(maxRx, VALUES(maxRx))`;
  }
}

/**
 * An ONU is compared with its own usual level: one that has sat at -27 dBm since
 * install stays quiet, one that falls from -18 to -23 dBm raises an alert. The
 * fixed -30/-32 dBm alerts in the OLT poller keep covering the absolute limits.
 */
export async function runRxAnomalyCheck(): Promise<{ raised: number; cleared: number }> {
  const now = new Date();
  await prisma.oltOnuRxHourly.deleteMany({ where: { hour: { lt: new Date(now.getTime() - KEEP_DAYS * 86_400_000) } } });

  const since = new Date(now.getTime() - BASELINE_DAYS * 86_400_000);
  const until = new Date(now.getTime() - BASELINE_GAP_HOURS * 3_600_000);
  const rows = await prisma.oltOnuRxHourly.findMany({ where: { hour: { gte: since, lt: until } }, select: { onuId: true, sumRx: true, cnt: true } });
  const byOnu = new Map<string, number[]>();
  for (const r of rows) {
    const arr = byOnu.get(r.onuId) ?? [];
    arr.push(r.sumRx / r.cnt);
    byOnu.set(r.onuId, arr);
  }

  const online = await prisma.oltOnuStatus.findMany({
    where: { status: 'online', rxPower: { not: null } },
    select: { id: true, oltId: true, rxPower: true, serialNumber: true, onuId: true, description: true },
  });
  const open = await prisma.oltAlert.findMany({ where: { alertType: 'rx_anomaly', isResolved: false }, select: { id: true, onuId: true } });
  const openByOnu = new Map(open.map((a) => [a.onuId, a.id]));

  let raised = 0;
  let cleared = 0;
  const newOnes: string[] = [];

  for (const onu of online) {
    const hours = byOnu.get(onu.id);
    if (!hours || hours.length < MIN_HOURS || onu.rxPower == null) continue;
    const base = median(hours);
    const mad = median(hours.map((h) => Math.abs(h - base)));
    const threshold = Math.max(MIN_DROP_DB, MAD_MULT * mad);
    const drop = base - onu.rxPower;
    const openId = openByOnu.get(onu.id);

    if (drop > threshold && !openId) {
      const label = onu.description || onu.serialNumber || `ONU ${onu.onuId}`;
      await prisma.oltAlert.create({
        data: {
          id: crypto.randomUUID(),
          oltId: onu.oltId,
          onuId: onu.id,
          alertType: 'rx_anomaly',
          severity: 'warning',
          message: `Sinyal ${label} turun ${drop.toFixed(1)} dB dari biasanya (${base.toFixed(1)} → ${onu.rxPower.toFixed(1)} dBm)`,
          details: { baseline: Math.round(base * 10) / 10, current: onu.rxPower, drop: Math.round(drop * 10) / 10 },
        },
      });
      newOnes.push(label);
      await notifyOnuAreaTechnicians(onu.id, 'Sinyal ONU turun', `${label}: turun ${drop.toFixed(1)} dB dari biasanya`);
      raised++;
    } else if (openId && drop <= threshold / 2) {
      await prisma.oltAlert.update({ where: { id: openId }, data: { isResolved: true, resolvedAt: now, resolvedBy: 'rx-anomaly' } });
      cleared++;
    }
  }

  // Open alerts of ONUs that went offline or vanished are closed too; LOS has its own alert.
  const onlineIds = new Set(online.map((o) => o.id));
  for (const a of open) {
    if (a.onuId && !onlineIds.has(a.onuId)) {
      await prisma.oltAlert.update({ where: { id: a.id }, data: { isResolved: true, resolvedAt: now, resolvedBy: 'rx-anomaly' } });
      cleared++;
    }
  }

  if (newOnes.length > 0) {
    await notifyAdmins({
      type: 'rx_anomaly',
      title: 'Sinyal ONU turun tajam',
      message: `${newOnes.length} ONU turun jauh dari kebiasaannya: ${newOnes.slice(0, 3).join(', ')}${newOnes.length > 3 ? ` dan ${newOnes.length - 3} lainnya` : ''}.`,
      link: '/admin/olt/alerts',
    });
  }
  return { raised, cleared };
}
