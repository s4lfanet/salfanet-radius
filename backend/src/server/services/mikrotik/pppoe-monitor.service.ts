import 'server-only';
import { RouterOSAPI } from 'node-routeros';
import { prisma } from '@/server/db/client';
import { pppoeEventToken } from '@/server/services/network/pppoe-event.service';

const BEGIN = '# salfanet-pppoe-monitor';
const END = '# end-salfanet-pppoe-monitor';

/** Blok skrip yang ditambahkan ke on-up / on-down; mengirim satu permintaan kecil ke server di latar belakang. */
export function buildMonitorBlock(baseUrl: string, routerName: string, event: 'up' | 'down'): string {
  const base = baseUrl.replace(/\/+$/, '');
  const url = `${base}/api/monitoring/pppoe-event?t=${pppoeEventToken()}&e=${event}&r=${encodeURIComponent(routerName)}&u=`;
  return `${BEGIN}\n:local u [:tostr $user]\n:execute (":do { /tool fetch url=\\"${url}" . $u . "\\" keep-result=no } on-error={}")\n${END}`;
}

function stripBlock(script: string): string {
  const start = script.indexOf(BEGIN);
  if (start < 0) return script;
  const end = script.indexOf(END, start);
  const after = end >= 0 ? script.slice(end + END.length) : '';
  return `${script.slice(0, start)}${after}`.replace(/^\s+|\s+$/g, '');
}

async function withRouter<T>(routerId: string, fn: (api: any, routerName: string) => Promise<T>): Promise<T> {
  const router = await prisma.router.findUnique({ where: { id: routerId }, select: { name: true, nasname: true, ipAddress: true, username: true, password: true, port: true } });
  const host = router?.ipAddress || router?.nasname;
  if (!router || !host || !router.username || !router.password) throw new Error('Router belum punya kredensial API');
  const api: any = new RouterOSAPI({ host, port: router.port || 8728, user: router.username, password: router.password, timeout: 15 });
  api.on('error', (e: any) => console.error(`[PPPoE monitor] socket error ${host}:`, e?.message || e));
  try {
    await Promise.race([api.connect(), new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`Tidak bisa terhubung ke ${host}:${router.port || 8728}`)), 20000))]);
    return await fn(api, router.name);
  } finally {
    try { await api.close(); } catch { /* ignore */ }
  }
}

export interface MonitorStatus { profiles: number; installed: number; names: string[] }

export async function getPppoeMonitorStatus(routerId: string): Promise<MonitorStatus> {
  return withRouter(routerId, async (api) => {
    const profiles = (await api.write('/ppp/profile/print')) as Array<Record<string, string>>;
    const on = profiles.filter((p) => (p['on-up'] || '').includes(BEGIN) && (p['on-down'] || '').includes(BEGIN));
    return { profiles: profiles.length, installed: on.length, names: on.map((p) => p.name) };
  });
}

/** Pasang di semua profil PPPoE. Skrip yang sudah ada di on-up/on-down tetap, blok ini ditambahkan di belakangnya. */
export async function installPppoeMonitor(routerId: string, baseUrl: string): Promise<MonitorStatus> {
  await withRouter(routerId, async (api, routerName) => {
    const profiles = (await api.write('/ppp/profile/print')) as Array<Record<string, string>>;
    for (const p of profiles) {
      if (!p['.id']) continue;
      const up = `${stripBlock(p['on-up'] || '')}${p['on-up'] && stripBlock(p['on-up']) ? '\n' : ''}${buildMonitorBlock(baseUrl, routerName, 'up')}`;
      const down = `${stripBlock(p['on-down'] || '')}${p['on-down'] && stripBlock(p['on-down']) ? '\n' : ''}${buildMonitorBlock(baseUrl, routerName, 'down')}`;
      await api.write('/ppp/profile/set', [`=.id=${p['.id']}`, `=on-up=${up}`, `=on-down=${down}`]);
    }
  });
  return getPppoeMonitorStatus(routerId);
}

/** Lepas hanya blok milik sistem ini; skrip lain di profil tidak disentuh. */
export async function removePppoeMonitor(routerId: string): Promise<MonitorStatus> {
  await withRouter(routerId, async (api) => {
    const profiles = (await api.write('/ppp/profile/print')) as Array<Record<string, string>>;
    for (const p of profiles) {
      if (!p['.id']) continue;
      const hasBlock = (p['on-up'] || '').includes(BEGIN) || (p['on-down'] || '').includes(BEGIN);
      if (!hasBlock) continue;
      await api.write('/ppp/profile/set', [`=.id=${p['.id']}`, `=on-up=${stripBlock(p['on-up'] || '')}`, `=on-down=${stripBlock(p['on-down'] || '')}`]);
    }
  });
  return getPppoeMonitorStatus(routerId);
}
