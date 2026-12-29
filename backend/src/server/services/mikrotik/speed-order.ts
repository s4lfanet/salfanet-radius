/**
 * Rate limit MikroTik ditulis rx/tx dari sisi router: upload pelanggan dulu, lalu download.
 */
export function mikrotikRate(downloadMbps: number | string, uploadMbps: number | string): string {
  return `${uploadMbps}M/${downloadMbps}M`;
}

/** Tukar setiap pasangan a/b, termasuk burst, threshold, dan limit-at. */
export function swapPairs(value: string): string {
  return value.replace(/([^\s/]+)\/([^\s/]+)/g, '$2/$1');
}
