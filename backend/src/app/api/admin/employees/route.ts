import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import {
  auditKepegawaian,
  employeeTypeForRole,
  isEmployeeType,
  parseDateOnly,
  toDateOnlyString,
} from '@/server/services/kepegawaian.service';

// GET - employee profiles, each with its account (technicians or admin_users),
// plus the accounts that have no profile yet so the page can add them.
export async function GET() {
  const authCheck = await requirePermission('attendance.view');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const rows = await prisma.employee.findMany({
      orderBy: [{ isActive: 'desc' }, { createdAt: 'desc' }],
      include: { defaultShift: { select: { id: true, name: true } } },
    });

    const techIds = rows.map((r) => r.technicianId).filter((v): v is string => !!v);
    const adminIds = rows.map((r) => r.adminUserId).filter((v): v is string => !!v);

    const [techs, admins, freeTechs, freeAdmins] = await Promise.all([
      prisma.technician.findMany({
        where: { id: { in: techIds } },
        select: { id: true, name: true, phoneNumber: true, username: true, isActive: true },
      }),
      prisma.adminUser.findMany({
        where: { id: { in: adminIds } },
        select: { id: true, name: true, phone: true, username: true, role: true, isActive: true },
      }),
      prisma.technician.findMany({
        where: { isActive: true, id: { notIn: techIds } },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, phoneNumber: true, username: true },
      }),
      prisma.adminUser.findMany({
        where: { isActive: true, id: { notIn: adminIds } },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, phone: true, username: true, role: true },
      }),
    ]);

    const techById = new Map(techs.map((t) => [t.id, t]));
    const adminById = new Map(admins.map((a) => [a.id, a]));
    const nameById = new Map<string, string>();

    const employees = rows.map((r) => {
      const tech = r.technicianId ? techById.get(r.technicianId) : undefined;
      const admin = r.adminUserId ? adminById.get(r.adminUserId) : undefined;
      const name = tech?.name || admin?.name || '(akun dihapus)';
      nameById.set(r.id, name);
      return {
        id: r.id,
        name,
        username: tech?.username || admin?.username || null,
        phone: tech?.phoneNumber || admin?.phone || null,
        accountSource: r.technicianId ? 'technician' : 'admin_user',
        accountRole: admin?.role || (tech ? 'TECHNICIAN' : null),
        accountActive: tech ? tech.isActive : admin ? admin.isActive : false,
        employeeType: r.employeeType,
        employeeCode: r.employeeCode,
        position: r.position,
        joinDate: toDateOnlyString(r.joinDate),
        supervisorId: r.supervisorId,
        defaultShiftId: r.defaultShiftId,
        defaultShiftName: r.defaultShift?.name || null,
        trackingEnabled: r.trackingEnabled,
        faceRefPhoto: r.faceRefPhoto,
        faceRefAt: r.faceRefAt,
        isActive: r.isActive,
        leftAt: r.leftAt,
        notes: r.notes,
        createdAt: r.createdAt,
      };
    });

    const withSupervisor = employees.map((e) => ({
      ...e,
      supervisorName: e.supervisorId ? nameById.get(e.supervisorId) || null : null,
    }));

    return NextResponse.json({
      employees: withSupervisor,
      candidates: {
        technicians: freeTechs.map((t) => ({ id: t.id, name: t.name, phone: t.phoneNumber, username: t.username })),
        adminUsers: freeAdmins.map((a) => ({
          id: a.id,
          name: a.name,
          phone: a.phone,
          username: a.username,
          role: a.role,
          suggestedType: employeeTypeForRole(a.role),
        })),
      },
    });
  } catch (error) {
    console.error('List employees error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// POST - make a profile for an existing account (exactly one of technicianId /
// adminUserId). Sign-in details are not touched.
export async function POST(req: NextRequest) {
  const authCheck = await requirePermission('attendance.manage');
  if (!authCheck.authorized) return authCheck.response;

  try {
    const body = await req.json();
    const technicianId = typeof body.technicianId === 'string' && body.technicianId ? body.technicianId : null;
    const adminUserId = typeof body.adminUserId === 'string' && body.adminUserId ? body.adminUserId : null;
    if ((technicianId ? 1 : 0) + (adminUserId ? 1 : 0) !== 1) {
      return NextResponse.json({ error: 'Pilih satu akun: teknisi atau pengguna admin' }, { status: 400 });
    }

    let name = '';
    let type = 'OFFICE';
    if (technicianId) {
      const tech = await prisma.technician.findUnique({ where: { id: technicianId }, select: { name: true } });
      if (!tech) return NextResponse.json({ error: 'Akun teknisi tidak ditemukan' }, { status: 404 });
      name = tech.name;
      type = 'TECHNICIAN';
    } else if (adminUserId) {
      const admin = await prisma.adminUser.findUnique({ where: { id: adminUserId }, select: { name: true, role: true } });
      if (!admin) return NextResponse.json({ error: 'Akun pengguna tidak ditemukan' }, { status: 404 });
      name = admin.name;
      type = employeeTypeForRole(admin.role);
    }

    if (body.employeeType !== undefined && body.employeeType !== '') {
      if (!isEmployeeType(body.employeeType)) {
        return NextResponse.json({ error: 'Jenis karyawan tidak valid' }, { status: 400 });
      }
      type = body.employeeType;
    }

    const exists = await prisma.employee.findFirst({
      where: technicianId ? { technicianId } : { adminUserId: adminUserId as string },
      select: { id: true },
    });
    if (exists) return NextResponse.json({ error: 'Akun ini sudah punya profil karyawan' }, { status: 409 });

    let joinDate: Date | null = null;
    if (body.joinDate) {
      joinDate = parseDateOnly(body.joinDate);
      if (!joinDate) return NextResponse.json({ error: 'Tanggal masuk tidak valid' }, { status: 400 });
    }

    if (body.supervisorId) {
      const sup = await prisma.employee.findUnique({ where: { id: String(body.supervisorId) }, select: { id: true } });
      if (!sup) return NextResponse.json({ error: 'Atasan tidak ditemukan' }, { status: 400 });
    }
    if (body.defaultShiftId) {
      const shift = await prisma.workShift.findUnique({ where: { id: String(body.defaultShiftId) }, select: { id: true } });
      if (!shift) return NextResponse.json({ error: 'Shift tidak ditemukan' }, { status: 400 });
    }

    const employee = await prisma.employee.create({
      data: {
        employeeType: type,
        technicianId,
        adminUserId,
        employeeCode: body.employeeCode ? String(body.employeeCode).trim().slice(0, 50) : null,
        position: body.position ? String(body.position).trim().slice(0, 100) : null,
        joinDate,
        supervisorId: body.supervisorId ? String(body.supervisorId) : null,
        defaultShiftId: body.defaultShiftId ? String(body.defaultShiftId) : null,
      },
      select: { id: true },
    });

    await auditKepegawaian({
      authCheck,
      req,
      action: 'CREATE_EMPLOYEE',
      description: `Membuat profil karyawan: ${name}`,
      metadata: { employeeId: employee.id, employeeType: type },
    });

    return NextResponse.json({ success: true, id: employee.id });
  } catch (error) {
    console.error('Create employee error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
