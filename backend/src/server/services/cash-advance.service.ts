import 'server-only';
import { prisma } from '@/server/db/client';
import { ADVANCE_MAX_INSTALLMENTS, installmentOf, rupiah } from '@/server/services/payroll.service';

export class AdvanceError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** One advance may be open per employee: requested, approved, or disbursed and not yet repaid. */
export const OPEN_STATUSES = ['REQUESTED', 'APPROVED', 'DISBURSED'];

export interface NewAdvanceInput {
  employeeId: string;
  amount: unknown;
  installments: unknown;
  reason: unknown;
  source: 'ADMIN' | 'APP';
  requestedBy: string;
}

export async function createAdvance(input: NewAdvanceInput) {
  const amount = rupiah(input.amount);
  const installments = typeof input.installments === 'number' ? input.installments : Number(input.installments ?? 1);
  if (amount === null || amount < 1000) throw new AdvanceError(400, 'Jumlah kasbon minimal Rp 1.000 dan berupa bilangan bulat');
  if (!Number.isInteger(installments) || installments < 1 || installments > ADVANCE_MAX_INSTALLMENTS) {
    throw new AdvanceError(400, `Cicilan 1 sampai ${ADVANCE_MAX_INSTALLMENTS} bulan`);
  }
  const reason = typeof input.reason === 'string' && input.reason.trim() ? input.reason.trim().slice(0, 255) : null;

  const employee = await prisma.employee.findUnique({
    where: { id: input.employeeId },
    select: { id: true, isActive: true, technicianId: true, adminUserId: true },
  });
  if (!employee || !employee.isActive) throw new AdvanceError(404, 'Karyawan tidak ditemukan atau tidak aktif');

  const open = await prisma.cashAdvance.findFirst({ where: { employeeId: employee.id, status: { in: OPEN_STATUSES } }, select: { id: true, status: true } });
  if (open) throw new AdvanceError(409, 'Masih ada kasbon yang berjalan. Selesaikan dulu sebelum mengajukan lagi');

  const name = employee.technicianId
    ? (await prisma.technician.findUnique({ where: { id: employee.technicianId }, select: { name: true } }))?.name
    : employee.adminUserId
      ? (await prisma.adminUser.findUnique({ where: { id: employee.adminUserId }, select: { name: true } }))?.name
      : null;

  return prisma.cashAdvance.create({
    data: {
      employeeId: employee.id,
      employeeName: name || '(akun dihapus)',
      amount,
      installments,
      monthlyInstallment: installmentOf(amount, installments),
      reason,
      source: input.source,
      requestedBy: input.requestedBy,
    },
  });
}
