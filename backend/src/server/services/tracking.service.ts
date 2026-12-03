import 'server-only';
import { prisma } from '@/server/db/client';
import { distanceMeters, isLatLng } from '@/server/services/kepegawaian.service';

export const CONSENT_VERSION = '1.0';
export const MAX_BATCH = 200;
/** A person whose last point is older than this is shown as offline on the live map. */
export const STALE_MINUTES = 10;
/** Faster than this between two points is flagged as a jump (about 200 km/h). */
const MAX_PLAUSIBLE_MS = 55;

type Employee = { id: string; trackingEnabled: boolean; isActive: boolean };

export interface TrackingState {
  active: boolean;
  /** Why tracking is off, for the phone to show: NO_CONSENT, DISABLED, NOT_ON_SHIFT, ON_BREAK. */
  reason: 'NO_CONSENT' | 'DISABLED' | 'NOT_ON_SHIFT' | 'ON_BREAK' | null;
  attendanceId: string | null;
  consentVersion: string;
}

/** Whether this employee's phone should be sending points right now. */
export async function trackingState(employee: Employee, now = new Date()): Promise<TrackingState> {
  const base = { consentVersion: CONSENT_VERSION, attendanceId: null as string | null };
  if (!employee.trackingEnabled || !employee.isActive) return { ...base, active: false, reason: 'DISABLED' };

  const consent = await prisma.trackingConsent.findFirst({
    where: { employeeId: employee.id, revokedAt: null, version: CONSENT_VERSION },
    select: { id: true },
  });
  if (!consent) return { ...base, active: false, reason: 'NO_CONSENT' };

  const open = await prisma.attendance.findFirst({
    where: { employeeId: employee.id, checkInAt: { not: null }, checkOutAt: null, status: { in: ['PRESENT', 'LATE'] } },
    orderBy: { workDate: 'desc' },
    select: { id: true, scheduledEnd: true },
  });
  // A shift left open for more than a day past its end no longer counts.
  if (!open || (open.scheduledEnd && now.getTime() - open.scheduledEnd.getTime() > 86400000)) {
    return { ...base, active: false, reason: 'NOT_ON_SHIFT' };
  }
  const onBreak = await prisma.attendanceBreak.findFirst({ where: { attendanceId: open.id, endedAt: null }, select: { id: true } });
  if (onBreak) return { ...base, attendanceId: open.id, active: false, reason: 'ON_BREAK' };
  return { ...base, attendanceId: open.id, active: true, reason: null };
}

export interface IncomingPoint {
  lat: number;
  lng: number;
  accuracy: number | null;
  speed: number | null;
  battery: number | null;
  mock: boolean;
  recordedAt: Date;
}

/** Validates the raw body points. Drops bad ones; never throws on a single bad point. */
export function parsePoints(raw: unknown, now = new Date()): IncomingPoint[] {
  if (!Array.isArray(raw)) return [];
  const out: IncomingPoint[] = [];
  const oldest = now.getTime() - 24 * 3600000;
  const newest = now.getTime() + 5 * 60000;
  for (const p of raw.slice(0, MAX_BATCH)) {
    if (!p || typeof p !== 'object') continue;
    const o = p as Record<string, unknown>;
    if (!isLatLng(o.lat, o.lng)) continue;
    const at = new Date(String(o.recordedAt));
    if (Number.isNaN(at.getTime()) || at.getTime() < oldest || at.getTime() > newest) continue;
    const num = (v: unknown, min: number, max: number) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);
    out.push({
      lat: o.lat as number,
      lng: o.lng as number,
      accuracy: num(o.accuracy, 0, 100000),
      speed: num(o.speed, 0, 1000),
      battery: (() => { const b = num(o.battery, 0, 100); return b === null ? null : Math.round(b); })(),
      mock: o.mock === true,
      recordedAt: at,
    });
  }
  return out.sort((a, b) => a.recordedAt.getTime() - b.recordedAt.getTime());
}

/** Stores a batch for an employee on an open, tracked shift. Returns how many were kept. */
export async function storePoints(employeeId: string, attendanceId: string, points: IncomingPoint[]): Promise<number> {
  if (points.length === 0) return 0;
  const last = await prisma.locationPing.findFirst({
    where: { employeeId, attendanceId },
    orderBy: { recordedAt: 'desc' },
    select: { latitude: true, longitude: true, recordedAt: true },
  });
  let prev = last ? { lat: last.latitude, lng: last.longitude, at: last.recordedAt } : null;
  const rows = points.map((p) => {
    let flag: string | null = null;
    if (prev && p.recordedAt > prev.at) {
      const secs = (p.recordedAt.getTime() - prev.at.getTime()) / 1000;
      if (secs > 0 && distanceMeters(prev.lat, prev.lng, p.lat, p.lng) / secs > MAX_PLAUSIBLE_MS) flag = 'JUMP';
    }
    prev = { lat: p.lat, lng: p.lng, at: p.recordedAt };
    return {
      employeeId,
      attendanceId,
      latitude: p.lat,
      longitude: p.lng,
      accuracy: p.accuracy,
      speed: p.speed,
      battery: p.battery,
      isMock: p.mock,
      flag: p.mock ? 'MOCK' : flag,
      recordedAt: p.recordedAt,
    };
  });
  const res = await prisma.locationPing.createMany({ data: rows });
  return res.count;
}

/** Deletes raw points older than the retention period, in batches. */
export async function purgeOldPings(days = 90): Promise<number> {
  const cutoff = new Date(Date.now() - days * 86400000);
  let total = 0;
  for (let i = 0; i < 200; i++) {
    const n = Number(await prisma.$executeRaw`DELETE FROM location_pings WHERE recorded_at < ${cutoff} LIMIT 5000`);
    total += n;
    if (n < 5000) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  return total;
}
