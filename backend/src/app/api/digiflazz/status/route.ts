import { NextResponse } from 'next/server';
import { getSetting } from '@/server/services/digiflazz.service';

// Dipakai portal agen dan pelanggan untuk menampilkan menu hanya bila penjualan aktif.
export async function GET() {
  return NextResponse.json({ active: !!(await getSetting())?.isActive });
}
