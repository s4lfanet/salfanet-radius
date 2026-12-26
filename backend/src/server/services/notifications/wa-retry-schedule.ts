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
