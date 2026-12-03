import 'server-only';
import { NextRequest } from 'next/server';
import { randomUUID } from 'crypto';
import { writeFile } from 'fs/promises';
import { join } from 'path';
import { prisma } from '@/server/db/client';
import { verifyTechnician } from '@/server/auth/technician-auth';
import { verifyCollector } from '@/server/auth/collector-auth';
import { getUploadDir } from '@/lib/upload-dir';
import {
  distanceMeters,
  isLatLng,
  parseDateOnly,
  shiftWindow,
  wibDateString,
} from '@/server/services/kepegawaian.service';

export class AttendanceError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const employeeInclude = {
  defaultShift: { include: { workLocation: true } },
} as const;

/** Employee profile of whoever is signed in as technician or collector. Null when none. */
export async function employeeFromRequest(req: NextRequest) {
  const tech = await verifyTechnician(req);
  if (tech) {
    const where = tech.isAdminUser ? { adminUserId: tech.id } : { technicianId: tech.id };
    return prisma.employee.findFirst({ where, include: employeeInclude });
  }
  const collector = await verifyCollector(req);
  if (collector) {
    return prisma.employee.findFirst({ where: { adminUserId: collector.id }, include: employeeInclude });
  }
  return null;
}

type Employee = NonNullable<Awaited<ReturnType<typeof employeeFromRequest>>>;
type ShiftWithLocation = NonNullable<Employee['defaultShift']>;

interface Assignment {
  workDate: Date;
  shift: ShiftWithLocation;
  start: Date;
  end: Date;
}

async function shiftForDate(employee: Employee, workDate: Date): Promise<ShiftWithLocation | null> {
  const roster = await prisma.shiftRoster.findUnique({
    where: { employeeId_workDate: { employeeId: employee.id, workDate } },
    include: { shift: { include: { workLocation: true } } },
  });
  if (roster) return roster.shift.isActive ? roster.shift : null;
  return employee.defaultShift?.isActive ? employee.defaultShift : null;
}

/**
 * The attendance row this person is working on now (checked in, not out yet),
 * or the shift they can check in to. Night and 24-hour shifts that began
 * yesterday still count while their window is open.
 */
export async function currentState(employee: Employee, now = new Date()) {
  const today = parseDateOnly(wibDateString(now))!;
  const yesterday = new Date(today.getTime() - 86400000);

  const open = await prisma.attendance.findFirst({
    where: {
      employeeId: employee.id,
      workDate: { in: [yesterday, today] },
      checkInAt: { not: null },
      checkOutAt: null,
      status: { in: ['PRESENT', 'LATE'] },
    },
    orderBy: { workDate: 'desc' },
  });
  if (open) return { phase: 'IN' as const, attendance: open, assignment: null };

  for (const workDate of [yesterday, today]) {
    const existing = await prisma.attendance.findUnique({
      where: { employeeId_workDate: { employeeId: employee.id, workDate } },
    });
    if (existing) {
      if (workDate.getTime() === today.getTime()) return { phase: 'DONE' as const, attendance: existing, assignment: null };
      continue;
    }
    const shift = await shiftForDate(employee, workDate);
    if (!shift) continue;
    const { start, end } = shiftWindow(workDate, shift);
    // Yesterday's shift only matters while it is still running.
    if (workDate.getTime() === yesterday.getTime() && now >= end) continue;
    return { phase: 'READY' as const, attendance: null, assignment: { workDate, shift, start, end } as Assignment };
  }
  return { phase: 'NONE' as const, attendance: null, assignment: null };
}

export interface CapturedPoint {
  lat: number | null;
  lng: number | null;
  accuracy: number | null;
  mock: boolean;
  photo: string | null;
}

const PHOTO_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};
const MAX_PHOTO = 5 * 1024 * 1024;

/** Reads lat/lng/accuracy/mock and the selfie from a multipart request; stores the photo. */
export async function readPoint(req: NextRequest, requirePhoto: boolean): Promise<CapturedPoint> {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    throw new AttendanceError(400, 'Data tidak terbaca');
  }
  const num = (k: string) => {
    const v = form.get(k);
    if (typeof v !== 'string' || v.trim() === '') return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };
  const lat = num('lat');
  const lng = num('lng');
  const accuracy = num('accuracy');
  const mock = form.get('mock') === '1' || form.get('mock') === 'true';

  let photo: string | null = null;
  const file = form.get('photo');
  if (file && typeof file !== 'string' && file.size > 0) {
    const ext = PHOTO_TYPES[file.type];
    if (!ext) throw new AttendanceError(400, 'Foto harus berformat JPG, PNG, atau WebP');
    if (file.size > MAX_PHOTO) throw new AttendanceError(400, 'Ukuran foto maksimal 5MB');
    const month = wibDateString(new Date()).slice(0, 7);
    const name = `${randomUUID()}${ext}`;
    await writeFile(join(getUploadDir('attendance', month), name), Buffer.from(await file.arrayBuffer()));
    photo = `/uploads/attendance/${month}/${name}`;
  }
  if (requirePhoto && !photo) throw new AttendanceError(422, 'Foto selfie wajib dilampirkan');

  return {
    lat: lat !== null && lng !== null && isLatLng(lat, lng) ? lat : null,
    lng: lat !== null && lng !== null && isLatLng(lat, lng) ? lng : null,
    accuracy,
    mock,
    photo,
  };
}

/** Distance to the shift's work location, flags to review, and the geofence verdict. */
function judgePoint(shift: ShiftWithLocation, p: CapturedPoint) {
  const flags: string[] = [];
  let distance: number | null = null;
  if (p.mock) flags.push('MOCK_LOCATION');
  if (p.accuracy !== null && p.accuracy > 100) flags.push('LOW_ACCURACY');
  if (p.lat === null) flags.push('NO_LOCATION');

  const loc = shift.workLocation;
  if (loc && p.lat !== null && p.lng !== null) {
    distance = distanceMeters(p.lat, p.lng, loc.latitude, loc.longitude);
    if (distance > loc.radiusMeters) flags.push('OUTSIDE_RADIUS');
  }
  if (shift.requireGeofence) {
    if (p.lat === null) throw new AttendanceError(422, 'Lokasi belum terbaca. Aktifkan GPS lalu coba lagi');
    if (loc && distance !== null && distance > loc.radiusMeters) {
      throw new AttendanceError(422, `Anda ${distance} m dari ${loc.name}. Batas absen ${loc.radiusMeters} m`);
    }
  }
  return { flags, distance };
}

export async function checkIn(employee: Employee, req: NextRequest, now = new Date()) {
  if (!employee.isActive) throw new AttendanceError(403, 'Profil karyawan tidak aktif');
  const state = await currentState(employee, now);
  if (state.phase === 'IN') throw new AttendanceError(409, 'Anda sudah absen masuk. Silakan absen pulang');
  if (state.phase === 'DONE') throw new AttendanceError(409, 'Absen hari ini sudah selesai');
  if (state.phase === 'NONE' || !state.assignment) throw new AttendanceError(404, 'Tidak ada jadwal shift hari ini. Hubungi admin');

  const { workDate, shift, start, end } = state.assignment;
  const opensAt = new Date(start.getTime() - shift.checkInOpenMinutes * 60000);
  if (now < opensAt) throw new AttendanceError(409, 'Absen masuk belum dibuka untuk shift ini');
  if (now > end) throw new AttendanceError(409, 'Shift sudah berakhir. Hubungi admin untuk koreksi');

  const point = await readPoint(req, shift.requirePhoto);
  const { flags, distance } = judgePoint(shift, point);
  const lateMinutes = Math.max(0, Math.floor((now.getTime() - start.getTime()) / 60000) - shift.lateGraceMinutes);

  try {
    return await prisma.attendance.create({
      data: {
        employeeId: employee.id,
        workDate,
        shiftId: shift.id,
        shiftName: shift.name,
        scheduledStart: start,
        scheduledEnd: end,
        status: lateMinutes > 0 ? 'LATE' : 'PRESENT',
        checkInAt: now,
        checkInLat: point.lat,
        checkInLng: point.lng,
        checkInAccuracy: point.accuracy,
        checkInDistance: distance,
        checkInPhoto: point.photo,
        lateMinutes,
        flags: flags.length ? flags : undefined,
        source: 'APP',
      },
    });
  } catch (err) {
    // Two taps at once: the unique (employee, date) key lets only one through.
    if ((err as { code?: string }).code === 'P2002') throw new AttendanceError(409, 'Anda sudah absen masuk');
    throw err;
  }
}

export async function checkOut(employee: Employee, req: NextRequest, now = new Date()) {
  const state = await currentState(employee, now);
  if (state.phase !== 'IN' || !state.attendance) throw new AttendanceError(409, 'Belum ada absen masuk yang terbuka');
  const att = state.attendance;
  const shift = att.shiftId
    ? await prisma.workShift.findUnique({ where: { id: att.shiftId }, include: { workLocation: true } })
    : null;

  const point = await readPoint(req, shift?.requirePhoto ?? false);
  const { flags, distance } = shift ? judgePoint(shift, point) : { flags: [] as string[], distance: null };

  const end = att.scheduledEnd;
  const grace = shift?.earlyGraceMinutes ?? 0;
  const earlyLeaveMinutes = end ? Math.max(0, Math.floor((end.getTime() - now.getTime()) / 60000) - grace) : 0;
  const workMinutes = att.checkInAt ? Math.max(0, Math.floor((now.getTime() - att.checkInAt.getTime()) / 60000)) : 0;
  const prevFlags = Array.isArray(att.flags) ? (att.flags as string[]) : [];
  const allFlags = Array.from(new Set([...prevFlags, ...flags.map((f) => `OUT_${f}`)]));

  // Only the row that is still open is closed; a second tap finds none.
  const res = await prisma.attendance.updateMany({
    where: { id: att.id, checkOutAt: null },
    data: {
      checkOutAt: now,
      checkOutLat: point.lat,
      checkOutLng: point.lng,
      checkOutAccuracy: point.accuracy,
      checkOutDistance: distance,
      checkOutPhoto: point.photo,
      earlyLeaveMinutes,
      workMinutes,
      flags: allFlags.length ? allFlags : undefined,
    },
  });
  if (res.count === 0) throw new AttendanceError(409, 'Absen pulang sudah tercatat');
  return prisma.attendance.findUniqueOrThrow({ where: { id: att.id } });
}
