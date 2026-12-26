import 'server-only';
import { prisma } from '@/server/db/client';
import { listPppActiveStrict } from '@/server/services/mikrotik/active-sessions.service';
import { whatsappAdmins } from '@/server/services/notifications/event-notices.service';
import { escapeTelegramHtml as esc, sendHealthTelegram } from '@/server/services/notifications/telegram.service';
import { lamaText, reconnectedSince, sendPppoeNotice, type PppoeNoticeItem } from '@/server/services/network/pppoe-event.service';

/** Router dianggap mati setelah gagal dihubungi sebanyak ini berturut-turut (menyaring gangguan sesaat). */
const ROUTER_FAILS_TO_ALERT = 2;
/** Daftar online yang lebih tua dari ini tidak dipakai sebagai pembanding (job sempat berhenti). */
const LAST_ONLINE_MAX_AGE_MS = 15 * 60 * 1000;
const MAX_TELEGRAM_LINES = 40;

function tgList(lines: string[]): string {
  const shown = lines.slice(0, MAX_TELEGRAM_LINES).join('\n');
  return lines.length > MAX_TELEGRAM_LINES ? `${shown}\n… dan ${lines.length - MAX_TELEGRAM_LINES} lainnya` : shown;
}

/** Pelanggan (username huruf kecil) yang online di pengecekan terakhir dan router tempatnya; hilang saat proses dimulai ulang. */
let lastOnline: { at: number; users: Map<string, string> } | null = null;

/**
 * Memantau router MikroTik dan sesi PPPoE, lalu memberi tahu admin (Telegram dan WhatsApp)
 * hanya saat statusnya berubah: router mati dan hidup lagi, pelanggan putus dan tersambung lagi.
 * Status yang sudah diberitahukan disimpan di device_status_states agar tidak berulang.
 */
export async function runConnectivityMonitor(): Promise<{ routersChecked: number; routersDown: number; pppoeDown: number; pppoeRecovered: number }> {
  const routers = await prisma.router.findMany({
    where: { isActive: true, username: { not: null }, password: { not: null } },
    select: { id: true, name: true },
  });
  const routerStates = new Map((await prisma.deviceStatusState.findMany({ where: { kind: 'router' } })).map((r) => [r.refId, r]));

  // Dibaca sebelum daftar online diambil, supaya putus yang masuk sesudahnya tidak dianggap sudah pulih.
  const pppoeStates = new Map((await prisma.deviceStatusState.findMany({ where: { kind: 'pppoe' } })).map((r) => [r.refId.toLowerCase(), r]));

  const online = new Map<string, string>();
  const reachable = new Set<string>();
  const active = await Promise.allSettled(routers.map((r) => listPppActiveStrict(r.id)));

  const routersWentDown: string[] = [];
  const routersRecovered: string[] = [];

  for (const [i, router] of routers.entries()) {
    const state = routerStates.get(router.id);
    const sessions = active[i];

    if (sessions.status === 'rejected') {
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

    reachable.add(router.id);
    for (const session of sessions.value) online.set(session.username.toLowerCase(), router.id);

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
    await whatsappAdmins(`🔴 *ROUTER OFFLINE*\n${name}\nTidak bisa dihubungi dari server.`);
  }
  if (routersRecovered.length > 0) {
    await sendHealthTelegram(`🟢 <b>ROUTER ONLINE KEMBALI</b>\n${tgList(routersRecovered.map((r) => `🖥️ ${esc(r)}`))}`);
    await whatsappAdmins(`🟢 *ROUTER ONLINE KEMBALI*\n${routersRecovered.map((r) => `• ${r}`).join('\n')}`);
  }

  // --- PPPoE putus dan tersambung lagi ---
  const now = Date.now();
  const previous = lastOnline && now - lastOnline.at < LAST_ONLINE_MAX_AGE_MS ? lastOnline.users : new Map<string, string>();

  // Tadi online, sekarang tidak ada di router mana pun, dan routernya menjawab.
  const missing = [...previous].filter(([username, routerId]) => !online.has(username) && reachable.has(routerId) && !pppoeStates.has(username)).map(([username]) => username);
  const missingUsers = missing.length
    ? await prisma.pppoeUser.findMany({ where: { username: { in: missing }, status: 'active' }, select: { username: true, name: true } })
    : [];
  if (missingUsers.length > 0) {
    await prisma.deviceStatusState.createMany({
      data: missingUsers.map((u) => ({ kind: 'pppoe', refId: u.username, name: u.name, failCount: 1, downSince: new Date(now) })),
      skipDuplicates: true,
    });
  }

  const wentDown: PppoeNoticeItem[] = [];
  const recovered: PppoeNoticeItem[] = [];
  if (pppoeStates.size > 0) {
    const reconnected = await reconnectedSince([...pppoeStates.values()]);
    const stillActive = new Set((await prisma.pppoeUser.findMany({ where: { username: { in: [...pppoeStates.keys()] }, status: 'active' }, select: { username: true } })).map((u) => u.username.toLowerCase()));
    const dropIds: string[] = [];
    for (const [username, s] of pppoeStates) {
      const home = previous.get(username);
      if (online.has(username) || reconnected.has(username)) {
        // Putus yang belum sempat diberitahukan pulih diam-diam.
        if (s.notifiedAt) recovered.push({ name: s.name, username: s.refId, detail: `putus ${lamaText(s.downSince)}` });
        dropIds.push(s.id);
      } else if (!stillActive.has(username) || now - s.downSince.getTime() > 7 * 24 * 60 * 60 * 1000) {
        dropIds.push(s.id); // diisolir atau dihapus, atau terlalu lama: berhenti dilacak tanpa pemberitahuan
      } else if (!s.notifiedAt && s.failCount > 0 && (home ? reachable.has(home) : reachable.size === routers.length)) {
        // Masih hilang di pengecekan kedua: benar-benar putus.
        await prisma.deviceStatusState.update({ where: { id: s.id }, data: { notifiedAt: new Date() } });
        wentDown.push({ name: s.name, username: s.refId, detail: `putus sekitar ${lamaText(s.downSince)} lalu` });
      }
    }
    if (dropIds.length > 0) await prisma.deviceStatusState.deleteMany({ where: { id: { in: dropIds } } });
  }

  // Router yang tidak menjawab: pelanggannya tetap dibandingkan setelah router pulih.
  // Yang menunggu pengecekan kedua juga disimpan, supaya router asalnya masih diketahui.
  const waiting = new Set([
    ...missingUsers.map((u) => u.username.toLowerCase()),
    ...[...pppoeStates].filter(([, s]) => !s.notifiedAt).map(([username]) => username),
  ]);
  const carried = [...previous].filter(([username, routerId]) => !online.has(username) && (!reachable.has(routerId) || waiting.has(username)));
  lastOnline = { at: now, users: new Map([...carried, ...online]) };

  await sendPppoeNotice('down', wentDown);
  await sendPppoeNotice('up', recovered);

  return { routersChecked: routers.length, routersDown: routersWentDown.length, pppoeDown: wentDown.length, pppoeRecovered: recovered.length };
}
