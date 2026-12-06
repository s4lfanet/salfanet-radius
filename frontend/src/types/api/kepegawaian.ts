export type EmployeeType = 'TECHNICIAN' | 'COLLECTOR' | 'OFFICE';

export interface Employee {
  id: string;
  name: string;
  username: string | null;
  phone: string | null;
  accountSource: 'technician' | 'admin_user';
  accountRole: string | null;
  accountActive: boolean;
  employeeType: EmployeeType;
  employeeCode: string | null;
  position: string | null;
  joinDate: string | null;
  supervisorId: string | null;
  supervisorName: string | null;
  defaultShiftId: string | null;
  defaultShiftName: string | null;
  trackingEnabled: boolean;
  faceRefPhoto: string | null;
  faceRefAt: string | null;
  isActive: boolean;
  leftAt: string | null;
  notes: string | null;
}

export interface EmployeeCandidates {
  technicians: { id: string; name: string; phone: string | null; username: string | null }[];
  adminUsers: { id: string; name: string; phone: string | null; username: string; role: string; suggestedType: EmployeeType }[];
}

export interface EmployeeListResponse {
  employees: Employee[];
  candidates: EmployeeCandidates;
}

export interface WorkShift {
  id: string;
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
  workLocationName: string | null;
  workLocationRadius?: number | null;
  isActive: boolean;
  employeeCount: number;
  rosterCount: number;
}

export interface WorkLocation {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusMeters: number;
  isActive: boolean;
  shiftCount: number;
}

export interface RosterEntry {
  id: string;
  employeeId: string;
  shiftId: string;
  workDate: string;
}

export const EMPLOYEE_TYPE_LABEL: Record<EmployeeType, string> = {
  TECHNICIAN: 'Teknisi',
  COLLECTOR: 'Kolektor',
  OFFICE: 'Kantor',
};

export type AttendanceStatus = 'PRESENT' | 'LATE' | 'LEAVE' | 'SICK' | 'ABSENT' | 'OFF';

export const ATTENDANCE_STATUS_LABEL: Record<AttendanceStatus, string> = {
  PRESENT: 'Hadir',
  LATE: 'Terlambat',
  LEAVE: 'Izin',
  SICK: 'Sakit',
  ABSENT: 'Alpha',
  OFF: 'Libur',
};

export const ATTENDANCE_FLAG_LABEL: Record<string, string> = {
  MOCK_LOCATION: 'Lokasi palsu',
  LOW_ACCURACY: 'GPS kurang akurat',
  NO_LOCATION: 'Tanpa lokasi',
  OUTSIDE_RADIUS: 'Di luar radius',
  NO_WORK_LOCATION: 'Shift tanpa lokasi kerja',
  OUT_MOCK_LOCATION: 'Lokasi palsu (pulang)',
  OUT_LOW_ACCURACY: 'GPS kurang akurat (pulang)',
  OUT_NO_LOCATION: 'Tanpa lokasi (pulang)',
  OUT_OUTSIDE_RADIUS: 'Di luar radius (pulang)',
  OUT_NO_WORK_LOCATION: 'Shift tanpa lokasi kerja (pulang)',
};

export interface AttendanceRow {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeType: EmployeeType;
  workDate: string;
  shiftName: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  status: AttendanceStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  checkInDistance: number | null;
  checkInPhoto: string | null;
  checkOutPhoto: string | null;
  employeeFacePhoto?: string | null;
  checkInLat: number | null;
  checkInLng: number | null;
  lateMinutes: number;
  earlyLeaveMinutes: number;
  workMinutes: number;
  flags: string[] | null;
  source: 'APP' | 'ADMIN';
  note: string | null;
}

export interface MissingAttendance {
  employeeId: string;
  employeeName: string;
  employeeType: EmployeeType;
  workDate: string;
  shiftId: string;
  shiftName: string;
  shiftTime: string;
}

export interface AttendanceListResponse {
  attendance: AttendanceRow[];
  missing: MissingAttendance[];
  summary: Record<string, number>;
}

export type TrackingStatus = 'ONLINE' | 'OFFLINE' | 'BREAK';

export interface LivePerson {
  employeeId: string;
  attendanceId: string;
  name: string;
  phone: string | null;
  employeeType: EmployeeType;
  shiftName: string | null;
  checkInAt: string | null;
  onBreak: boolean;
  status: TrackingStatus;
  lastSeenMinutes: number | null;
  position: { lat: number; lng: number; accuracy: number | null; battery: number | null; flag: string | null; recordedAt: string } | null;
}

export interface TrailPoint {
  lat: number;
  lng: number;
  accuracy: number | null;
  battery: number | null;
  flag: string | null;
  recordedAt: string;
}

export interface TrailResponse {
  points: TrailPoint[];
  breaks: { startedAt: string; endedAt: string | null }[];
}

export interface SalaryProfileRow {
  employeeId: string;
  name: string;
  employeeType: EmployeeType;
  employeeCode: string | null;
  position: string | null;
  configured: boolean;
  baseSalary: number;
  mealPerDay: number;
  transportPerDay: number;
  fixedAllowance: number;
  absentDeductionPerDay: number;
  lateDeductionPerMinute: number;
  note: string | null;
}

export type PayrollStatus = 'DRAFT' | 'APPROVED' | 'PAID';

export const PAYROLL_STATUS_LABEL: Record<PayrollStatus, string> = {
  DRAFT: 'Draf',
  APPROVED: 'Disetujui',
  PAID: 'Dibayar',
};

export interface PayrollPeriodSummary {
  id: string;
  month: string;
  status: PayrollStatus;
  note: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  paidAt: string | null;
  payslipCount: number;
  totalNet: number;
}

export interface PayslipLineRow {
  id: string;
  kind: 'EARNING' | 'DEDUCTION';
  code: string;
  label: string;
  amount: number;
}

export interface PayslipRow {
  id: string;
  employeeId: string;
  employeeName: string;
  scheduledDays: number;
  presentDays: number;
  lateMinutes: number;
  leaveDays: number;
  absentDays: number;
  unrecordedDays: number;
  grossAmount: number;
  deductionAmount: number;
  netAmount: number;
  lines: PayslipLineRow[];
}

export interface PayrollPeriodDetail extends Omit<PayrollPeriodSummary, 'payslipCount' | 'totalNet'> {
  payslips: PayslipRow[];
}

export type AdvanceStatus = 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'DISBURSED' | 'SETTLED' | 'CANCELLED';

export const ADVANCE_STATUS_LABEL: Record<AdvanceStatus, string> = {
  REQUESTED: 'Diajukan',
  APPROVED: 'Disetujui',
  REJECTED: 'Ditolak',
  DISBURSED: 'Berjalan',
  SETTLED: 'Lunas',
  CANCELLED: 'Dibatalkan',
};

export interface CashAdvanceRow {
  id: string;
  employeeId: string;
  employeeName: string;
  amount: number;
  installments: number;
  monthlyInstallment: number;
  repaidAmount: number;
  reason: string | null;
  status: AdvanceStatus;
  source: 'ADMIN' | 'APP';
  requestedBy: string | null;
  requestedAt: string;
  decidedBy: string | null;
  decisionNote: string | null;
  disbursedAt: string | null;
  repayments: { id: string; amount: number; source: 'PAYROLL' | 'MANUAL'; note: string | null; paidAt: string }[];
}

export interface AttendanceReportRow {
  employeeId: string;
  employeeCode: string | null;
  employeeName: string;
  employeeType: EmployeeType;
  scheduledDays: number;
  present: number;
  late: number;
  lateMinutes: number;
  leave: number;
  sick: number;
  absent: number;
  unrecorded: number;
  workMinutes: number;
  flagged: number;
}

export interface AttendanceReportResponse {
  month: string;
  rows: AttendanceReportRow[];
}
