import 'server-only';
import { prisma } from '@/server/db/client';
import { formatWIB } from '@/lib/timezone';

/** Bentuk penulisan nomor yang mungkin tersimpan di data pelanggan. */
export function phoneVariants(phone: string): string[] {
  const digits = phone.replace(/\D/g, '');
  const local = digits.replace(/^62/, '').replace(/^0/, '');
  if (local.length < 8) return [];
  return [`0${local}`, `62${local}`, `+62${local}`];
}

const STATUS: Record<string, string> = { active: 'Aktif', isolated: 'Terisolir', suspended: 'Ditangguhkan', stopped: 'Berhenti', blocked: 'Diblokir', expired: 'Kedaluwarsa' };
const rupiah = (n: number) => `Rp${n.toLocaleString('id-ID')}`;

/** null berarti tidak dibalas: nomor yang tidak terdaftar tidak diberi informasi apa pun. */
export async function buildBotReply(phone: string, command: string): Promise<string | null> {
  const variants = phoneVariants(phone);
  if (variants.length === 0) return null;
  const users = await prisma.pppoeUser.findMany({
    where: { phone: { in: variants } },
    select: { id: true, name: true, username: true, status: true, expiredAt: true },
    take: 5,
  });
  if (users.length === 0) return null;

  if (command === 'menu') {
    return 'Perintah yang bisa dipakai:\n*tagihan* : tagihan yang belum dibayar\n*status* : status layanan Anda';
  }

  if (command === 'status') {
    return users
      .map((u) => [`*${u.name}* (${u.username})`, `Status: ${STATUS[u.status] ?? u.status}`, u.expiredAt ? `Berlaku sampai: ${formatWIB(u.expiredAt, 'dd MMM yyyy')}` : null].filter(Boolean).join('\n'))
      .join('\n\n');
  }

  if (command !== 'tagihan') return null;
  const invoices = await prisma.invoice.findMany({
    where: { userId: { in: users.map((u) => u.id) }, status: { in: ['PENDING', 'OVERDUE'] } },
    orderBy: { dueDate: 'asc' },
    take: 10,
  });
  if (invoices.length === 0) return 'Tidak ada tagihan yang belum dibayar. Terima kasih.';
  return invoices
    .map((i) => [`*${i.invoiceNumber}*`, `Nama: ${users.find((u) => u.id === i.userId)?.name ?? '-'}`, `Jumlah: ${rupiah(i.amount)}`, `Jatuh tempo: ${formatWIB(i.dueDate, 'dd MMM yyyy')}`, i.paymentLink ? `Bayar: ${i.paymentLink}` : null].filter(Boolean).join('\n'))
    .join('\n\n');
}
