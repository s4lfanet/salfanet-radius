const MINUTE = 60_000;
/** Jeda sebelum percobaan ke-n; setelah itu tiap jam. */
const DELAYS_MIN = [5, 5, 10, 15, 30, 60];
export const WA_RETRY_WINDOW_MS = 24 * 60 * MINUTE;

/** Waktu percobaan berikutnya, atau null bila sudah lewat 24 jam sejak pesan diantrekan. */
export function nextWaRetry(failedRetries: number, queuedAt: Date, now: Date): Date | null {
  const delay = DELAYS_MIN[Math.min(failedRetries, DELAYS_MIN.length - 1)] * MINUTE;
  const next = new Date(now.getTime() + delay);
  return next.getTime() - queuedAt.getTime() > WA_RETRY_WINDOW_MS ? null : next;
}

/** Gagal karena nomornya, bukan karena gateway: tidak perlu memberi tahu admin bahwa WhatsApp mati. */
export function isRecipientError(message: string): boolean {
  return /tidak terdaftar|not registered|not on whatsapp|invalid (phone|number|target|recipient)|target.{0,12}(invalid|input)/i.test(message);
}

/**
 * Permintaan sudah sampai ke penyedia tetapi hasilnya tidak diketahui. Pesan bisa saja terkirim,
 * jadi tidak boleh diulang atau dialihkan ke penyedia lain: penerima akan mendapat pesan ganda.
 * Gateway yang jelas terputus (503, koneksi ditolak) tidak termasuk.
 */
export function isUncertainDelivery(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === 'TimeoutError' || error.name === 'AbortError') return true;
  // Balasan bukan JSON. Halaman HTML biasanya berarti alamat API salah, jadi tetap dihitung gagal.
  if (error.name === 'SyntaxError') return !error.message.includes("'<'");
  const code = (error as { cause?: { code?: string } }).cause?.code;
  if (code && ['ECONNRESET', 'UND_ERR_SOCKET', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT'].includes(code)) return true;
  return /error:? 504\b|Baileys API error: 500 .*timed out/i.test(error.message);
}
