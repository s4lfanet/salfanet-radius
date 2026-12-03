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

// ---------------------------------------------------------------------------
// Absensi
// ---------------------------------------------------------------------------

export const ATTENDANCE_STATUSES = ['PRESENT', 'LATE', 'LEAVE', 'SICK', 'ABSENT', 'OFF'] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

/** 'YYYY-MM-DD' of the given instant on the Asia/Jakarta calendar. */
export function wibDateString(at: Date): string {
  return new Date(at.getTime() + WIB_OFFSET_MS).toISOString().slice(0, 10);
}

/** Instant for 'HH:mm' on a date-only value, read as Asia/Jakarta time. */
export function wibInstant(workDate: Date, time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(workDate.getTime() + (h * 60 + m) * 60000 - WIB_OFFSET_MS);
}

export interface ShiftTimes {
  startTime: string;
  endTime: string;
  crossesMidnight: boolean;
  isOnCall: boolean;
}

/** Start and end instants of a shift that begins on workDate. On-call shifts last 24 hours. */
export function shiftWindow(workDate: Date, shift: ShiftTimes): { start: Date; end: Date } {
  const start = wibInstant(workDate, shift.startTime);
  let end = wibInstant(workDate, shift.endTime);
  if (shift.isOnCall) end = new Date(start.getTime() + 24 * 3600000);
  else if (shift.crossesMidnight || end <= start) end = new Date(end.getTime() + 24 * 3600000);
  return { start, end };
}

/** Distance in meters between two coordinates (haversine). */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function isLatLng(lat: unknown, lng: unknown): lat is number {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}
