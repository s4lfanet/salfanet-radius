import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';

export async function GET(request: NextRequest) {
  try {
    const nas = request.nextUrl.searchParams.get('nas');
    const router = nas
      ? await prisma.router.findFirst({ where: { id: nas, isActive: true }, select: { name: true } })
      : null;
    if (nas && !router) {
      return NextResponse.json({ error: 'Link router tidak berlaku. Minta link baru ke penjual.' }, { status: 404 });
    }

    const profiles = await prisma.hotspotProfile.findMany({
      where: {
        isActive: true,
        eVoucherAccess: true, // Only profiles with e-voucher access
      },
      select: {
        id: true,
        name: true,
        sellingPrice: true,
        speed: true,
        validityValue: true,
        validityUnit: true,
        eVoucherAccess: true,
      },
      orderBy: {
        sellingPrice: 'asc',
      },
    });

    return NextResponse.json({ profiles, routerName: router?.name ?? null });
  } catch (error) {
    console.error('Get e-voucher profiles error:', error);
    return NextResponse.json(
      { error: 'Failed to load profiles' },
      { status: 500 }
    );
  }
}
