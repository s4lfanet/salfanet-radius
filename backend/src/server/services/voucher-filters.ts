/**
 * Filter voucher hotspot yang saling menyesuaikan (faceted).
 * Pilihan setiap dropdown dihitung dari filter lain yang sedang aktif, bukan dari semua voucher:
 * memilih Agen A membuat dropdown Batch, Profil, dan Router hanya berisi data milik Agen A.
 */
export interface VoucherFilterParams {
  profileId?: string | null;
  batchCode?: string | null;
  status?: string | null;
  routerId?: string | null;
  agentId?: string | null;
  search?: string | null;
}

export type VoucherFilterKey = 'profileId' | 'batchCode' | 'status' | 'routerId' | 'agentId';

const STATUSES = ['WAITING', 'ACTIVE', 'EXPIRED'];
const active = (v?: string | null) => !!v && v !== 'all';

/** Kondisi Prisma dari filter; `exclude` melewatkan satu filter (untuk menghitung pilihan dropdown itu sendiri). */
export function buildVoucherWhere(params: VoucherFilterParams, exclude?: VoucherFilterKey): Record<string, unknown> {
  const where: Record<string, unknown> = {};
  if (exclude !== 'profileId' && active(params.profileId)) where.profileId = params.profileId;
  if (exclude !== 'batchCode' && active(params.batchCode)) where.batchCode = params.batchCode;
  if (exclude !== 'routerId' && active(params.routerId)) where.routerId = params.routerId;
  if (exclude !== 'agentId' && active(params.agentId)) where.agentId = params.agentId;
  if (exclude !== 'status' && active(params.status) && STATUSES.includes(params.status as string)) {
    where.status = params.status;
  }
  if (params.search && params.search.trim()) where.code = { contains: params.search.trim() };
  return where;
}
