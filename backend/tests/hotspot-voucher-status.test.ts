import { describe, expect, it } from 'vitest'
import { isUsedOnRouter, parseSaleLine } from '../src/server/services/mikrotik/hotspot-voucher-status'

describe('isUsedOnRouter', () => {
  it('counts a user who already logged out', () => {
    expect(isUsedOnRouter({ isActive: false, hasScheduler: false, uptime: '12m3s' })).toBe(true)
  })
  it('leaves an unused user waiting', () => {
    expect(isUsedOnRouter({ isActive: false, hasScheduler: false, uptime: '0s' })).toBe(false)
    expect(isUsedOnRouter({ isActive: false, hasScheduler: false })).toBe(false)
  })
})

describe('parseSaleLine', () => {
  it('reads RouterOS 7.10+ dates', () => {
    expect(parseSaleLine('abc/1000/2000/2026-12-30/15:01:02/admin/x')).toMatchObject({ username: 'abc', saleTime: '15:01:02' })
  })
  it('reads dates with slashes from older RouterOS', () => {
    expect(parseSaleLine('abc/1000/2000/dec/30/2026/15:01:02/0812/Toko')).toMatchObject({ saleTime: '15:01:02', phone: '0812', seller: 'Toko' })
  })
  it('skips a line without a time', () => {
    expect(parseSaleLine('abc/1/2/3/4/5')).toBeNull()
  })
})
