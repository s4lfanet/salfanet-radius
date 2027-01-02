'use client';

import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { apiAdmin } from '@/lib/api';

interface Preview {
  prorated: boolean;
  unavailableReason: string | null;
  activationDate: string;
  periodEndDate: string;
  expiredAt: string;
  days: number;
  cycleDays: number;
  bundledNextCycle: boolean;
  minDays: number;
  monthlyPrice: number;
  proratedAmount: number;
  serviceAmount: number;
  installationFee: number;
  baseAmount: number;
  taxRate: number | null;
  taxAmount: number;
  totalAmount: number;
  serviceDeferred?: boolean;
  /** Postpaid with proration: what the first monthly run will bill. */
  firstBill?: { amount: number; dueDate: string } | null;
}

interface Props {
  profileId: string;
  subscriptionType: 'POSTPAID' | 'PREPAID';
  billingDay: number;
  prorate: boolean;
  onProrateChange: (prorate: boolean) => void;
  discount?: number;
  installationFee?: number;
  /** YYYY-MM-DD, or empty for today. */
  activationDate?: string;
  /** A prepaid expiry typed in by hand: nothing to prorate to. */
  manualExpiry?: boolean;
}

const rupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

function longDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? 'border-t border-border pt-2 text-sm font-semibold text-foreground' : 'text-xs text-muted-foreground'}`}>
      <dt>{label}</dt>
      <dd className={`tabular-nums ${strong ? '' : 'text-foreground'}`}>{value}</dd>
    </div>
  );
}

/**
 * The prorata switch for a new customer's first invoice, with the amount the server will bill.
 * The figures come from the server's own calculation, so this panel never disagrees with the invoice.
 */
export default function FirstInvoicePanel({
  profileId,
  subscriptionType,
  billingDay,
  prorate,
  onProrateChange,
  discount = 0,
  installationFee = 0,
  activationDate = '',
  manualExpiry = false,
}: Props) {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const effectiveProrate = prorate && !manualExpiry;

  useEffect(() => {
    if (!profileId) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    // Typing a discount or fee fires this on every key; wait for a pause.
    const timer = setTimeout(async () => {
      try {
        const data = await apiAdmin<Preview>('/api/billing/first-invoice-preview', {
          method: 'POST',
          body: JSON.stringify({ profileId, subscriptionType, billingDay, prorate: effectiveProrate, discount, installationFee, activationDate }),
        });
        if (!cancelled) setPreview(data);
      } catch {
        if (!cancelled) {
          setPreview(null);
          setFailed(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [profileId, subscriptionType, billingDay, effectiveProrate, discount, installationFee, activationDate]);

  // What the server will do, once it has answered; until then what was asked for.
  const switchOn = preview ? preview.prorated : effectiveProrate;
  const blocked = manualExpiry || (preview?.unavailableReason ?? null) !== null;
  const dueDay = preview ? Number(preview.periodEndDate.slice(8, 10)) : billingDay;

  return (
    <section aria-label="Tagihan pertama" className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-foreground" id="prorate-label">Hitung prorata</p>
          <p className="mt-0.5 text-xs text-muted-foreground" id="prorate-help">
            {subscriptionType === 'POSTPAID'
              ? (prorate
                ? 'Tagihan bulanan pertama dihitung sesuai hari pakai. Saat daftar hanya biaya pemasangan.'
                : 'Tagihan bulanan pertama satu bulan penuh. Matikan hanya untuk pelanggan lama yang dipindahkan.')
              : `Bayar hanya sampai tanggal ${billingDay}, lalu perpanjangan berikutnya jatuh tiap tanggal ${billingDay}.`}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={switchOn}
          aria-labelledby="prorate-label"
          aria-describedby="prorate-help"
          disabled={blocked}
          onClick={() => onProrateChange(!prorate)}
          className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-50 ${switchOn ? 'border-primary bg-primary' : 'border-border bg-muted'}`}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${switchOn ? 'translate-x-6' : 'translate-x-1'}`} />
        </button>
      </div>

      {manualExpiry && (
        <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
          Tanggal expired diisi manual, jadi tagihan pertama berupa satu paket penuh. Kosongkan tanggal expired untuk memakai prorata.
        </p>
      )}
      {!manualExpiry && preview?.unavailableReason && (
        <p className="rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">{preview.unavailableReason}</p>
      )}

      {!profileId ? (
        <p className="text-xs text-muted-foreground">Pilih paket dulu untuk melihat jumlah tagihan pertama.</p>
      ) : failed ? (
        <p className="text-xs text-destructive">Jumlah tagihan pertama gagal dihitung. Tagihan tetap dihitung server saat disimpan.</p>
      ) : (
        <div aria-live="polite" className={loading ? 'opacity-60' : ''}>
          {preview ? (
            <>
              <dl className="space-y-1.5">
                {preview.serviceDeferred ? (
                  preview.firstBill
                    ? <Row label={`Tagihan layanan pertama (tempo ${longDate(preview.firstBill.dueDate)})`} value={rupiah(preview.firstBill.amount)} />
                    : <Row label="Tagihan layanan" value="Mulai bulan depan" />
                ) : preview.prorated ? (
                  <>
                    <Row label="Paket per bulan" value={rupiah(preview.monthlyPrice)} />
                    <Row label={`Prorata ${preview.days} dari ${preview.cycleDays} hari`} value={rupiah(preview.proratedAmount)} />
                    {preview.bundledNextCycle && <Row label="Satu bulan penuh berikutnya" value={rupiah(preview.monthlyPrice)} />}
                  </>
                ) : (
                  <Row label="Paket (satu periode penuh)" value={rupiah(preview.serviceAmount)} />
                )}
                {preview.installationFee > 0 && <Row label="Biaya pemasangan" value={rupiah(preview.installationFee)} />}
                {preview.taxRate !== null && <Row label={`PPN ${preview.taxRate}%`} value={rupiah(preview.taxAmount)} />}
                <Row label={preview.serviceDeferred ? 'Total tagihan awal' : 'Total tagihan pertama'} value={rupiah(preview.totalAmount)} strong />
              </dl>
              <p className="mt-3 text-xs text-muted-foreground">
                Masa aktif sampai <span className="font-medium text-foreground">{longDate(preview.periodEndDate)}</span>
                {preview.prorated ? `. Tagihan berikutnya jatuh tempo tanggal ${dueDay}.` : '.'}
              </p>
              {preview.serviceDeferred && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {preview.totalAmount > 0
                    ? 'Tagihan awal hanya biaya pemasangan dan hanya terlihat di admin. Pelanggan tidak dikirimi pesan atau pengingat.'
                    : 'Tanpa biaya pemasangan, tidak ada tagihan awal. Tagihan layanan pertama dibuat otomatis bulan depan.'}
                </p>
              )}
              {preview.bundledNextCycle && !preview.serviceDeferred && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Sisa hari sebelum tanggal {dueDay} kurang dari {preview.minDays}, jadi tagihan pertama sekaligus mencakup satu bulan berikutnya agar tidak ada tagihan berjumlah kecil.
                </p>
              )}
            </>
          ) : (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Menghitung
            </p>
          )}
        </div>
      )}
    </section>
  );
}
