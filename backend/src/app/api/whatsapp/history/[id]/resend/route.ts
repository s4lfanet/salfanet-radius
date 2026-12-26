import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { WhatsAppService } from '@/server/services/notifications/whatsapp.service';
import { settleQueuedWa } from '@/server/services/notifications/wa-outbox.service';

/** Kirim ulang pesan gagal dari Riwayat, lewat semua penyedia aktif sesuai prioritas. */
export async function POST(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await requirePermission('whatsapp.send');
    if (!auth.authorized) return auth.response;
    const { id } = await params;

    const row = await prisma.whatsapp_history.findUnique({ where: { id } });
    if (!row) return NextResponse.json({ success: false, error: 'Pesan tidak ditemukan di riwayat.' }, { status: 404 });
    if (row.status !== 'failed') return NextResponse.json({ success: false, error: 'Pesan ini sudah terkirim.' }, { status: 400 });

    try {
      const sent = await WhatsAppService.sendMessage({ phone: row.phone, message: row.message });
      await settleQueuedWa(row.phone, row.message).catch((e) => console.error('[WA Resend] Gagal menutup antrean:', e));
      return NextResponse.json({ success: true, message: `Terkirim lewat ${sent.provider}.` });
    } catch (error) {
      return NextResponse.json({ success: false, error: error instanceof Error ? error.message : 'Gagal mengirim WhatsApp' }, { status: 502 });
    }
  } catch (error) {
    console.error('Resend WhatsApp error:', error);
    return NextResponse.json({ success: false, error: 'Gagal mengirim ulang pesan' }, { status: 500 });
  }
}
