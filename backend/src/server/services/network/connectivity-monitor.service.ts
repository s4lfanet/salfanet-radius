import 'server-only';
import { prisma } from '@/server/db/client';
import { listPppActiveStrict } from '@/server/services/mikrotik/active-sessions.service';
import { notifyAdmins } from '@/server/services/notifications/event-notices.service';
import { escapeTelegramHtml as esc, sendHealthTelegram } from '@/server/services/notifications/telegram.service';

/** Router dianggap mati setelah gagal dihubungi sebanyak ini berturut-turut (menyaring gangguan sesaat). */
const ROUTER_FAILS_TO_ALERT = 2;
/** PPPoE dianggap putus bila sesinya sudah berhenti selama ini dan belum tersambung lagi. */
const PPPOE_GRACE_MS = 6 * 60 * 1000;
/** Hanya sesi yang berhenti dalam rentang ini yang diperiksa. */
const PPPOE_LOOKBACK_MS = 90 * 60 * 1000;
/** Pemutusan oleh sistem atau admin sendiri bukan gangguan. */
const SYSTEM_CAUSES = new Set(['Admin-Reset', 'Admin-Reboot', 'NAS-Reboot']);
const MAX_NAMES = 3;
const MAX_TELEGRAM_LINES = 40;

function tgList(lines: string[]): string {
  const shown = lines.slice(0, MAX_TELEGRAM_LINES).join('\n');
  return lines.length > MAX_TELEGRAM_LINES ? `${shown}\n… dan ${lines.length - MAX_TELEGRAM_LINES} lainnya` : shown;
}

function summary(names: string[]): string {
  return `${names.slice(0, MAX_NAMES).join(', ')}${names.length > MAX_NAMES ? ` dan ${names.length - MAX_NAMES} lainnya` : ''}`;
}

function lamaText(from: Date): string {
  const minutes = Math.max(1, Math.round((Date.now() - from.getTime()) / 60000));
  if (minutes < 60) return `${minutes} menit`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} jam ${m} menit` : `${h} jam`;
}

/**
 * Memantau router MikroTik dan sesi PPPoE, lalu memberi tahu admin (lonceng dan push FCM)
 * hanya saat statusnya berubah: router mati dan hidup lagi, pelanggan putus dan tersambung lagi.
 * Status yang sudah diberitahukan disimpan di device_status_states agar tidak berulang.
 */
export async function runConnectivityMonitor(): Promise<{ routersChecked: number; routersDown: number; pppoeDown: number; pppoeRecovered: number }> {
  const routers = await prisma.router.findMany({
    where: { isActive: true, username: { not: null }, password: { not: null } },
    select: { id: true, name: true, nasname: true, ipAddress: true },
  });
  const routerStates = new Map((await prisma.deviceStatusState.findMany({ where: { kind: 'router' } })).map((r) => [r.refId, r]));

  const unreachableNas = new Set<string>();
  const routersWentDown: string[] = [];
  const routersRecovered: string[] = [];

  for (const router of routers) {
    const state = routerStates.get(router.id);
    let ok = true;
    try {
      await listPppActiveStrict(router.id);
    } catch {
      ok = false;
    }

    if (!ok) {
      for (const ip of [router.nasname, router.ipAddress]) if (ip) unreachableNas.add(ip);
      const failCount = (state?.failCount ?? 0) + 1;
      if (!state) {
        await prisma.deviceStatusState.create({ data: { kind: 'router', refId: router.id, name: router.name, failCount } });
      } else {
        const notify = !state.notifiedAt && failCount >= ROUTER_FAILS_TO_ALERT;
        await prisma.deviceStatusState.update({ where: { id: state.id }, data: { failCount, ...(notify ? { notifiedAt: new Date() } : {}) } });
        if (notify) routersWentDown.push(router.name);
      }
      continue;
    }

    if (state) {
      if (state.notifiedAt) routersRecovered.push(`${router.name} (mati ${lamaText(state.downSince)})`);
      await prisma.deviceStatusState.delete({ where: { id: state.id } }).catch(() => {});
    }
  }

  // Router yang sudah dihapus atau dinonaktifkan tidak perlu dipantau lagi.
  const monitoredIds = new Set(routers.map((r) => r.id));
  const staleRouterStates = [...routerStates.values()].filter((s) => !monitoredIds.has(s.refId)).map((s) => s.id);
  if (staleRouterStates.length > 0) await prisma.deviceStatusState.deleteMany({ where: { id: { in: staleRouterStates } } });

  for (const name of routersWentDown) {
    await sendHealthTelegram(`🔴 <b>ROUTER OFFLINE</b>\n🖥️ ${esc(name)}\n⚠️ Tidak bisa dihubungi dari server (gagal ${ROUTER_FAILS_TO_ALERT}x berturut-turut).`);
    await notifyAdmins({ type: 'router_offline', title: 'Router Offline', message: `${name} tidak bisa dihubungi dari server.`, link: '/admin/network/routers' });
  }
  if (routersRecovered.length > 0) {
    await sendHealthTelegram(`🟢 <b>ROUTER ONLINE KEMBALI</b>\n${tgList(routersRecovered.map((r) => `🖥️ ${esc(r)}`))}`);
    await notifyAdmins({ type: 'router_online', title: routersRecovered.length === 1 ? 'Router Online Kembali' : `${routersRecovered.length} Router Online Kembali`, message: summary(routersRecovered), link: '/admin/network/routers' });
  }

  // --- PPPoE putus dan tersambung lagi ---
  const now = Date.now();
  const pppoeStates = new Map((await prisma.deviceStatusState.findMany({ where: { kind: 'pppoe' } })).map((r) => [r.refId, r]));

  const recentStops = await prisma.radacct.findMany({
    where: { acctstoptime: { gte: new Date(now - PPPOE_LOOKBACK_MS), lte: new Date(now - PPPOE_GRACE_MS) } },
    select: { username: true, nasipaddress: true, acctstoptime: true, acctterminatecause: true },
    orderBy: { acctstoptime: 'desc' },
    take: 2000,
  });
  const lastStop = new Map<string, (typeof recentStops)[number]>();
  for (const r of recentStops) if (!lastStop.has(r.username)) lastStop.set(r.username, r);

  const candidates = [...lastStop.keys()].filter((u) => !pppoeStates.has(u));
  const candidateUsers = candidates.length
    ? await prisma.pppoeUser.findMany({ where: { username: { in: candidates }, status: 'active' }, select: { username: true, name: true } })
    : [];
  const openNow = candidateUsers.length
    ? new Set((await prisma.radacct.findMany({ where: { username: { in: candidateUsers.map((u) => u.username) }, acctstoptime: null }, select: { username: true } })).map((r) => r.username))
    : new Set<string>();

  const wentDown: string[] = [];
  const wentDownLines: string[] = [];
  for (const u of candidateUsers) {
    const stop = lastStop.get(u.username)!;
    if (openNow.has(u.username)) continue;
    if (unreachableNas.has(stop.nasipaddress)) continue; // router mati: sudah diberitahukan terpisah
    if (SYSTEM_CAUSES.has(stop.acctterminatecause)) continue;
    await prisma.deviceStatusState.create({ data: { kind: 'pppoe', refId: u.username, name: u.name, downSince: stop.acctstoptime ?? new Date(), notifiedAt: new Date() } }).catch(() => {});
    wentDown.push(u.name || u.username);
    wentDownLines.push(`👤 ${esc(u.name)} (${esc(u.username)}) · putus ${esc(stop.acctstoptime ? lamaText(stop.acctstoptime) : '-')} lalu`);
  }

  const recovered: string[] = [];
  const recoveredLines: string[] = [];
  const dropIds: string[] = [];
  if (pppoeStates.size > 0) {
    const names = [...pppoeStates.keys()];
    const online = new Set((await prisma.radacct.findMany({ where: { username: { in: names }, acctstoptime: null }, select: { username: true } })).map((r) => r.username));
    const stillActive = new Set((await prisma.pppoeUser.findMany({ where: { username: { in: names }, status: 'active' }, select: { username: true } })).map((u) => u.username));
    for (const [username, s] of pppoeStates) {
      if (online.has(username)) {
        recovered.push(`${s.name || username} (putus ${lamaText(s.downSince)})`);
        recoveredLines.push(`👤 ${esc(s.name)} (${esc(username)}) · putus ${esc(lamaText(s.downSince))}`);
        dropIds.push(s.id);
      } else if (!stillActive.has(username) || now - s.downSince.getTime() > 7 * 24 * 60 * 60 * 1000) {
        dropIds.push(s.id); // diisolir atau dihapus, atau terlalu lama: berhenti dilacak tanpa pemberitahuan
      }
    }
    if (dropIds.length > 0) await prisma.deviceStatusState.deleteMany({ where: { id: { in: dropIds } } });
  }

  if (wentDown.length > 0) {
    await sendHealthTelegram(`🔴 <b>PPPoE PUTUS (${wentDown.length})</b>\n${tgList(wentDownLines)}`);
    await notifyAdmins({ type: 'pppoe_offline', title: wentDown.length === 1 ? 'Pelanggan PPPoE Putus' : `${wentDown.length} Pelanggan PPPoE Putus`, message: summary(wentDown), link: '/admin/sessions' });
  }
  if (recovered.length > 0) {
    await sendHealthTelegram(`🟢 <b>PPPoE TERSAMBUNG LAGI (${recovered.length})</b>\n${tgList(recoveredLines)}`);
    await notifyAdmins({ type: 'pppoe_online', title: recovered.length === 1 ? 'Pelanggan PPPoE Tersambung Lagi' : `${recovered.length} Pelanggan PPPoE Tersambung Lagi`, message: summary(recovered), link: '/admin/sessions' });
  }

  return { routersChecked: routers.length, routersDown: routersWentDown.length, pppoeDown: wentDown.length, pppoeRecovered: recovered.length };
}
