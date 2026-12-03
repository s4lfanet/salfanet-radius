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
