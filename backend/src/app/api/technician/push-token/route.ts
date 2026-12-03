import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { prisma } from '@/server/db/client';
import { TECH_JWT_SECRET } from '@/server/auth/technician-secret';
import { registerTechnicianPushToken, removeTechnicianPushToken } from '@/server/services/fcm-push.service';

export const dynamic = 'force-dynamic';

/** The signed-in technician (technician table or adminUser with role TECHNICIAN), or null. */
async function technicianId(req: NextRequest): Promise<string | null> {
  const token = req.cookies.get('technician-token')?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, TECH_JWT_SECRET);
    const id = payload.id as string;
    if (payload.type === 'admin_user') {
      const u = await prisma.adminUser.findUnique({ where: { id }, select: { isActive: true, role: true } });
      return u?.isActive && u.role === 'TECHNICIAN' ? id : null;
    }
    const t = await prisma.technician.findUnique({ where: { id }, select: { isActive: true } });
    return t?.isActive ? id : null;
  } catch {
    return null;
  }
}

/** POST /api/technician/push-token registers the app's FCM token; DELETE ?token= removes it (sign-out). */
export async function POST(req: NextRequest) {
  const id = await technicianId(req);
  if (!id) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  try {
    const { token, platform } = (await req.json()) as { token?: string; platform?: string };
    if (!token || typeof token !== 'string') return NextResponse.json({ success: false, error: 'token is required' }, { status: 400 });
    await registerTechnicianPushToken(id, token, platform || 'android');
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Technician push-token] register error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = await technicianId(req);
  if (!id) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  try {
    const removed = await removeTechnicianPushToken(id, new URL(req.url).searchParams.get('token'));
    return NextResponse.json({ success: true, removed });
  } catch (error) {
    console.error('[Technician push-token] remove error:', error);
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 });
  }
}
