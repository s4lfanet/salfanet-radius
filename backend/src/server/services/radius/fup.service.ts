import { formatInTimeZone } from 'date-fns-tz';
import { prisma } from '@/server/db/client';
import { changePPPoERateLimit } from '@/server/services/mikrotik/rate-limit';
import { mikrotikRate } from '../mikrotik/speed-order';

const GB = BigInt(1024 ** 3);
const PREFIX = 'fup-';

/**
 * Byte baru sejak pengecekan terakhir. Sesi yang belum pernah dicatat dihitung penuh
 * hanya bila mulai di periode ini; selain itu totalnya jadi titik awal saja.
 */
export function usageDelta(total: bigint, seen: bigint | null, startedInPeriod: boolean): bigint {
  if (seen === null) return startedInPeriod ? total : BigInt(0);
  return total >= seen ? total - seen : total;
}

type Profile = { id: string; groupName: string; downloadSpeed: number; uploadSpeed: number; rateLimit: string | null; fupQuotaGb: number | null; fupDownload: number | null; fupUpload: number | null };

async function countUsage(userId: string, username: string, period: string, periodStart: Date): Promise<bigint> {
  const sessions = await prisma.radacct.findMany({
    where: { username, OR: [{ acctstoptime: null }, { acctstoptime: { gte: periodStart } }] },
    select: { acctuniqueid: true, acctstarttime: true, acctinputoctets: true, acctoutputoctets: true },
  });
  const seen = new Map((await prisma.fupSession.findMany({ where: { sessionId: { in: sessions.map((s) => s.acctuniqueid) } } })).map((s) => [s.sessionId, s.bytes]));

  let added = BigInt(0);
  const writes = [];
  for (const s of sessions) {
    const total = (s.acctinputoctets ?? BigInt(0)) + (s.acctoutputoctets ?? BigInt(0));
    const last = seen.get(s.acctuniqueid) ?? null;
    added += usageDelta(total, last, !!s.acctstarttime && s.acctstarttime >= periodStart);
    if (last !== total) writes.push(prisma.fupSession.upsert({ where: { sessionId: s.acctuniqueid }, create: { sessionId: s.acctuniqueid, bytes: total }, update: { bytes: total } }));
  }
  // Satu transaksi: kalau gagal, selisihnya dihitung lagi di putaran berikutnya.
  const results = await prisma.$transaction([
    prisma.fupUsage.upsert({ where: { userId_period: { userId, period } }, create: { userId, period, bytes: added }, update: { bytes: { increment: added } } }),
    ...writes,
  ]);
  return (results[0] as { bytes: bigint }).bytes;
}

/** Group FUP = salinan group paket dengan rate limit FUP. */
async function syncFupGroup(p: Profile) {
  const group = PREFIX + p.id;
  const [replies, checks] = await Promise.all([
    prisma.radgroupreply.findMany({ where: { groupname: p.groupName } }),
    prisma.radgroupcheck.findMany({ where: { groupname: p.groupName } }),
  ]);
  const rate = { attribute: 'Mikrotik-Rate-Limit', op: ':=', value: mikrotikRate(p.fupDownload!, p.fupUpload!) };
  await prisma.$transaction([
    prisma.radgroupreply.deleteMany({ where: { groupname: group } }),
    prisma.radgroupcheck.deleteMany({ where: { groupname: group } }),
    prisma.radgroupreply.createMany({
      data: [...replies.filter((r) => r.attribute !== rate.attribute), rate].map((r) => ({ groupname: group, attribute: r.attribute, op: r.op, value: r.value })),
    }),
    prisma.radgroupcheck.createMany({ data: checks.map((c) => ({ groupname: group, attribute: c.attribute, op: c.op, value: c.value })) }),
  ]);
}

/** Terapkan ke sesi yang sedang aktif; kalau tidak bisa, sesi diputus agar tersambung ulang. */
async function applyToActiveSession(username: string, rate: string) {
  const session = await prisma.radacct.findFirst({
    where: { username, acctstoptime: null },
    select: { acctsessionid: true, nasipaddress: true, framedipaddress: true },
  });
  if (!session) return;
  const router = await prisma.router.findFirst({ where: { OR: [{ nasname: session.nasipaddress }, { ipAddress: session.nasipaddress }] } });
  if (!router) return;
  await changePPPoERateLimit(
    { ipAddress: router.ipAddress, nasname: router.nasname, port: router.port, username: router.username || '', password: router.password || '', secret: router.secret },
    username,
    rate,
    { acctSessionId: session.acctsessionid, nasIpAddress: router.ipAddress, framedIpAddress: session.framedipaddress || undefined },
    { allowDisconnect: true },
  );
}

/** Hitung pemakaian, turunkan yang kuotanya habis, pulihkan yang lain (termasuk saat ganti bulan). */
export async function runFupCheck(now: Date = new Date()) {
  const company = await prisma.company.findFirst({ select: { timezone: true } });
  const period = formatInTimeZone(now, company?.timezone || 'Asia/Jakarta', 'yyyy-MM');
  // radacct menyimpan jam lokal apa adanya, jadi batas bulan juga ditulis begitu.
  const periodStart = new Date(`${period}-01T00:00:00.000Z`);

  const profiles: Profile[] = await prisma.pppoeProfile.findMany({ where: { fupQuotaGb: { gt: 0 }, fupDownload: { gt: 0 }, fupUpload: { gt: 0 } } });
  const overQuota = new Set<string>();
  let throttled = 0;
  let restored = 0;
  const errors: string[] = [];

  for (const p of profiles) {
    await syncFupGroup(p);
    const users = await prisma.pppoeUser.findMany({ where: { profileId: p.id, status: 'active' }, select: { id: true, username: true } });
    for (const user of users) {
      try {
        const used = await countUsage(user.id, user.username, period, periodStart);
        if (used < BigInt(p.fupQuotaGb!) * GB) continue;
        overQuota.add(user.username);
        const moved = await prisma.radusergroup.updateMany({ where: { username: user.username, groupname: p.groupName }, data: { groupname: PREFIX + p.id } });
        if (moved.count > 0) {
          throttled++;
          await applyToActiveSession(user.username, mikrotikRate(p.fupDownload!, p.fupUpload!));
        }
      } catch (error) {
        errors.push(`${user.username}: ${error instanceof Error ? error.message : error}`);
      }
    }
  }

  // Yang masih di group FUP padahal tidak seharusnya: kuota baru, FUP dimatikan, atau tidak aktif lagi.
  const inFup = await prisma.radusergroup.findMany({ where: { groupname: { startsWith: PREFIX } }, select: { username: true, groupname: true } });
  for (const row of inFup) {
    if (overQuota.has(row.username)) continue;
    const profile = await prisma.pppoeProfile.findUnique({ where: { id: row.groupname.slice(PREFIX.length) } });
    if (!profile) continue;
    const moved = await prisma.radusergroup.updateMany({ where: { username: row.username, groupname: row.groupname }, data: { groupname: profile.groupName } });
    if (moved.count > 0) {
      restored++;
      await applyToActiveSession(row.username, profile.rateLimit || mikrotikRate(profile.downloadSpeed, profile.uploadSpeed)).catch((e) => errors.push(`${row.username}: ${e.message}`));
    }
  }

  await prisma.fupSession.deleteMany({ where: { updatedAt: { lt: new Date(now.getTime() - 62 * 86_400_000) } } });
  return { success: errors.length === 0, throttled, restored, ...(errors.length && { error: errors.slice(0, 5).join('; ') }) };
}
