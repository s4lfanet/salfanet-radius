import { describe, it, expect } from 'vitest';
import { nextWaRetry, isRecipientError, WA_RETRY_WINDOW_MS } from '../src/server/services/notifications/wa-retry-schedule';

const t0 = new Date('2026-12-26T10:00:00Z');

describe('nextWaRetry', () => {
  it('mulai 5 menit lalu melambat sampai tiap jam', () => {
    expect([0, 1, 2, 3, 4, 5, 20].map((n) => (nextWaRetry(n, t0, t0)!.getTime() - t0.getTime()) / 60_000)).toEqual([5, 5, 10, 15, 30, 60, 60]);
  });

  it('berhenti setelah 24 jam', () => {
    expect(nextWaRetry(9, t0, new Date(t0.getTime() + WA_RETRY_WINDOW_MS - 61 * 60_000))).not.toBeNull();
    expect(nextWaRetry(9, t0, new Date(t0.getTime() + WA_RETRY_WINDOW_MS - 59 * 60_000))).toBeNull();
  });
});

describe('isRecipientError', () => {
  it('membedakan nomor salah dari gateway mati', () => {
    expect(isRecipientError('Baileys API error: 400 - Nomor tidak terdaftar di WhatsApp')).toBe(true);
    expect(isRecipientError('Baileys API error: 503 - WhatsApp is not connected (status: reconnecting)')).toBe(false);
    expect(isRecipientError('fetch failed')).toBe(false);
  });
});
