import { describe, it, expect, vi } from 'vitest';
import { createHmac } from 'crypto';
vi.mock('@/server/db/client', () => ({ prisma: {} }));
import { priceFor, readStatus, validSignature } from '../src/server/services/digiflazz.service';

describe('digiflazz', () => {
  it('hanya gagal yang tegas dianggap gagal', () => {
    expect(readStatus('Gagal')).toBe('FAILED');
    expect(readStatus('Sukses')).toBe('SUCCESS');
    expect(readStatus('Pending')).toBe('PENDING');
    expect(readStatus(undefined)).toBe('PENDING');
  });
  it('harga mengikuti jenis pembeli', () => {
    const markup = { agentMarkup: 200, customerMarkup: 1000 };
    expect(priceFor(10000, 'AGENT', markup)).toBe(10200);
    expect(priceFor(10000, 'CUSTOMER', markup)).toBe(11000);
    expect(priceFor(10000, 'ADMIN', markup)).toBe(11000);
  });
  it('webhook tanpa secret atau signature salah ditolak', () => {
    const good = 'sha1=' + createHmac('sha1', 'rahasia-uji').update('{}').digest('hex');
    expect(validSignature('{}', good, 'rahasia-uji')).toBe(true);
    expect(validSignature('{}', good, '')).toBe(false);
    expect(validSignature('{ }', good, 'rahasia-uji')).toBe(false);
    expect(validSignature('{}', null, 'rahasia-uji')).toBe(false);
  });
});
