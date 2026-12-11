import { prisma } from '@/server/db/client';
import { formatCurrencyExport, formatDateExport } from '@/lib/utils/export';
import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import path from 'path';
import { UPLOAD_DIR } from '@/lib/upload-dir';

const LOGO_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
};

/**
 * Logo perusahaan disimpan sebagai alamat relatif (/api/uploads/logos/...), yang tidak bisa
 * dimuat jendela cetak tanpa alamat dasar (APK) dan bisa terlambat dimuat saat cetak (web).
 * Tanamkan sebagai data URI; bila gagal, kembalikan nilai asli.
 */
async function embedLogo(logo: string | null | undefined, origin: string): Promise<string | null> {
  if (!logo || logo.startsWith('data:')) return logo || null;
  const clean = logo.split('?')[0];
  const name = clean.split('/').pop() || '';
  const type = LOGO_TYPES[path.extname(name).toLowerCase()];
  try {
    // File lokal: cari berdasarkan nama berkas di folder unggahan (lokasi baru dan lama).
    if (type && /^[a-zA-Z0-9._-]+$/.test(name) && !name.includes('..')) {
      for (const dir of [path.join(UPLOAD_DIR, 'logos'), path.join(process.cwd(), 'public', 'uploads', 'logos'), path.join(process.cwd(), 'public', clean.replace(/^\/+/, '').split('/').slice(0, -1).join('/'))]) {
        const file = path.join(dir, name);
        if (existsSync(file)) {
          const buf = await readFile(file);
          if (buf.length <= 1024 * 1024) return `data:${type};base64,${buf.toString('base64')}`;
        }
      }
    }
    // Cadangan: ambil lewat HTTP (alamat relatif ke server ini, atau URL penuh).
    const url = /^https?:\/\//i.test(clean) ? clean : new URL(clean.startsWith('/') ? clean : `/${clean}`, origin).toString();
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    const ct = (res.headers.get('content-type') || '').split(';')[0];
    if (res.ok && ct.startsWith('image/')) {
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length <= 1024 * 1024) return `data:${ct};base64,${buf.toString('base64')}`;
    }
  } catch {
    // jatuh ke nilai asli
  }
  return logo;
}


export const invoicePrintInclude = {
        user: {
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            username: true,
            address: true,
            customerId: true,
            areaId: true,
            routerId: true,
            area: { select: { name: true } },
            profile: { select: { name: true, price: true } }
          }
        },
        payments: { select: { method: true }, take: 1 },
        manualPayments: { select: { id: true, status: true }, where: { status: 'APPROVED' }, take: 1 }
} as const;

export type InvoiceForPrint = NonNullable<Awaited<ReturnType<typeof findInvoiceForPrint>>>;

export function findInvoiceForPrint(where: { id: string } | { paymentToken: string }) {
  return prisma.invoice.findUnique({ where, include: invoicePrintInclude });
}

/** Data cetak/bukti bayar satu tagihan. Dipakai API cetak (terautentikasi) dan halaman invoice elektronik publik. */
export async function buildInvoicePrintData(invoice: InvoiceForPrint, origin: string) {
    const company = await prisma.company.findFirst();

    // Tautan invoice elektronik (/pay/<token>) dibuat bila belum ada, agar bisa ikut dikirim ke pelanggan.
    let paymentLink = invoice.paymentLink;
    if (!paymentLink) {
      const { randomBytes } = await import('crypto');
      const paymentToken = invoice.paymentToken || randomBytes(32).toString('hex');
      paymentLink = `${company?.baseUrl || origin}/pay/${paymentToken}`;
      await prisma.invoice.update({ where: { id: invoice.id }, data: { paymentToken, paymentLink } });
    }

    const bankAccounts = (() => {
      try {
        if (!company?.bankAccounts) return [];
        const raw = company.bankAccounts as any;
        return (Array.isArray(raw) ? raw : JSON.parse(raw)) as Array<{ bankName: string; accountNumber: string; accountName: string }>;
      } catch { return []; }
    })();

    // Tax breakdown
    const baseAmt = invoice.baseAmount ?? invoice.amount;
    const taxRateNum = invoice.taxRate ? Number(invoice.taxRate) : 0;
    const taxAmt = taxRateNum > 0 ? invoice.amount - baseAmt : 0;

    // Additional fees
    const additionalFees = (() => {
      try {
        if (!invoice.additionalFees) return [];
        const raw = invoice.additionalFees as any;
        return (Array.isArray(raw) ? raw : JSON.parse(raw)) as Array<{ name: string; amount: number }>;
      } catch { return []; }
    })();

    // Determine how the invoice was paid
    const paidVia: 'gateway' | 'transfer' | 'admin' | null = (() => {
      if (!invoice.paidAt) return null;
      if ((invoice as any).payments?.length > 0) return 'gateway';
      if ((invoice as any).manualPayments?.length > 0) return 'transfer';
      return 'admin';
    })();

    // Prepare invoice data for PDF
    const invoiceData = {
      company: {
        name: company?.name || 'SALFANET RADIUS',
        address: company?.address || '',
        phone: company?.phone || '',
        email: company?.email || '',
        logo: await embedLogo(company?.logo, company?.baseUrl && /^https?:/.test(company.baseUrl) ? company.baseUrl : origin),
        poweredBy: company?.poweredBy || null,
        bankAccounts,
      },
      invoice: {
        number: invoice.invoiceNumber,
        date: formatDateExport(invoice.createdAt, 'long'),
        dueDate: formatDateExport(invoice.dueDate, 'long'),
        status: invoice.status,
        paidAt: invoice.paidAt ? formatDateExport(invoice.paidAt, 'long') : null
      },
      customer: {
        name: invoice.user?.name || invoice.customerName || 'Customer',
        phone: invoice.user?.phone || invoice.customerPhone || '',
        email: invoice.user?.email || '',
        username: invoice.user?.username || invoice.customerUsername || '',
        address: invoice.user?.address || '',
        customerId: (invoice.user as any)?.customerId || null,
        area: (invoice.user as any)?.area?.name || null,
      },
      items: [
        {
          description: `Paket Internet - ${invoice.user?.profile?.name || 'N/A'}`,
          quantity: 1,
          price: baseAmt,
          total: baseAmt
        }
      ],
      additionalFees,
      tax: {
        hasTax: taxRateNum > 0,
        baseAmount: baseAmt,
        taxRate: taxRateNum,
        taxAmount: taxAmt,
      },
      subtotal: baseAmt,
      total: invoice.amount,
      amountFormatted: formatCurrencyExport(invoice.amount),
      paymentLink,
      paidVia,
    };

  return invoiceData;
}
