import { getCurrentTimezone } from '@/lib/timezone';

type PaidInvoiceMessageInput = {
  customerName: string;
  customerId?: string | null;
  invoiceNumber: string;
  paidAt?: Date | string | null;
  amount: number;
  paymentMethod?: string | null;
  /** Nama kolektor/admin yang menerima pembayaran; baris dihilangkan bila kosong. */
  receivedBy?: string | null;
  receivedByLabel?: string;
  companyName: string;
  companyPhone?: string | null;
};

/** Teks WhatsApp "Bukti Pembayaran Lunas", dipakai kolektor dan admin agar isinya selalu sama. */
export function buildPaidInvoiceMessage(d: PaidInvoiceMessageInput): string {
  const paidDate = d.paidAt
    ? new Date(d.paidAt).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: getCurrentTimezone(),
      })
    : '-';

  return `*BUKTI PEMBAYARAN LUNAS*

*Nama:* ${d.customerName}
*ID Pelanggan:* ${d.customerId || '-'}
*No Invoice:* ${d.invoiceNumber}
*Tanggal Bayar:* ${paidDate}
*Jumlah:* Rp ${d.amount.toLocaleString('id-ID')}
*Metode:* ${d.paymentMethod || 'Tunai'}${d.receivedBy ? `\n*${d.receivedByLabel || 'Dikumpulkan oleh'}:* ${d.receivedBy}` : ''}

Terima kasih atas pembayaran Anda.
${d.companyName}
Telp: ${d.companyPhone || ''}`;
}
