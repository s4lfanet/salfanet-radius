import { NextRequest, NextResponse } from 'next/server';
import { verifyTechnician } from '@/server/auth/technician-auth';

/**
 * Teknisi tidak boleh mengubah titik koordinat (GPS) pelanggan. Data lokasi
 * pelanggan hanya diubah oleh admin lewat data pelanggan. Teknisi tetap bisa
 * melihat koordinat dan membuka rute dari daftar/detail pelanggan, dan mengisi
 * koordinat saat mendaftarkan pelanggan baru.
 */
export async function PATCH(req: NextRequest) {
  const tech = await verifyTechnician(req);
  if (!tech) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({ error: 'Perubahan lokasi GPS pelanggan hanya bisa dilakukan oleh admin.' }, { status: 403 });
}
