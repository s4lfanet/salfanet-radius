import { describe, it, expect, vi } from 'vitest';
import { createRequire } from 'node:module';

vi.mock('server-only', () => ({}));
vi.mock('@/server/db/client', () => ({ prisma: { pppoeUser: { findMany: vi.fn(async () => []) } } }));
vi.mock('@/lib/timezone', () => ({ formatWIB: () => '-' }));

import { buildBotReply, phoneVariants } from '../src/server/services/notifications/wa-bot.service';

const { parseCommand, createBot } = createRequire(import.meta.url)('../wa-bot.js');
const msg = (text: string, key: object = {}) => ({
  key: { remoteJid: '6281234567890@s.whatsapp.net', fromMe: false, ...key },
  messageTimestamp: Math.floor(Date.now() / 1000),
  message: { conversation: text },
});

describe('perintah WhatsApp', () => {
  it('hanya menerima perintah persis dari chat pribadi', () => {
    expect(parseCommand(msg(' Tagihan '))).toMatchObject({ phone: '6281234567890', text: 'tagihan' });
    expect(parseCommand(msg('min tagihan saya berapa'))).toBeNull();
    expect(parseCommand(msg('tagihan', { fromMe: true }))).toBeNull();
    expect(parseCommand(msg('tagihan', { remoteJid: '123@g.us' }))).toBeNull();
    expect(parseCommand(msg('status', { remoteJid: '99@lid', remoteJidAlt: '628111@s.whatsapp.net' }))).toMatchObject({ jid: '99@lid', phone: '628111' });
  });

  it('membalas sekali per jeda', async () => {
    const sock = { sendMessage: vi.fn() };
    const fetchImpl = vi.fn(async () => ({ ok: true, json: async () => ({ reply: 'ok' }) }));
    const bot = createBot({ fetchImpl });
    await bot.handle(sock, { type: 'notify', messages: [msg('status'), msg('status')] });
    expect(sock.sendMessage).toHaveBeenCalledTimes(1);
  });

  it('tidak membalas nomor yang tidak terdaftar', async () => {
    expect(phoneVariants('6281234567890')).toEqual(['081234567890', '6281234567890', '+6281234567890']);
    expect(await buildBotReply('6281234567890', 'tagihan')).toBeNull();
  });
});
