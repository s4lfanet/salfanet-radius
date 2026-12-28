/**
 * Salfanet Radius — Baileys Native WhatsApp Service
 * Runs as a standalone Express server (PM2 process: salfanet-wa)
 * Listens on 127.0.0.1:${WA_SERVICE_PORT} (default 4000)
 *
 * Endpoints:
 *   GET  /status   - connection status
 *   GET  /qr       - QR code as data URI (for scanning)
 *   POST /send     - send WhatsApp message { phone, message }
 *   POST /restart  - logout and reconnect (new QR)
 */

const express = require('express');
const {
  makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  Browsers,
  fetchLatestBaileysVersion,
  fetchLatestWaWebVersion,
} = require('@whiskeysockets/baileys');
const pino = require('pino');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
const { createBot } = require('./wa-bot');

// libsignal (inside Baileys) prints whole session records with console.info,
// including private and root keys, whenever a session is closed or replaced.
// The pino logger below does not cover console, so those lines ended up in
// the PM2 log. Drop them before they are written.
const SESSION_DUMP_PREFIXES = [
  'Closing open session',
  'Closing session',
  'Opening session',
  'Removing old closed session',
  'Migrating session',
  'Session already closed',
  'Session already open',
];
function isSessionDump(args) {
  const first = args[0];
  if (typeof first === 'string' && SESSION_DUMP_PREFIXES.some((p) => first.startsWith(p))) return true;
  return args.some((a) => a && typeof a === 'object' && a.constructor && a.constructor.name === 'SessionEntry');
}
for (const level of ['log', 'info', 'warn', 'error', 'debug']) {
  const original = console[level].bind(console);
  console[level] = (...args) => {
    if (isSessionDump(args)) return;
    original(...args);
  };
}

const app = express();
app.use(express.json());

const bot = createBot();
app.get('/bot-verify', (req, res) => res.json({ ok: req.headers['x-bot-token'] === bot.token }));

const PORT = process.env.WA_SERVICE_PORT || 4000;
// Sesi WhatsApp harus hidup di luar folder aplikasi: update (git clean / rsync --delete) menghapus
// apa pun di dalam folder aplikasi yang tidak ada di repo, dan itu memaksa scan QR ulang.
const PERSISTENT_AUTH_DIR = '/var/data/salfanet/baileys_auth';
const LEGACY_AUTH_DIR = path.join(__dirname, '.baileys_auth');
// Installer lama membuat folder sesi sebagai root, sehingga layanan yang berjalan sebagai user lain
// tidak bisa menyimpan sesi dan minta scan ulang setiap restart. Folder dan isinya harus bisa ditulis.
function isWritableDir(dir) {
  try {
    fs.mkdirSync(dir, { recursive: true });
    fs.accessSync(dir, fs.constants.W_OK);
    for (const name of fs.readdirSync(dir)) fs.accessSync(path.join(dir, name), fs.constants.R_OK | fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}
const WANTED_AUTH_DIR = process.env.WA_AUTH_DIR || PERSISTENT_AUTH_DIR;
const AUTH_DIR = isWritableDir(WANTED_AUTH_DIR) ? WANTED_AUTH_DIR : LEGACY_AUTH_DIR;
if (AUTH_DIR !== WANTED_AUTH_DIR) {
  console.error(`[WA Service] Folder sesi ${WANTED_AUTH_DIR} tidak bisa ditulis, memakai ${AUTH_DIR}`);
}

// Pindahkan sesi lama di dalam folder aplikasi ke lokasi tetap (sekali, hanya jika tujuan belum punya sesi).
function migrateLegacySession() {
  try {
    if (path.resolve(AUTH_DIR) === path.resolve(LEGACY_AUTH_DIR)) return;
    const hasCreds = (d) => fs.existsSync(path.join(d, 'creds.json'));
    if (hasCreds(LEGACY_AUTH_DIR) && !hasCreds(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
      fs.cpSync(LEGACY_AUTH_DIR, AUTH_DIR, { recursive: true });
      console.log(`[WA Service] Sesi lama dipindahkan ke ${AUTH_DIR}`);
    }
  } catch (e) {
    console.error('[WA Service] Gagal memindahkan sesi lama:', e && e.message);
  }
}
migrateLegacySession();
console.log(`[WA Service] Folder sesi: ${AUTH_DIR}`);

let sock = null;
let qrCodeImage = null;
let connectionStatus = 'initializing';
let myNumber = null;
let isConnecting = false; // Guard against duplicate connections
let reconnectTimer = null;
let connectStartedAt = 0;
let lastError = null; // alasan koneksi terakhir gagal, ditampilkan di panel
let usedSavedSession = false; // koneksi saat ini memakai sesi tersimpan (jangan dibuang hanya karena lambat)
let shuttingDown = false;
let failedAttempts = 0; // jumlah putus beruntun, untuk memperlambat percobaan ulang
let pendingSave = Promise.resolve();
// Setelah update server sering lambat; jangan buang sesi tersimpan hanya karena koneksi belum terbuka 30 detik.
const CONNECT_STALL_MS = 120000;

// Silent logger — no noise in PM2 logs except our console.log calls
const logger = pino({ level: 'silent' });

const withTimeout = (promise, ms) =>
  Promise.race([promise, new Promise((resolve) => setTimeout(() => resolve(null), ms))]).catch(() => null);

/**
 * Versi WhatsApp Web yang dipakai Baileys harus yang terbaru; versi bawaan paket yang usang
 * ditolak server dengan "Connection Failure" dan QR tidak pernah dibuat. Sumber utama adalah
 * web.whatsapp.com (tidak bergantung pada format berkas GitHub), cadangannya GitHub Baileys.
 * Hasil dengan isLatest false berarti pengambilan gagal dan versi bawaan yang dikembalikan.
 */
// Batas bawah versi yang diterima server WhatsApp. Versi bawaan paket Baileys lama (2.3000.1043857760)
// sudah ditolak dengan 405 "Connection Failure"; angka ini dari paket Baileys 7.0.2.
const MIN_WA_VERSION = [2, 3000, 1056491763];
const isOlder = (a, b) => {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
};

async function resolveWaVersion() {
  const sources = [];
  if (typeof fetchLatestWaWebVersion === 'function') sources.push(['web.whatsapp.com', fetchLatestWaWebVersion]);
  sources.push(['github', fetchLatestBaileysVersion]);
  for (const [source, fetcher] of sources) {
    const result = await withTimeout(fetcher(), 8000);
    if (result && result.isLatest === true && Array.isArray(result.version)) {
      return isOlder(result.version, MIN_WA_VERSION)
        ? { version: MIN_WA_VERSION, source: `${source} lebih lama dari batas bawah, memakai batas bawah` }
        : { version: result.version, source };
    }
    console.log(`[WA Service] Gagal mengambil versi dari ${source}: ${result && result.error ? (result.error.message || result.error) : 'timeout'}`);
  }
  // Pengambilan gagal: lebih baik batas bawah yang baru daripada versi bawaan paket yang mungkin usang.
  return { version: MIN_WA_VERSION, source: 'batas bawah bawaan layanan' };
}

// ─── Cadangan kredensial ─────────────────────────────────────────────────────
// creds.json ditulis Baileys tanpa penulisan atomik. Bila proses dimatikan (restart PM2 setelah
// update) tepat saat menulis, berkas rusak, Baileys menganggap perangkat baru dan meminta scan QR
// ulang. Salinan terakhir yang valid disimpan di creds.json.bak dan dipulihkan saat start.
const CREDS_FILE = () => path.join(AUTH_DIR, 'creds.json');
const CREDS_BAK = () => path.join(AUTH_DIR, 'creds.json.bak');
function isValidCreds(file) {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return !!(parsed && parsed.noiseKey && parsed.signedIdentityKey);
  } catch {
    return false;
  }
}
function backupCreds() {
  try {
    if (isValidCreds(CREDS_FILE())) fs.copyFileSync(CREDS_FILE(), CREDS_BAK());
  } catch (e) {
    console.error('[WA Service] Gagal membuat cadangan kredensial:', e && e.message);
  }
}
function restoreCredsIfCorrupt() {
  try {
    if (!fs.existsSync(CREDS_BAK())) return;
    if (!isValidCreds(CREDS_FILE()) && isValidCreds(CREDS_BAK())) {
      fs.copyFileSync(CREDS_BAK(), CREDS_FILE());
      console.log('[WA Service] creds.json rusak/hilang, dipulihkan dari cadangan');
    }
  } catch (e) {
    console.error('[WA Service] Gagal memulihkan kredensial:', e && e.message);
  }
}

async function connectToWhatsApp() {
  if (shuttingDown) return;
  // Prevent duplicate connections — only one Baileys instance at a time
  if (isConnecting) {
    console.log('[WA Service] connectToWhatsApp already in progress — skipping');
    return;
  }
  isConnecting = true;

  // Clear any pending reconnect timer
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  // Close existing socket if any
  if (sock) {
    try { await sock.end(undefined); } catch { }
    sock = null;
  }

  connectionStatus = 'initializing';
  qrCodeImage = null;
  myNumber = null;
  connectStartedAt = Date.now();

  try {
    restoreCredsIfCorrupt();
    const { state, saveCreds: rawSaveCreds } = await useMultiFileAuthState(AUTH_DIR);
    // `registered` hanya diisi pada pairing lewat kode; sesi hasil scan QR dikenali dari `me`.
    usedSavedSession = !!state.creds?.me?.id;
    const saveCreds = () => {
      pendingSave = pendingSave.then(() => rawSaveCreds()).then(backupCreds).catch((e) => console.error('[WA Service] Gagal menyimpan kredensial:', e && e.message));
      return pendingSave;
    };
    console.log(`[WA Service] Connecting (saved session: ${usedSavedSession ? 'yes' : 'no'})`);
    const resolved = await resolveWaVersion();
    const version = resolved ? resolved.version : undefined;
    console.log(`[WA Service] WhatsApp Web version: ${version ? version.join('.') : 'default Baileys (tidak bisa mengambil versi terbaru)'}${resolved ? ` (sumber: ${resolved.source})` : ''}`);

    sock = makeWASocket({
      ...(version ? { version } : {}),
      auth: state,
      printQRInTerminal: false,
      logger,
      browser: Browsers.ubuntu('Chrome'),
      syncFullHistory: false,
      markOnlineOnConnect: false,
      generateHighQualityLinkPreview: false,
      connectTimeoutMs: 60000,
      defaultQueryTimeoutMs: 30000,
    });

    const thisSock = sock;
    sock.ev.on('connection.update', async (update) => {
      if (sock !== thisSock) return; // event dari socket lama, abaikan
      if (shuttingDown) return; // sedang dimatikan PM2: jangan reconnect dan jangan buang sesi
      const { connection, lastDisconnect, qr } = update;
      console.log(`[WA Service] update: connection=${connection || '-'} qr=${qr ? 'yes' : 'no'} error=${lastDisconnect?.error?.message || '-'}`);

      if (qr) {
        console.log('[WA Service] QR Code generated — awaiting scan...');
        qrCodeImage = await QRCode.toDataURL(qr);
        connectionStatus = 'qr';
        lastError = null;
      }

      if (connection === 'close') {
        const shouldReconnect =
          lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
        console.log(
          '[WA Service] Connection closed:',
          lastDisconnect?.error?.message || 'unknown',
          '| reconnect:',
          shouldReconnect,
        );

        sock = null;
        isConnecting = false;
        myNumber = null;
        qrCodeImage = null;
        const code = lastDisconnect?.error?.output?.statusCode;
        lastError = `${lastDisconnect?.error?.message || 'unknown'}${code ? ` (kode ${code})` : ''}`;

        // Kode 500 (badSession) juga dipakai Baileys untuk error server apa pun yang tanpa kode,
        // jadi sesi tidak boleh dibuang karenanya. Hanya logout sungguhan (401) yang menghapus sesi.
        if (shouldReconnect) {
          connectionStatus = 'reconnecting';
          // 440 = sesi dipakai instance lain (mis. proses lama belum lepas): beri jeda lebih lama agar tidak saling tendang.
          const delay = code === DisconnectReason.connectionReplaced
            ? 20000
            : Math.min(5000 * 2 ** failedAttempts, 60000);
          // 515 adalah restart wajar setelah scan QR, tidak dihitung sebagai kegagalan.
          if (code !== DisconnectReason.restartRequired) failedAttempts++;
          reconnectTimer = setTimeout(connectToWhatsApp, delay);
        } else {
          console.log('[WA Service] Logged out — deleting session...');
          connectionStatus = 'logged_out';
          try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch { }
        }
      } else if (connection === 'open') {
        console.log('[WA Service] ✅ Connected to WhatsApp!');
        connectionStatus = 'connected';
        failedAttempts = 0;
        qrCodeImage = null;
        lastError = null;
        if (sock?.user?.id) {
          myNumber = sock.user.id.split(':')[0].split('@')[0];
          console.log('[WA Service] Phone:', myNumber);
        }
      }
    });

    sock.ev.on('creds.update', saveCreds);
    sock.ev.on('messages.upsert', (event) => {
      if (sock !== thisSock || shuttingDown) return;
      bot.handle(thisSock, event).catch((err) => console.error('[WA Bot]', err.message));
    });
  } catch (err) {
    console.error('[WA Service] Connection error:', err);
    isConnecting = false;
    connectionStatus = 'error';
  }
}

// Start on launch. Setelah restart PM2 beri jeda singkat agar koneksi proses lama benar-benar lepas
// di sisi server WhatsApp; dua koneksi dengan sesi sama memicu "connection replaced".
const STARTUP_DELAY_MS = fs.existsSync(path.join(AUTH_DIR, 'creds.json')) ? 4000 : 0;
setTimeout(() => {
  connectToWhatsApp().catch(err => {
    console.error('[WA Service] Startup error:', err);
    isConnecting = false;
    connectionStatus = 'error';
  });
}, STARTUP_DELAY_MS);

// Koneksi yang menggantung atau gagal saat start tidak memicu event apa pun. Tanpa penjaga ini
// layanan tetap terputus sampai seseorang membuka halaman QR (sering terjadi setelah update).
setInterval(() => {
  if (shuttingDown || reconnectTimer || !connectStartedAt) return;
  const stalled = isConnecting && connectionStatus === 'initializing' && Date.now() - connectStartedAt > CONNECT_STALL_MS;
  if (!stalled && connectionStatus !== 'error') return;
  console.log('[WA Service] Koneksi macet, mencoba lagi (sesi dipertahankan)');
  isConnecting = false;
  connectToWhatsApp().catch((err) => console.error('[WA Service] Reconnect error:', err));
}, 30000).unref();

// ─── API Routes ──────────────────────────────────────────────────────────────

// Health / status
app.get('/status', (_req, res) => {
  res.json({
    status: connectionStatus,
    connected: connectionStatus === 'connected',
    phone: connectionStatus === 'connected' ? myNumber : null,
    lastError,
  });
});

// QR Code (Base64 data URI)
app.get('/qr', (_req, res) => {
  if (connectionStatus === 'connected') {
    return res.status(422).json({
      status: 'ALREADY_LOGGED_IN',
      message: 'Device sudah tersambung!',
      alreadyConnected: true,
    });
  }

  // Auto-restart if session was logged out or errored — so user just needs to click QR
  // Koneksi yang tidak kunjung menghasilkan QR atau terbuka dianggap macet; mulai ulang.
  if (isConnecting && !qrCodeImage && connectionStatus !== 'connected' && Date.now() - connectStartedAt > CONNECT_STALL_MS) {
    console.log(`[WA Service] Connection stalled — resetting${usedSavedSession ? ' (sesi tersimpan dipertahankan)' : ' and clearing saved session'}`);
    try { if (sock) sock.end(undefined); } catch { }
    sock = null;
    isConnecting = false;
    connectionStatus = 'error';
    lastError = 'Tidak ada respons dari server WhatsApp selama 45 detik (sesi lama dibuang, mencoba lagi)';
    // Hanya sesi yang belum pernah terdaftar yang dibuang. Sesi tersimpan yang lambat (server baru restart)
    // tidak boleh dihapus; sesi yang benar-benar dicabut dari HP datang sebagai loggedOut (401).
    if (!usedSavedSession) {
      try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch { }
    }
  }

  const needsStart =
    (connectionStatus === 'logged_out' || connectionStatus === 'error' || !sock) &&
    !isConnecting &&
    !reconnectTimer;
  if (needsStart) {
    console.log(`[WA Service] Auto-restarting from state '${connectionStatus}' on QR request...`);
    connectToWhatsApp().catch(err => console.error('[WA Service] Auto-restart error:', err));
  }

  if (!qrCodeImage) {
    return res.status(400).json({
      status: 'WAITING',
      message: lastError
        ? `QR belum siap. Koneksi ke WhatsApp gagal: ${lastError}`
        : isConnecting
          ? `QR Code sedang dibuat, menunggu server WhatsApp (${Math.round((Date.now() - connectStartedAt) / 1000)} detik)...`
          : 'QR Code sedang dibuat, silakan coba lagi beberapa detik.',
    });
  }

  // Wrapped in MPWA-compatible format so the UI can handle it uniformly
  res.json({ status: 'qrcode', qrcode: qrCodeImage });
});

// Send message
app.post('/send', async (req, res) => {
  const { phone, message } = req.body;

  if (!phone || !message) {
    return res.status(400).json({ status: false, message: 'Phone and message are required' });
  }

  if (connectionStatus !== 'connected' || !sock) {
    return res.status(503).json({
      status: false,
      message: `WhatsApp is not connected (status: ${connectionStatus})`,
    });
  }

  try {
    // Normalise to JID
    let jid = phone.replace(/[^0-9]/g, '');
    if (jid.startsWith('0')) jid = '62' + jid.substring(1);
    if (!jid.startsWith('62')) jid = '62' + jid;
    jid = jid + '@s.whatsapp.net';

    // Verify the number is on WhatsApp
    const [result] = await sock.onWhatsApp(jid);
    if (!result?.exists) {
      return res.status(400).json({ status: false, message: 'Nomor tidak terdaftar di WhatsApp' });
    }

    await sock.sendMessage(jid, { text: message });
    res.json({ status: true, message: 'Message sent successfully' });
  } catch (error) {
    console.error('[WA Service] Send error:', error);
    res.status(500).json({
      status: false,
      message: 'Failed to send message: ' + (error.message || 'Unknown error'),
    });
  }
});

// Restart / logout session — triggers new QR
app.post('/restart', async (req, res) => {
  console.log('[WA Service] Restart requested...');

  // Clear any pending reconnect
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  try {
    if (sock) {
      try { await sock.logout('Restart requested'); } catch { }
    }
    try { fs.rmSync(AUTH_DIR, { recursive: true, force: true }); } catch { }
  } catch (e) {
    console.error('[WA Service] Restart cleanup error:', e);
  }

  sock = null;
  isConnecting = false;
  connectionStatus = 'initializing';
  qrCodeImage = null;
  myNumber = null;

  setTimeout(() => {
    connectToWhatsApp().catch(err => console.error('[WA Service] Reconnect error:', err));
  }, 2000);

  res.json({ success: true, message: 'Session restarted — scan new QR code' });
});

// Dimatikan PM2 saat update: tutup socket tanpa logout supaya sesi tetap sah dan berkas kredensial selesai ditulis.
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[WA Service] ${signal} diterima, menutup koneksi tanpa logout`);
  if (reconnectTimer) clearTimeout(reconnectTimer);
  // Tunggu penulisan kredensial yang sedang berjalan selesai sebelum keluar.
  const done = () => { try { backupCreds(); } catch { } process.exit(0); };
  // PM2 bawaan mematikan paksa setelah 1,6 detik; selesaikan sebelum itu.
  Promise.race([pendingSave, new Promise((r) => setTimeout(r, 1000))]).then(() => {
    try { if (sock) sock.end(undefined); } catch { }
    setTimeout(done, 200);
  });
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

app.listen(PORT, '127.0.0.1', () => {
  console.log(`[WA Service] Listening on http://127.0.0.1:${PORT}`);
});
