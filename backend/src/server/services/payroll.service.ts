import { parseDateOnly } from '@/server/services/kepegawaian.service';

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
export const MAX_AMOUNT = 1_000_000_000;

export function isMonth(v: unknown): v is string {
  return typeof v === 'string' && MONTH_RE.test(v);
}

/** First and last day (date-only, UTC) of 'YYYY-MM'. */
export function monthRange(month: string): { from: Date; to: Date } {
  const from = parseDateOnly(`${month}-01`)!;
  const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + 1, 1));
  return { from, to: new Date(next.getTime() - 86400000) };
}

/** Whole rupiah in [0, MAX_AMOUNT], or null. */
export function rupiah(v: unknown): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= MAX_AMOUNT ? n : null;
}

export interface Profile {
  baseSalary: number;
  mealPerDay: number;
  transportPerDay: number;
  fixedAllowance: number;
  absentDeductionPerDay: number;
  lateDeductionPerMinute: number;
}

export interface AttendanceDay {
  status: string;
  lateMinutes: number;
}

export interface Line {
  kind: 'EARNING' | 'DEDUCTION';
  code: string;
  label: string;
  amount: number;
}

export interface PayslipCalc {
  scheduledDays: number;
  presentDays: number;
  lateMinutes: number;
  leaveDays: number;
  absentDays: number;
  unrecordedDays: number;
  lines: Line[];
}

/**
 * Pay lines for one employee and month from the profile and attendance rows.
 * Present and late days earn meal and transport. Leave and sick are paid without deduction.
 * Absent days and late minutes are deducted only when the profile sets a rate (0 by default).
 * Rostered days with no record are counted for information and never deducted.
 */
export function calcPayslip(profile: Profile, attendance: AttendanceDay[], scheduledDays: number): PayslipCalc {
  let present = 0, leave = 0, absent = 0, lateMin = 0;
  for (const a of attendance) {
    if (a.status === 'PRESENT' || a.status === 'LATE') {
      present += 1;
      lateMin += a.lateMinutes;
    } else if (a.status === 'LEAVE' || a.status === 'SICK') leave += 1;
    else if (a.status === 'ABSENT') absent += 1;
  }
  const recorded = attendance.filter((a) => a.status !== 'OFF').length;
  const unrecorded = Math.max(0, scheduledDays - recorded);

  const lines: Line[] = [];
  const add = (kind: Line['kind'], code: string, label: string, amount: number) => {
    if (amount > 0) lines.push({ kind, code, label, amount });
  };
  add('EARNING', 'BASE', 'Gaji pokok', profile.baseSalary);
  add('EARNING', 'FIXED', 'Tunjangan tetap', profile.fixedAllowance);
  add('EARNING', 'MEAL', `Uang makan (${present} hari)`, profile.mealPerDay * present);
  add('EARNING', 'TRANSPORT', `Uang transport (${present} hari)`, profile.transportPerDay * present);
  add('DEDUCTION', 'ABSENT', `Potongan alpha (${absent} hari)`, profile.absentDeductionPerDay * absent);
  add('DEDUCTION', 'LATE', `Potongan terlambat (${lateMin} menit)`, profile.lateDeductionPerMinute * lateMin);

  return { scheduledDays, presentDays: present, lateMinutes: lateMin, leaveDays: leave, absentDays: absent, unrecordedDays: unrecorded, lines };
}

/** Totals from lines. Net can go below zero only if lines say so; callers cap deductions they add. */
export function totals(lines: Pick<Line, 'kind' | 'amount'>[]) {
  let gross = 0, deduction = 0;
  for (const l of lines) {
    if (l.kind === 'EARNING') gross += l.amount;
    else deduction += l.amount;
  }
  return { grossAmount: gross, deductionAmount: deduction, netAmount: gross - deduction };
}

// ---------------------------------------------------------------------------
// Kasbon
// ---------------------------------------------------------------------------

export const ADVANCE_MAX_INSTALLMENTS = 12;

export interface ActiveAdvance {
  id: string;
  amount: number;
  repaidAmount: number;
  monthlyInstallment: number;
}

/** Equal monthly installment, rounded up to whole rupiah. */
export function installmentOf(amount: number, installments: number): number {
  return Math.ceil(amount / installments);
}

/**
 * Installments to take from one slip. Each advance gives min(monthly installment, still owed),
 * and the sum never exceeds the pay left after other lines, so a slip never goes negative
 * because of kasbon. Whatever is not taken stays owed for the next month.
 */
export function planKasbon(advances: ActiveAdvance[], netBeforeKasbon: number): { advanceId: string; amount: number }[] {
  let room = Math.max(0, netBeforeKasbon);
  const out: { advanceId: string; amount: number }[] = [];
  for (const a of advances) {
    const owed = a.amount - a.repaidAmount;
    if (owed <= 0 || room <= 0) continue;
    const take = Math.min(a.monthlyInstallment, owed, room);
    if (take > 0) {
      out.push({ advanceId: a.id, amount: take });
      room -= take;
    }
  }
  return out;
}
