import 'server-only';
import { createHmac, timingSafeEqual } from 'crypto';
import { prisma } from '@/server/db/client';
import { getTimezoneOffsetMs } from '@/lib/timezone';
import { whatsappAdmins } from '@/server/services/notifications/event-notices.service';
import { escapeTelegramHtml as esc, sendHealthTelegram } from '@/server/services/notifications/telegram.service';

/** Putus yang belum tersambung lagi setelah selama ini baru diberitahukan (menyaring reconnect cepat). */
export const PPPOE_DOWN_GRACE_MS = 90 * 1000;
const MAX_TELEGRAM_LINES = 40;

export interface PppoeNoticeItem { name: string | null; username: string; detail?: string }

/** Token tetap yang diturunkan dari rahasia server, tanpa tabel pengaturan baru. */
export function pppoeEventToken(): string {
  const secret = process.env.NEXTAUTH_SECRET || 'salfanet-radius-secret-change-in-production';
  return createHmac('sha256', secret).update('pppoe-event-v1').digest('hex').slice(0, 32);
}

export function verifyPppoeEventToken(candidate: string | null | undefined): boolean {
  if (!candidate) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(pppoeEventToken());
  return a.length === b.length && timingSafeEqual(a, b);
}

export function lamaText(from: Date): string {
  const minutes = Math.max(1, Math.round((Date.now() - from.getTime()) / 60000));
  if (minutes < 60) return `${minutes} menit`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} jam ${m} menit` : `${h} jam`;
}

function label(i: PppoeNoticeItem): string {
  return i.name ? `${i.name} (${i.username})` : i.username;
}

/**
 * Satu pintu untuk pemberitahuan PPPoE putus/tersambung lagi: bot Telegram dan WhatsApp ke nomor admin.
 */
export async function sendPppoeNotice(kind: 'down' | 'up', items: PppoeNoticeItem[]): Promise<void> {
  if (items.length === 0) return;
  const down = kind === 'down';
  const n = items.length;

  const lines = items.slice(0, MAX_TELEGRAM_LINES);
  const more = n > MAX_TELEGRAM_LINES ? `\n… dan ${n - MAX_TELEGRAM_LINES} lainnya` : '';
  const tgLines = lines.map((i) => `👤 ${esc(i.name || '-')} · 🔑 ${esc(i.username)}${i.detail ? ` · ${esc(i.detail)}` : ''}`).join('\n');
  await sendHealthTelegram(`${down ? '🔴' : '🟢'} <b>PPPoE ${down ? 'PUTUS' : 'TERSAMBUNG LAGI'}${n > 1 ? ` (${n})` : ''}</b>\n${tgLines}${more}`);

  const waLines = lines.map((i) => `• ${i.name ? `${i.name} — ` : ''}${i.username}${i.detail ? ` (${i.detail})` : ''}`).join('\n');
  await whatsappAdmins(`${down ? '🔴 *PPPoE PUTUS*' : '🟢 *PPPoE TERSAMBUNG LAGI*'}${n > 1 ? ` (${n})` : ''}\n${waLines}${more}`);
}

/**
 * Kejadian dari skrip on-up / on-down di profil PPPoE MikroTik. Putus ditahan dulu selama masa tunggu
 * (flushPppoeDown); tersambung kembali sebelum itu membatalkannya tanpa notifikasi.
 */
export async function handlePppoeEvent(event: 'up' | 'down', username: string): Promise<'ignored' | 'pending' | 'cancelled' | 'recovered' | 'noop'> {
  const user = await prisma.pppoeUser.findFirst({ where: { username }, select: { name: true, status: true } });
  if (!user) return 'ignored';
  const existing = await prisma.deviceStatusState.findUnique({ where: { kind_refId: { kind: 'pppoe', refId: username } } });

  if (event === 'down') {
    if (user.status !== 'active') return 'ignored'; // isolir, suspend: putus yang disengaja
    if (existing) return 'noop';
    await prisma.deviceStatusState.create({ data: { kind: 'pppoe', refId: username, name: user.name, downSince: new Date() } }).catch(() => {});
    return 'pending';
  }

  if (!existing) return 'noop';
  await prisma.deviceStatusState.delete({ where: { id: existing.id } }).catch(() => {});
  if (!existing.notifiedAt) return 'cancelled';
  await sendPppoeNotice('up', [{ name: user.name, username, detail: `putus ${lamaText(existing.downSince)}` }]);
  return 'recovered';
}

/**
 * Username (huruf kecil) yang punya sesi terbuka yang dimulai setelah putus. FreeRADIUS menulis radacct dalam jam
 * perusahaan, sedangkan baris mt-sync-* ditulis aplikasi dalam UTC; keduanya disamakan dulu.
 */
export async function reconnectedSince(states: { refId: string; downSince: Date }[]): Promise<Set<string>> {
  if (states.length === 0) return new Set();
  const offset = getTimezoneOffsetMs();
  const downSince = new Map(states.map((s) => [s.refId.toLowerCase(), s.downSince.getTime()]));
  const open = await prisma.radacct.findMany({
    where: { username: { in: [...downSince.keys()] }, acctstoptime: null },
    select: { username: true, acctstarttime: true, acctsessionid: true },
  });
  return new Set(open.filter((r) => {
    const down = downSince.get(r.username.toLowerCase());
    if (!r.acctstarttime || down === undefined) return false;
    return r.acctstarttime.getTime() - (r.acctsessionid.startsWith('mt-sync-') ? 0 : offset) >= down - 5000;
  }).map((r) => r.username.toLowerCase()));
}

/** Putus yang masa tunggunya habis dan belum tersambung lagi diberitahukan; tiap siklus satu gabungan. */
export async function flushPppoeDown(): Promise<{ pending: number; notified: number; cancelled: number }> {
  const due = await prisma.deviceStatusState.findMany({
    // failCount > 0: ditemukan monitor router, yang memastikannya sendiri di putaran berikutnya.
    where: { kind: 'pppoe', notifiedAt: null, failCount: 0, downSince: { lte: new Date(Date.now() - PPPOE_DOWN_GRACE_MS) } },
    take: 500,
  });
  if (due.length === 0) return { pending: 0, notified: 0, cancelled: 0 };

  const reconnected = await reconnectedSince(due);
  const active = new Set((await prisma.pppoeUser.findMany({ where: { username: { in: due.map((d) => d.refId) }, status: 'active' }, select: { username: true } })).map((u) => u.username));

  const toNotify = due.filter((d) => !reconnected.has(d.refId.toLowerCase()) && active.has(d.refId));
  const dropIds = due.filter((d) => !toNotify.includes(d)).map((d) => d.id);
  if (dropIds.length > 0) await prisma.deviceStatusState.deleteMany({ where: { id: { in: dropIds } } });
  if (toNotify.length > 0) {
    await prisma.deviceStatusState.updateMany({ where: { id: { in: toNotify.map((d) => d.id) } }, data: { notifiedAt: new Date() } });
    await sendPppoeNotice('down', toNotify.map((d) => ({ name: d.name, username: d.refId })));
  }
  return { pending: due.length, notified: toNotify.length, cancelled: dropIds.length };
}
