'use client';
import { showError } from '@/lib/sweetalert';
import { formatWIB } from '@/lib/timezone';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Wifi, CheckCircle, Clock, AlertCircle, CreditCard, Building2, Loader2, User, Phone, Package, Calendar, MapPin, Router, Network, Mail, Hash, Zap, QrCode, Printer } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface Invoice {
  id: string;
  invoiceNumber: string;
  customerName: string;
  customerPhone: string;
  amount: number;
  status: string;
  dueDate: string;
  createdAt: string;
  paidAt: string | null;
  user: {
    name: string;
    phone: string;
    email: string | null;
    username: string;
    address: string | null;
    customerId: string | null;
    subscriptionType: string;
    status: string;
    profile: { name: string; price: number; downloadSpeed: number; uploadSpeed: number; } | null;
    area: { name: string; } | null;
    router: { shortname: string; } | null;
  } | null;
}

interface Receipt {
  company: { name: string; logo: string | null; address: string | null; phone: string | null; email: string | null; poweredBy: string | null };
  customer: { name: string; phone: string; username: string; customerId: string | null; area: string | null };
  invoice: { number: string; date: string; dueDate: string; paidAt: string | null };
  items: Array<{ description: string; quantity: number; price: number; total: number }>;
  additionalFees: Array<{ name: string; amount: number }>;
  tax: { hasTax: boolean; taxRate: number; baseAmount: number; taxAmount: number } | null;
  paidVia: 'gateway' | 'transfer' | 'admin' | null;
}

interface PaymentGateway { id: string; name: string; provider: string; isActive: boolean; }
interface CompanySetting { name: string; address: string | null; phone: string | null; email: string | null; qrisEnabled?: boolean; qrisMerchantName?: string | null; }

export default function PaymentPage() {
  const params = useParams();
  const token = params.token as string;
  const [loading, setLoading] = useState(true);
  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [paymentGateways, setPaymentGateways] = useState<PaymentGateway[]>([]);
  const [company, setCompany] = useState<CompanySetting | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [duitkuMethods, setDuitkuMethods] = useState<{ code: string; name: string; group: string }[]>([]);
  const [loadingDuitkuMethods, setLoadingDuitkuMethods] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadInvoice(); }, [token]);

  const loadInvoice = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/invoices/by-token/${token}`);
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Failed to load invoice'); return; }
      setInvoice(data.invoice);
      setPaymentGateways(data.paymentGateways || []);
      setCompany(data.company || null);
      setReceipt(data.receipt || null);
      // If Duitku is in the list, fetch its payment methods
      if ((data.paymentGateways || []).some((g: PaymentGateway) => g.provider === 'duitku')) {
        fetchDuitkuMethods(data.invoice?.amount || 10000);
      }
    } catch (_err) { setError('Failed to load invoice'); } finally { setLoading(false); }
  };

  const fetchDuitkuMethods = async (amount: number) => {
    setLoadingDuitkuMethods(true);
    try {
      const res = await fetch(`/api/payment/duitku-methods?amount=${amount}`);
      const data = await res.json();
      setDuitkuMethods(data.methods || []);
    } catch {
      // Use empty = will show nothing for Duitku methods
    } finally {
      setLoadingDuitkuMethods(false);
    }
  };

  const formatDate = (dateStr: string) => formatWIB(dateStr, 'd MMM yyyy');

  const getStatusBadge = (status: string) => {
    const styles: Record<string, string> = {
      PAID: 'bg-green-500/20 text-green-500 border border-green-500/40',
      PENDING: 'bg-pink-500/20 text-pink-500 border border-pink-500/40',
      OVERDUE: 'bg-red-500/20 text-cyber-pink border border-red-500/40'
    };
    const icons: Record<string, React.ReactNode> = { PAID: <CheckCircle className="w-3 h-3" />, PENDING: <Clock className="w-3 h-3" />, OVERDUE: <AlertCircle className="w-3 h-3" /> };
    return <span className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded-lg ${styles[status] || 'bg-gray-100'}`}>{icons[status]} {status}</span>;
  };

  const handlePayment = async (gateway: string, paymentMethod?: string) => {
    if (!invoice) return;
    setProcessing(true);
    try {
      const body: { invoiceId: string; gateway: string; paymentMethod?: string; paymentToken: string } = { invoiceId: invoice.id, gateway, paymentToken: token };
      if (paymentMethod) body.paymentMethod = paymentMethod;
      const res = await fetch('/api/payment/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { await showError(data.error || 'Failed'); return; }
      if (data.paymentUrl) window.location.href = data.paymentUrl; else await showError('Payment URL not available');
    } catch { await showError('Failed to process payment'); } finally { setProcessing(false); }
  };


  if (loading) return (
    <div className="min-h-dvh bg-muted relative overflow-hidden flex items-center justify-center">
      <div className="text-center relative z-10">
        <Loader2 className="w-10 h-10 animate-spin mx-auto text-brand-500 mb-3" />
        <p className="text-xs text-muted-foreground/70">Loading...</p>
      </div>
    </div>
  );

  if (error || !invoice) return (
    <div className="min-h-dvh bg-muted relative overflow-hidden flex items-center justify-center p-4">
      <div className="relative z-10 bg-muted/80 rounded-2xl border border-red-500/50 p-6 max-w-sm w-full text-center ">
        <AlertCircle className="w-12 h-12 text-cyber-pink mx-auto mb-3" />
        <h2 className="text-base font-bold text-white mb-1">Tagihan Tidak Ditemukan</h2>
        <p className="text-xs text-muted-foreground/70">{error || 'Link pembayaran tidak valid atau sudah kadaluarsa.'}</p>
      </div>
    </div>
  );

  if (invoice.status === 'PAID') {
    const r = receipt;
    const viaLabel = r?.paidVia === 'gateway' ? 'Payment Gateway' : r?.paidVia === 'transfer' ? 'Transfer Manual' : 'Dikonfirmasi Admin';
    return (
      <div className="min-h-dvh bg-muted py-6 px-4 print:bg-white print:p-0">
        <div className="max-w-lg mx-auto space-y-4">
          <div className="bg-white text-slate-900 rounded-2xl border border-green-600/40 overflow-hidden print:border-0 print:rounded-none">
            <div className="h-1.5 bg-green-600" />
            <div className="p-5 space-y-4">
              <div className="flex items-start gap-3">
                {r?.company.logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={r.company.logo} alt="" className="h-14 w-14 object-contain shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-base font-bold text-green-700">{r?.company.name || company?.name}</div>
                  <div className="text-[11px] leading-snug text-slate-500">
                    {(r?.company.address || company?.address) && <div>{r?.company.address || company?.address}</div>}
                    {(r?.company.phone || company?.phone) && <div>Telp: {r?.company.phone || company?.phone}</div>}
                    {(r?.company.email || company?.email) && <div>{r?.company.email || company?.email}</div>}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 text-center">
                <CheckCircle className="w-9 h-9 text-green-600 mx-auto mb-1" />
                <h2 className="text-lg font-bold">Bukti Pembayaran Lunas</h2>
                <p className="text-xs text-slate-500">Pembayaran sudah kami terima. Terima kasih.</p>
              </div>

              <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                <div><dt className="text-slate-500">No. Invoice</dt><dd className="font-mono font-bold">{invoice.invoiceNumber}</dd></div>
                <div><dt className="text-slate-500">Status</dt><dd className="font-bold text-green-700">LUNAS</dd></div>
                <div><dt className="text-slate-500">Tanggal Invoice</dt><dd>{r?.invoice.date || formatDate(invoice.createdAt)}</dd></div>
                <div><dt className="text-slate-500">Jatuh Tempo</dt><dd>{r?.invoice.dueDate || formatDate(invoice.dueDate)}</dd></div>
                <div><dt className="text-slate-500">Dibayar pada</dt><dd>{r?.invoice.paidAt || (invoice.paidAt ? formatDate(invoice.paidAt) : '-')}</dd></div>
                <div><dt className="text-slate-500">Cara Bayar</dt><dd>{viaLabel}</dd></div>
              </dl>

              <div className="rounded-lg bg-slate-50 p-3 text-xs space-y-0.5">
                <div className="text-slate-500">Pelanggan</div>
                <div className="font-bold">{r?.customer.name || invoice.customerName}</div>
                {r?.customer.customerId && <div>ID Pelanggan: {r.customer.customerId}</div>}
                {r?.customer.username && <div>Username: {r.customer.username}</div>}
                {(r?.customer.phone || invoice.customerPhone) && <div>Telp: {r?.customer.phone || invoice.customerPhone}</div>}
                {r?.customer.area && <div>Area: {r.customer.area}</div>}
              </div>

              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-green-700 text-white">
                    <th className="text-left p-2 font-semibold">Deskripsi</th>
                    <th className="text-center p-2 font-semibold">Qty</th>
                    <th className="text-right p-2 font-semibold">Harga</th>
                    <th className="text-right p-2 font-semibold">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(r?.items || []).map((it, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="p-2">{it.description}</td>
                      <td className="p-2 text-center">{it.quantity}</td>
                      <td className="p-2 text-right">{formatCurrency(it.price)}</td>
                      <td className="p-2 text-right">{formatCurrency(it.total)}</td>
                    </tr>
                  ))}
                  {(r?.additionalFees || []).map((f, i) => (
                    <tr key={`f${i}`} className="border-b border-slate-100">
                      <td className="p-2">{f.name}</td>
                      <td className="p-2 text-center">1</td>
                      <td className="p-2 text-right">{formatCurrency(f.amount)}</td>
                      <td className="p-2 text-right">{formatCurrency(f.amount)}</td>
                    </tr>
                  ))}
                  {r?.tax?.hasTax && (
                    <>
                      <tr><td colSpan={3} className="p-2 text-right text-slate-500">Subtotal</td><td className="p-2 text-right">{formatCurrency(r.tax.baseAmount)}</td></tr>
                      <tr><td colSpan={3} className="p-2 text-right text-slate-500">PPN {r.tax.taxRate}%</td><td className="p-2 text-right">{formatCurrency(r.tax.taxAmount)}</td></tr>
                    </>
                  )}
                  <tr className="border-t-2 border-green-700">
                    <td colSpan={3} className="p-2 text-right font-bold">TOTAL DIBAYAR</td>
                    <td className="p-2 text-right font-bold text-green-700">{formatCurrency(invoice.amount)}</td>
                  </tr>
                </tbody>
              </table>

              <div className="mx-auto w-fit rounded-lg border-2 border-green-600 px-8 py-2 text-center">
                <div className="text-xl font-bold tracking-[0.3em] text-green-700">LUNAS</div>
                <div className="text-[11px] text-slate-500">Dibayar pada {r?.invoice.paidAt || (invoice.paidAt ? formatDate(invoice.paidAt) : '-')}</div>
              </div>

              <p className="border-t border-slate-200 pt-3 text-center text-[10px] text-slate-400">
                Terima kasih atas kepercayaan Anda — {r?.company.name || company?.name}
                {r?.company.poweredBy ? <><br />{r.company.poweredBy}</> : null}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="print:hidden w-full flex items-center justify-center gap-2 rounded-xl bg-primary py-3 text-sm font-bold text-white"
          >
            <Printer className="w-4 h-4" /> Cetak atau simpan PDF
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-muted relative py-6 px-4">
      <div className="max-w-lg mx-auto space-y-4 relative z-10">
        {/* Header */}
        <div className="text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary rounded-full mb-3">
            <Wifi className="w-4 h-4 text-white" />
            <span className="text-xs font-bold text-white">Tagihan Pembayaran</span>
          </div>
          <p className="text-xs text-muted-foreground/70">Silakan periksa detail tagihan Anda di bawah ini</p>
        </div>

        {/* Invoice Card */}
        <div className="bg-muted/80 rounded-2xl border border-border overflow-hidden">
          <div className="bg-primary px-4 py-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-white">Detail Tagihan</span>
              {getStatusBadge(invoice.status)}
            </div>
          </div>
          <div className="p-4 space-y-4">
            {/* Invoice Number */}
            <div className="flex justify-between items-center pb-3 border-b border-border">
              <span className="text-xs text-muted-foreground/60">Nomor Tagihan</span>
              <span className="font-mono font-bold text-sm text-brand-500">{invoice.invoiceNumber}</span>
            </div>

            {/* Customer Info */}
            <div>
              <p className="text-[11px] font-bold text-brand-500 mb-2 flex items-center gap-2">
                <span className="w-6 h-[1px] bg-gradient-to-r from-brand-500 to-transparent"></span>
                Informasi Pelanggan
              </p>
              <div className="bg-card/50 rounded-xl p-3 space-y-2.5">
                {/* Nama */}
                <div className="flex justify-between items-start text-xs gap-2">
                  <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><User className="w-3 h-3 text-primary" />Nama</span>
                  <span className="font-semibold text-white text-right">{invoice.user?.name || invoice.customerName}</span>
                </div>
                {/* Username */}
                {invoice.user?.username && (
                  <div className="flex justify-between items-start text-xs gap-2">
                    <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><Hash className="w-3 h-3 text-primary" />Username</span>
                    <span className="font-mono text-brand-500 text-right">{invoice.user.username}</span>
                  </div>
                )}
                {/* Customer ID */}
                {invoice.user?.customerId && (
                  <div className="flex justify-between items-start text-xs gap-2">
                    <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><Hash className="w-3 h-3 text-brand-500" />ID Pelanggan</span>
                    <span className="font-mono text-white text-right">{invoice.user.customerId}</span>
                  </div>
                )}
                {/* Telepon */}
                <div className="flex justify-between items-start text-xs gap-2">
                  <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><Phone className="w-3 h-3 text-brand-500" />Telepon</span>
                  <span className="font-medium text-white text-right">{invoice.user?.phone || invoice.customerPhone}</span>
                </div>
                {/* Email */}
                {invoice.user?.email && (
                  <div className="flex justify-between items-start text-xs gap-2">
                    <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><Mail className="w-3 h-3 text-pink-500" />Email</span>
                    <span className="font-medium text-white text-right break-all">{invoice.user.email}</span>
                  </div>
                )}
                {/* Alamat */}
                {invoice.user?.address && (
                  <div className="flex justify-between items-start text-xs gap-2">
                    <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><MapPin className="w-3 h-3 text-pink-500" />Alamat</span>
                    <span className="font-medium text-white text-right max-w-[60%]">{invoice.user.address}</span>
                  </div>
                )}
                {/* Area */}
                {invoice.user?.area?.name && (
                  <div className="flex justify-between items-start text-xs gap-2">
                    <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><Network className="w-3 h-3 text-primary" />Area</span>
                    <span className="font-medium text-white text-right">{invoice.user.area.name}</span>
                  </div>
                )}

                {/* Divider */}
                <div className="border-t border-border pt-2 space-y-2.5">
                  {/* Paket */}
                  {invoice.user?.profile && (
                    <div className="flex justify-between items-start text-xs gap-2">
                      <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><Package className="w-3 h-3 text-pink-500" />Paket</span>
                      <div className="text-right">
                        <p className="font-semibold text-white">{invoice.user.profile.name}</p>
                        {(invoice.user.profile.downloadSpeed > 0) && (
                          <p className="text-[11px] text-brand-500/70 flex items-center justify-end gap-1"><Zap className="w-2.5 h-2.5" />{invoice.user.profile.downloadSpeed}M / {invoice.user.profile.uploadSpeed}M</p>
                        )}
                      </div>
                    </div>
                  )}
                  {/* Tipe & Status */}
                  <div className="flex justify-between items-center text-xs gap-2">
                    <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><CreditCard className="w-3 h-3 text-brand-500" />Tipe</span>
                    <div className="flex items-center gap-1.5">
                      <span className={`px-1.5 py-0.5 rounded text-[11px] font-bold ${
                        invoice.user?.subscriptionType === 'PREPAID'
                          ? 'bg-pink-500/20 text-pink-500 border border-pink-500/30'
                          : 'bg-brand-500/15 text-brand-500 border border-brand-500/30'
                      }`}>{invoice.user?.subscriptionType || 'POSTPAID'}</span>
                    </div>
                  </div>
                  {/* Router */}
                  {invoice.user?.router?.shortname && (
                    <div className="flex justify-between items-start text-xs gap-2">
                      <span className="text-muted-foreground/60 flex items-center gap-1.5 shrink-0"><Router className="w-3 h-3 text-primary" />Router</span>
                      <span className="font-medium text-white text-right">{invoice.user.router.shortname}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Amount */}
            <div className="salfanet-featured bg-card rounded-xl p-5 text-center border border-border">
              <p className="text-[11px] text-muted-foreground/60 mb-1">Total Tagihan</p>
              <p className="text-3xl font-bold text-brand-500">{formatCurrency(invoice.amount)}</p>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-card/50 rounded-xl p-3">
                <p className="text-[11px] text-muted-foreground/60 mb-0.5 flex items-center gap-1"><Calendar className="w-3 h-3 text-primary" />Tanggal Terbit</p>
                <p className="text-xs font-medium text-white">{formatDate(invoice.createdAt)}</p>
              </div>
              <div className="bg-card/50 rounded-xl p-3">
                <p className="text-[11px] text-muted-foreground/60 mb-0.5 flex items-center gap-1"><Calendar className="w-3 h-3 text-brand-500" />Jatuh Tempo</p>
                <p className="text-xs font-medium text-white">{formatDate(invoice.dueDate)}</p>
              </div>
            </div>

            {/* Overdue Warning */}
            {invoice.status === 'OVERDUE' && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-cyber-pink mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-bold text-cyber-pink">Pembayaran Terlambat</p>
                    <p className="text-[11px] text-cyber-pink/80 mt-0.5">Segera lakukan pembayaran.</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Payment Methods */}
        <div className="bg-muted/80 rounded-2xl border border-border overflow-hidden">
          <div className="px-4 py-3 border-b border-border">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-brand-500" />
              Metode Pembayaran
            </h2>
          </div>
          <div className="p-4">
            {/* QRIS Mandiri option */}
            {company?.qrisEnabled && (
              <button
                               onClick={() => handlePayment('qris_own')}
                disabled={processing}
                className="w-full flex items-center justify-between p-4 bg-card/50 border border-border rounded-xl hover:border-brand-500/50 hover:bg-card transition disabled:opacity-50 mb-2"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-500 rounded-xl flex items-center justify-center ">
                    <QrCode className="w-5 h-5 text-white" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-white">QRIS Mandiri</p>
                    <p className="text-[11px] text-muted-foreground/60">Scan QR - tanpa biaya gateway</p>
                  </div>
                </div>
                {processing ? (
                  <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                ) : (
                  <span className="text-[11px] text-brand-500 font-medium">Bayar QR →</span>
                )}
              </button>
            )}
            {paymentGateways.length === 0 && !company?.qrisEnabled ? (
              <div className="text-center py-6">
                <Building2 className="w-10 h-10 text-muted-foreground/40 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground/60">Tidak ada metode pembayaran tersedia.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {paymentGateways.map((gateway) => {
                  // For Duitku: show individual payment method options
                  if (gateway.provider === 'duitku') {
                    if (loadingDuitkuMethods) {
                      return (
                        <div key={gateway.id} className="flex items-center justify-center py-4">
                          <Loader2 className="w-5 h-5 animate-spin text-brand-500 mr-2" />
                          <span className="text-xs text-muted-foreground/60">Memuat metode Duitku...</span>
                        </div>
                      );
                    }
                    if (duitkuMethods.length > 0) {
                      return (
                        <div key={gateway.id} className="space-y-2">
                          <p className="text-[11px] font-bold text-brand-500 px-1">{gateway.name}</p>
                          {duitkuMethods.map((method) => (
                            <button
                              key={method.code}
                              onClick={() => handlePayment('duitku', method.code)}
                              disabled={processing}
                              className="w-full flex items-center justify-between p-4 bg-card/50 border border-border rounded-xl hover:border-brand-500/50 hover:bg-card transition disabled:opacity-50"
                            >
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                                  <CreditCard className="w-5 h-5 text-white" />
                                </div>
                                <div className="text-left">
                                  <p className="text-xs font-bold text-white">{method.name}</p>
                                  <p className="text-[11px] text-muted-foreground/60">{method.code}</p>
                                </div>
                              </div>
                              {processing ? (
                                <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                              ) : (
                                <span className="text-[11px] text-brand-500 font-medium">Bayar →</span>
                              )}
                            </button>
                          ))}
                        </div>
                      );
                    }
                    // Fallback: show single Duitku button with SP default
                  }

                  return (
                    <button
                      key={gateway.id}
                      onClick={() => handlePayment(gateway.provider)}
                      disabled={processing}
                      className="w-full flex items-center justify-between p-4 bg-card/50 border border-border rounded-xl hover:border-brand-500/50 hover:bg-card transition disabled:opacity-50"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center">
                          <CreditCard className="w-5 h-5 text-white" />
                        </div>
                        <div className="text-left">
                          <p className="text-xs font-bold text-white">{gateway.name}</p>
                          <p className="text-[11px] text-muted-foreground/60 capitalize">{gateway.provider}</p>
                        </div>
                      </div>
                      {processing ? (
                        <Loader2 className="w-4 h-4 animate-spin text-brand-500" />
                      ) : (
                        <span className="text-[11px] text-brand-500 font-medium">Bayar Sekarang →</span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Company Info */}
        {company && (
          <div className="bg-muted/80 rounded-2xl border border-border p-4 text-center">
            <h3 className="text-sm font-bold text-white">{company.name}</h3>
            {company.address && <p className="text-[11px] text-muted-foreground/60 mt-1">{company.address}</p>}
            <div className="flex flex-wrap justify-center gap-3 text-[11px] text-muted-foreground/60 mt-2">
              {company.phone && <span>{company.phone}</span>}
              {company.email && <span>✉️ {company.email}</span>}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-center space-y-1">
          <p className="text-[11px] text-muted-foreground/50">Pembayaran aman didukung oleh</p>
          <p className="text-sm font-semibold text-foreground">{company?.name || 'ISP Billing'}</p>
        </div>
      </div>

    </div>
  );
}
