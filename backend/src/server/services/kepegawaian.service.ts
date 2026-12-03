import { NextRequest } from 'next/server';
import { logActivity } from '@/server/services/activity-log.service';

export const EMPLOYEE_TYPES = ['TECHNICIAN', 'COLLECTOR', 'OFFICE'] as const;
export type EmployeeType = (typeof EMPLOYEE_TYPES)[number];

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isTime(v: unknown): v is string {
  return typeof v === 'string' && TIME_RE.test(v);
}

export function isEmployeeType(v: unknown): v is EmployeeType {
  return typeof v === 'string' && (EMPLOYEE_TYPES as readonly string[]).includes(v);
}

/** 'YYYY-MM-DD' -> Date at UTC midnight (matches a @db.Date column). Null when invalid. */
export function parseDateOnly(v: unknown): Date | null {
  if (typeof v !== 'string' || !DATE_RE.test(v)) return null;
  const d = new Date(`${v}T00:00:00.000Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null;
  return d;
}

export function toDateOnlyString(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

/** Whole number inside [min, max], or null when it is not one. */
export function intInRange(v: unknown, min: number, max: number): number | null {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

/** Account type for a new employee, from the admin_users role. */
export function employeeTypeForRole(role: string): EmployeeType {
  if (role === 'COLLECTOR') return 'COLLECTOR';
  if (role === 'TECHNICIAN') return 'TECHNICIAN';
  return 'OFFICE';
}

interface AuditInput {
  authCheck: { userId: string; session: { user?: unknown } };
  req: NextRequest;
  action: string;
  description: string;
  metadata?: Record<string, unknown>;
}

/** One activity-log line for a change made in the Kepegawaian pages. */
export async function auditKepegawaian({ authCheck, req, action, description, metadata }: AuditInput) {
  const user = authCheck.session.user as { username?: string; role?: string } | undefined;
  await logActivity({
    userId: authCheck.userId,
    username: user?.username || 'Admin',
    userRole: user?.role,
    action,
    description,
    module: 'kepegawaian',
    status: 'success',
    request: req,
    metadata,
  });
}

export interface ShiftInput {
  name: string;
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  isOnCall: boolean;
  lateGraceMinutes: number;
  earlyGraceMinutes: number;
  checkInOpenMinutes: number;
  requirePhoto: boolean;
  requireGeofence: boolean;
  workLocationId: string | null;
}

/**
 * Validate a shift body (create: all fields default; update: merged over the
 * current row by the caller). Returns the clean data or an error message.
 */
export function parseShiftBody(body: Record<string, unknown>): { data: ShiftInput } | { error: string } {
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
  if (!name) return { error: 'Nama shift wajib diisi' };
  if (!isTime(body.startTime) || !isTime(body.endTime)) return { error: 'Jam mulai dan selesai harus berformat HH:mm' };

  const isOnCall = !!body.isOnCall;
  const startTime = body.startTime;
  // Siaga 24 jam always ends where it starts, the next day.
  const endTime = isOnCall ? startTime : body.endTime;
  if (!isOnCall && endTime === startTime) {
    return { error: 'Jam selesai tidak boleh sama dengan jam mulai. Untuk 24 jam pilih Siaga 24 jam.' };
  }
  const crossesMidnight = isOnCall ? true : endTime < startTime;

  const late = body.lateGraceMinutes === undefined ? 15 : intInRange(body.lateGraceMinutes, 0, 240);
  const early = body.earlyGraceMinutes === undefined ? 15 : intInRange(body.earlyGraceMinutes, 0, 240);
  const open = body.checkInOpenMinutes === undefined ? 60 : intInRange(body.checkInOpenMinutes, 0, 720);
  if (late === null) return { error: 'Toleransi terlambat harus 0 sampai 240 menit' };
  if (early === null) return { error: 'Toleransi pulang cepat harus 0 sampai 240 menit' };
  if (open === null) return { error: 'Absen dibuka 0 sampai 720 menit sebelum shift' };

  return {
    data: {
      name,
      startTime,
      endTime,
      crossesMidnight,
      isOnCall,
      lateGraceMinutes: late,
      earlyGraceMinutes: early,
      checkInOpenMinutes: open,
      requirePhoto: body.requirePhoto === undefined ? true : !!body.requirePhoto,
      requireGeofence: !!body.requireGeofence,
      workLocationId: body.workLocationId ? String(body.workLocationId) : null,
    },
  };
}
