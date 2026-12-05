import { createHash } from 'crypto';
import type { PrismaClient } from '@prisma/client';

/**
 * Default isolation templates (WhatsApp, email, landing page), restyled to the
 * web app's Azure/brand look (#465fff). Written for readability on a phone:
 * short lines, one clear action (pay), steps, and contact options.
 */

const WA = `⚠️ *Layanan Internet Diisolir*

Halo *{{customerName}}*,
masa berlangganan Anda berakhir pada *{{expiredDate}}*, sehingga layanan dibatasi sementara.

*Akun Anda*
• ID Pelanggan: {{customerId}}
• Username: {{username}}
• Paket: {{profileName}}
• Tagihan: {{totalUnpaid}}

*Cara mengaktifkan kembali*
1. Bayar tagihan lewat link di bawah
2. Matikan lalu nyalakan lagi koneksi atau router
3. Internet aktif otomatis setelah pembayaran terverifikasi

💳 *Bayar sekarang*
{{paymentLink}}

Selama diisolir, kecepatan dibatasi ke {{rateLimit}}.

Butuh bantuan?
📞 {{companyPhone}}
✉️ {{companyEmail}}

Terima kasih,
*{{companyName}}*`;

const EMAIL = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Layanan Internet Diisolir</title>
</head>
<body style="margin:0;padding:0;background:#f2f4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1d2939;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f4f7;padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e4e7ec;">
  <tr><td style="background:#465fff;padding:28px 28px 24px;color:#ffffff;">
    <div style="font-size:13px;font-weight:600;opacity:.85;">{{companyName}}</div>
    <div style="font-size:22px;font-weight:800;line-height:1.3;margin-top:6px;">Layanan internet Anda diisolir</div>
  </td></tr>
  <tr><td style="padding:24px 28px 8px;font-size:15px;line-height:1.6;">
    Halo <strong>{{customerName}}</strong>,<br>
    masa berlangganan Anda berakhir pada <strong>{{expiredDate}}</strong>, sehingga layanan dibatasi sementara. Lakukan pembayaran untuk mengaktifkannya kembali.
  </td></tr>
  <tr><td style="padding:12px 28px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;border:1px solid #e4e7ec;border-radius:12px;font-size:14px;">
      <tr><td style="padding:12px 16px;color:#667085;width:42%;">ID Pelanggan</td><td style="padding:12px 16px;font-weight:600;">{{customerId}}</td></tr>
      <tr><td style="padding:12px 16px;color:#667085;border-top:1px solid #e4e7ec;">Username</td><td style="padding:12px 16px;font-weight:600;border-top:1px solid #e4e7ec;">{{username}}</td></tr>
      <tr><td style="padding:12px 16px;color:#667085;border-top:1px solid #e4e7ec;">Paket</td><td style="padding:12px 16px;font-weight:600;border-top:1px solid #e4e7ec;">{{profileName}}</td></tr>
      <tr><td style="padding:12px 16px;color:#667085;border-top:1px solid #e4e7ec;">Total tagihan</td><td style="padding:12px 16px;font-weight:800;color:#d92d20;border-top:1px solid #e4e7ec;">{{totalUnpaid}}</td></tr>
    </table>
  </td></tr>
  <tr><td align="center" style="padding:16px 28px 8px;">
    <a href="{{paymentLink}}" style="display:inline-block;background:#465fff;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:14px 32px;border-radius:12px;">Bayar sekarang</a>
  </td></tr>
  <tr><td align="center" style="padding:8px 28px 4px;font-size:12px;color:#667085;">Atau pindai QR untuk membuka link pembayaran</td></tr>
  <tr><td align="center" style="padding:8px 28px 16px;"><img src="{{qrCodeImage}}" alt="QR pembayaran" width="140" height="140" style="display:block;border:1px solid #e4e7ec;border-radius:12px;padding:6px;"></td></tr>
  <tr><td style="padding:8px 28px 20px;font-size:14px;line-height:1.7;">
    <div style="font-weight:700;margin-bottom:6px;">Cara mengaktifkan kembali</div>
    1. Bayar tagihan lewat tombol di atas<br>
    2. Matikan lalu nyalakan lagi koneksi atau router<br>
    3. Internet aktif otomatis setelah pembayaran terverifikasi
    <div style="color:#667085;font-size:13px;margin-top:10px;">Selama diisolir, kecepatan dibatasi ke {{rateLimit}}.</div>
  </td></tr>
  <tr><td style="background:#f9fafb;border-top:1px solid #e4e7ec;padding:18px 28px;font-size:13px;line-height:1.7;color:#667085;text-align:center;">
    Butuh bantuan? Hubungi kami<br>
    <strong style="color:#1d2939;">{{companyPhone}}</strong> &nbsp;•&nbsp; {{companyEmail}}
  </td></tr>
</table>
<div style="font-size:12px;color:#98a2b3;margin-top:14px;">&copy; {{companyName}}</div>
</td></tr>
</table>
</body>
</html>`;

const HTML_PAGE = `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Layanan Internet Diisolir - {{companyName}}</title>
<style>
  :root { --brand:#465fff; --bg:#f2f4f7; --card:#ffffff; --text:#1d2939; --muted:#667085; --line:#e4e7ec; --soft:#f9fafb; --danger:#d92d20; --warn-bg:#fffaeb; --warn-line:#fedf89; --warn-text:#93370d; }
  @media (prefers-color-scheme: dark) { :root { --bg:#0b1220; --card:#141e30; --text:#f8fafc; --muted:#98a2b3; --line:#27334a; --soft:#101a2b; --danger:#f97066; --warn-bg:#2a2010; --warn-line:#5c4417; --warn-text:#fec84b; } }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif; background:var(--bg); color:var(--text); line-height:1.6; min-height:100vh; display:flex; justify-content:center; padding:20px 14px 32px; }
  .wrap { width:100%; max-width:480px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:20px; overflow:hidden; }
  .head { background:var(--brand); color:#fff; padding:26px 22px 22px; }
  .brand { font-size:13px; font-weight:600; opacity:.85; }
  h1 { font-size:22px; line-height:1.3; margin-top:6px; font-weight:800; }
  .badge { display:inline-block; margin-top:12px; background:rgba(255,255,255,.18); border-radius:999px; padding:4px 12px; font-size:12px; font-weight:700; }
  .body { padding:20px 22px 24px; }
  .notice { background:var(--warn-bg); border:1px solid var(--warn-line); color:var(--warn-text); border-radius:12px; padding:12px 14px; font-size:14px; }
  .rows { margin-top:16px; border:1px solid var(--line); border-radius:12px; background:var(--soft); }
  .row { display:flex; justify-content:space-between; gap:12px; padding:11px 14px; font-size:14px; }
  .row + .row { border-top:1px solid var(--line); }
  .row span:first-child { color:var(--muted); }
  .row span:last-child { font-weight:600; text-align:right; word-break:break-word; }
  .row.total span:last-child { color:var(--danger); font-weight:800; }
  .cta { display:block; margin-top:18px; background:var(--brand); color:#fff; text-align:center; text-decoration:none; font-weight:700; font-size:16px; padding:15px; border-radius:12px; }
  .qr { text-align:center; margin-top:16px; font-size:12px; color:var(--muted); }
  .qr img { display:block; margin:8px auto 0; width:140px; height:140px; background:#fff; border:1px solid var(--line); border-radius:12px; padding:6px; }
  h2 { font-size:15px; margin:22px 0 8px; font-weight:700; }
  ol { padding-left:20px; font-size:14px; }
  ol li { margin-bottom:4px; }
  .limit { margin-top:8px; font-size:13px; color:var(--muted); }
  .help { margin-top:16px; display:flex; gap:10px; }
  .help a { flex:1; text-align:center; text-decoration:none; font-weight:600; font-size:14px; color:var(--text); border:1px solid var(--line); border-radius:12px; padding:11px 8px; background:var(--card); }
  .foot { text-align:center; font-size:12px; color:var(--muted); margin-top:16px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div class="head">
      <div class="brand">{{companyName}}</div>
      <h1>Layanan internet Anda diisolir</h1>
      <span class="badge">Menunggu pembayaran</span>
    </div>
    <div class="body">
      <div class="notice">Halo <strong>{{customerName}}</strong>, masa berlangganan Anda berakhir pada <strong>{{expiredDate}}</strong>. Bayar tagihan untuk mengaktifkan kembali layanan.</div>
      <div class="rows">
        <div class="row"><span>ID Pelanggan</span><span>{{customerId}}</span></div>
        <div class="row"><span>Username</span><span>{{username}}</span></div>
        <div class="row"><span>Paket</span><span>{{profileName}}</span></div>
        <div class="row total"><span>Total tagihan</span><span>{{totalUnpaid}}</span></div>
      </div>
      <a class="cta" href="{{paymentLink}}" target="_top">Bayar sekarang</a>
      <div class="qr">Atau pindai QR dengan HP lain<img src="{{qrCodeImage}}" alt="QR pembayaran"></div>
      <h2>Cara mengaktifkan kembali</h2>
      <ol>
        <li>Bayar tagihan lewat tombol di atas</li>
        <li>Matikan lalu nyalakan lagi koneksi atau router</li>
        <li>Internet aktif otomatis setelah pembayaran terverifikasi</li>
      </ol>
      <div class="limit">Selama diisolir, kecepatan dibatasi ke {{rateLimit}}.</div>
      <div class="help">
        <a href="https://wa.me/{{companyPhoneClean}}" target="_blank" rel="noopener">WhatsApp</a>
        <a href="mailto:{{companyEmail}}">Email</a>
      </div>
    </div>
  </div>
  <div class="foot">{{companyPhone}} &nbsp;•&nbsp; &copy; {{companyName}}</div>
</div>
</body>
</html>`;

const VARIABLES = {
  customerName: 'Nama pelanggan',
  customerId: 'ID pelanggan',
  username: 'Username PPPoE',
  phoneNumber: 'Nomor HP pelanggan',
  profileName: 'Nama paket',
  area: 'Area pelanggan',
  address: 'Alamat pelanggan',
  expiredDate: 'Tanggal expired',
  totalUnpaid: 'Total tagihan belum dibayar',
  rateLimit: 'Batas kecepatan saat isolir',
  paymentLink: 'Link pembayaran',
  qrCode: 'Link pembayaran untuk QR',
  qrCodeImage: 'URL gambar QR',
  companyName: 'Nama perusahaan',
  companyPhone: 'Telepon perusahaan',
  companyPhoneClean: 'Telepon format 62... (wa.me)',
  companyEmail: 'Email perusahaan',
  companyWebsite: 'Website perusahaan',
};

export const ISOLATION_DEFAULTS = [
  { id: 'isolation-wa-default', type: 'whatsapp' as const, name: 'Default WhatsApp Isolation Notice', subject: null as string | null, message: WA },
  { id: 'isolation-email-default', type: 'email' as const, name: 'Default Email Isolation Notice', subject: '⚠️ Layanan Internet Diisolir - {{username}}', message: EMAIL },
  { id: 'isolation-html-default', type: 'html_page' as const, name: 'Default HTML Landing Page', subject: null as string | null, message: HTML_PAGE },
];

/** sha256 of the previous built-in default messages, to tell "untouched default" from "edited by admin". */
const LEGACY_HASHES: Record<string, string> = {
  'isolation-wa-default': '0f4fcdea8f9c1bced19ad9e5e74d2b8e91aa33461ae8a1dc8641c39b02f3887b',
  'isolation-email-default': 'd40325f9c1841780c9c443b1e1ffe9b3b45baa64b5a23a57c1796fd3b8c2dccb',
  'isolation-html-default': 'da0064f11834a5078fcdae050b13c10da93f56af8e6e247c4178854efeccdc17',
};

const sha = (s: string) => createHash('sha256').update(s).digest('hex');

/**
 * Creates missing default templates and upgrades the ones still identical to
 * the old built-in text. A template an admin edited is never touched.
 */
export async function syncIsolationTemplateDefaults(prisma: PrismaClient): Promise<void> {
  for (const d of ISOLATION_DEFAULTS) {
    const existing = await prisma.isolationTemplate.findUnique({ where: { id: d.id } });
    if (!existing) {
      await prisma.isolationTemplate.create({
        data: { id: d.id, type: d.type, name: d.name, subject: d.subject, message: d.message, variables: VARIABLES, isActive: true },
      });
      console.log(`[isolation-templates] created ${d.id}`);
    } else if (sha(existing.message) === LEGACY_HASHES[d.id]) {
      await prisma.isolationTemplate.update({
        where: { id: d.id },
        data: { subject: d.subject, message: d.message, variables: VARIABLES },
      });
      console.log(`[isolation-templates] upgraded ${d.id}`);
    } else {
      console.log(`[isolation-templates] kept customized ${d.id}`);
    }
  }
}
