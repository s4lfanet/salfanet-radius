/** Reads what a MikroTik router says about a voucher (local/API mode). */

/**
 * A hotspot user has been used when it is online now, when the on-login script made its
 * expiry scheduler, or when RouterOS has counted uptime for it. Uptime covers users who
 * logged out before the status check ran.
 */
export function isUsedOnRouter(input: { isActive: boolean; hasScheduler: boolean; uptime?: string }): boolean {
  if (input.isActive || input.hasScheduler) return true
  return !!input.uptime && !/^(0s|00:00:00)$/.test(input.uptime)
}

/**
 * Parses one sales line written by the on-login script:
 * user/price/sales/date/time/phone/seller. Before RouterOS 7.10 the date is
 * "dec/30/2026", which adds two more "/", so the time is found by its shape.
 */
export function parseSaleLine(line: string) {
  const parts = line.split('/').map((p) => p.trim())
  const t = parts.findIndex((p) => /^\d{2}:\d{2}:\d{2}$/.test(p))
  if (parts.length < 6 || !parts[0] || t < 0) return null
  return {
    username: parts[0],
    costPrice: parseFloat(parts[1]) || 0,
    sellingPrice: parseFloat(parts[2]) || 0,
    saleTime: parts[t],
    phone: parts[t + 1] || '',
    seller: parts[t + 2] || '',
  }
}
