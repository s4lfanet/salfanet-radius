/**
 * Perintah pelanggan lewat WhatsApp Native: tagihan, status, menu.
 * Teks balasan disusun backend; di sini hanya menyaring pesan masuk.
 */
const crypto = require('crypto');

const COMMANDS = ['tagihan', 'status', 'menu'];
const MAX_AGE_MS = 2 * 60 * 1000;
const COOLDOWN_MS = 10 * 1000;

/** Mengembalikan { jid, phone, text } bila pesan adalah perintah dari chat pribadi, selain itu null. */
function parseCommand(msg, now = Date.now()) {
  const key = msg?.key;
  if (!key || key.fromMe) return null;
  // Baileys 7 bisa memberi alamat @lid; nomor telepon ada di remoteJidAlt.
  const phoneJid = [key.remoteJid, key.remoteJidAlt].find((j) => typeof j === 'string' && j.endsWith('@s.whatsapp.net'));
  if (!phoneJid) return null;
  const sentAt = Number(msg.messageTimestamp) * 1000;
  if (!sentAt || now - sentAt > MAX_AGE_MS) return null;
  const raw = msg.message?.conversation || msg.message?.extendedTextMessage?.text || '';
  // Harus persis satu kata perintah, supaya obrolan biasa tidak ikut dibalas.
  const text = raw.trim().toLowerCase().replace(/^[!/]/, '');
  if (!COMMANDS.includes(text)) return null;
  return { jid: key.remoteJid, phone: phoneJid.split('@')[0].split(':')[0], text };
}

function createBot({ backendUrl = process.env.WA_BOT_BACKEND_URL || 'http://127.0.0.1:3001', fetchImpl = fetch } = {}) {
  // Dibuat ulang tiap start; backend memeriksanya lewat /bot-verify yang hanya ada di localhost.
  const token = crypto.randomBytes(24).toString('hex');
  const lastReply = new Map();

  async function handle(sock, event) {
    if (event?.type !== 'notify') return;
    for (const msg of event.messages || []) {
      const command = parseCommand(msg);
      if (!command) continue;
      const now = Date.now();
      if (now - (lastReply.get(command.phone) || 0) < COOLDOWN_MS) continue;
      lastReply.set(command.phone, now);
      try {
        const res = await fetchImpl(`${backendUrl}/api/whatsapp/bot`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-bot-token': token },
          body: JSON.stringify({ phone: command.phone, text: command.text }),
          signal: AbortSignal.timeout(15000),
        });
        const data = res.ok ? await res.json() : null;
        if (data?.reply) await sock.sendMessage(command.jid, { text: data.reply });
      } catch (error) {
        console.error('[WA Bot] Gagal membalas perintah:', error.message);
      }
    }
  }

  return { token, handle };
}

module.exports = { parseCommand, createBot };
