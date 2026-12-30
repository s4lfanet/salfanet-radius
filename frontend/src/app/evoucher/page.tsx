'use client';
import { showError, showWarning } from '@/lib/sweetalert';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Wifi, ShoppingCart, Loader2, CheckCircle, Zap, Clock, Phone, User, Mail, Bell } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';

interface Profile {
  id: string;
  name: string;
  sellingPrice: number;
  downloadSpeed: number;
  uploadSpeed: number;
  validityValue: number;
  validityUnit: string;
  eVoucherAccess: boolean;
}

export default function EVoucherPage() {
  const router = useRouter();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [formData, setFormData] = useState({ name: '', phone: '', email: '', notificationMethod: 'both' });
  const [poweredBy, setPoweredBy] = useState('SALFANET RADIUS');
  // Set by a per-router shop link (/evoucher?nas=<router id>)
  const [nas, setNas] = useState('');
  const [routerName, setRouterName] = useState('');
  const [linkError, setLinkError] = useState('');

  useEffect(() => { loadProfiles(); loadCompanySettings(); }, []);

  const loadCompanySettings = async () => {
    try {
      const res = await fetch('/api/company/info');
      if (res.ok) {
        const data = await res.json();
        const company = data.data || data;
        if (company.poweredBy) setPoweredBy(company.poweredBy);
      }
    } catch (error) { console.error('Load company error:', error); }
  };

  const loadProfiles = async () => {
    try {
      const fromLink = new URLSearchParams(window.location.search).get('nas') || '';
      setNas(fromLink);
      const res = await fetch(`/api/evoucher/profiles${fromLink ? `?nas=${encodeURIComponent(fromLink)}` : ''}`);
      const data = await res.json();
      if (res.ok) {
        setProfiles(data.profiles || []);
        setRouterName(data.routerName || '');
      } else if (fromLink) setLinkError(data.error || '');
    } catch (error) { console.error('Load profiles error:', error); }
    finally { setLoading(false); }
  };

  const handlePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProfile) { await showWarning('Silakan pilih paket terlebih dahulu'); return; }

    setPurchasing(true);
    try {
      const res = await fetch('/api/evoucher/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          profileId: selectedProfile.id, 
          customerName: formData.name, 
          customerPhone: formData.phone,
          customerEmail: formData.email,
          notificationMethod: formData.notificationMethod,
          quantity: 1,
          nas: nas || undefined,
        }),
      });

      const data = await res.json();
      if (res.ok) router.push(data.order.paymentLink);
      else await showError(data.error || 'Gagal membuat pesanan');
    } catch (_error) {
      await showError('Gagal membuat pesanan. Silakan coba lagi.');
    } finally { setPurchasing(false); }
  };


  const formatValidity = (value: number, unit: string) => {
    const unitMap: { [key: string]: string } = { MINUTES: 'Menit', HOURS: 'Jam', DAYS: 'Hari', MONTHS: 'Bulan' };
    return `${value} ${unitMap[unit] || unit}`;
  };

  if (loading) {
    return (
      <div className="min-h-dvh bg-muted flex items-center justify-center relative overflow-hidden">
        <Loader2 className="w-6 h-6 animate-spin text-brand-500 relative z-10" />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-muted flex flex-col p-4 relative overflow-hidden">
      
      {/* Header */}
      <div className="max-w-5xl mx-auto px-4 mb-5 relative z-10">
        {/* Title Section */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-card border border-border rounded-xl  mb-3 backdrop-blur-md">
            <Wifi className="w-7 h-7 text-primary" />
          </div>
          <h1 className="salfanet-page-title">Beli Voucher WiFi</h1>
          <p className="text-sm text-muted-foreground/80 tracking-wide">Pilih paket sesuai kebutuhan Anda</p>
          {routerName && <p className="mt-1 text-sm font-semibold text-foreground">{routerName}</p>}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-5xl mx-auto px-4 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Packages */}
          <div className="lg:col-span-2">
            <h2 className="text-base font-bold mb-4 flex items-center gap-2 text-foreground">
              <Zap className="w-5 h-5 text-brand-500" />
              Paket Tersedia
            </h2>
            
            {profiles.length === 0 ? (
              <div className="bg-card backdrop-blur-md border-2 border-dashed border-border rounded-lg p-6 text-center">
                <Wifi className="w-8 h-8 text-primary/60 mx-auto mb-2" />
                <p className="text-sm text-muted-foreground/60">{linkError || 'Belum ada paket tersedia'}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {profiles.map((profile) => (
                  <div
                    key={profile.id}
                    onClick={() => setSelectedProfile(profile)}
                    className={`bg-card rounded-lg p-4 cursor-pointer transition ${
                      selectedProfile?.id === profile.id 
                        ? 'border border-brand-500 ' 
                        : 'border border-border hover:border-brand-500/50 hover:'
                    }`}
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        <span className="inline-flex items-center gap-1 px-2 py-1 bg-brand-500/10 text-brand-500 border border-brand-500/50 text-xs font-semibold rounded-md mb-2 ">
                          <Clock className="w-3 h-3" />
                          {formatValidity(profile.validityValue, profile.validityUnit)}
                        </span>
                        <h3 className="text-base font-bold text-white line-clamp-1 mb-1 ">{profile.name}</h3>
                        <div className="flex items-center text-xs text-muted-foreground/80 mt-1">
                          <Clock className="w-3.5 h-3.5 mr-1 text-brand-500" />
                          {formatValidity(profile.validityValue, profile.validityUnit)}
                        </div>
                      </div>
                      {selectedProfile?.id === profile.id && (
                        <CheckCircle className="w-5 h-5 text-brand-500" />
                      )}
                    </div>
                    <div className="pt-3 border-t border-border flex justify-between items-center">
                      <div>
                        <p className="text-xs text-muted-foreground/60 font-medium">Harga</p>
                        <p className="text-base font-bold text-brand-500">{formatCurrency(profile.sellingPrice)}</p>
                      </div>
                      <button className={`px-5 py-2.5 text-[14px] font-bold rounded-md transition ${
                        selectedProfile?.id === profile.id 
                          ? 'bg-brand-500 text-black ' 
                          : 'border border-brand-500/50 text-brand-500 hover:border-brand-500 hover:bg-brand-500/10 hover:'
                      }`}>
                        {selectedProfile?.id === profile.id ? 'Dipilih' : 'Beli'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Order Form */}
          <div>
            <div className="bg-card border border-border rounded-lg  sticky top-4">
              <div className="p-4 border-b-2 border-border">
                <h3 className="flex items-center gap-2 text-base font-bold text-primary">
                  <ShoppingCart className="w-5 h-5 text-primary" />
                  Ringkasan Pesanan
                </h3>
              </div>
              <div className="p-4 space-y-4">
                {selectedProfile ? (
                  <div className="bg-primary/10 border border-border rounded-lg p-3 ">
                    <p className="text-xs font-bold text-brand-500 mb-2">Paket Dipilih</p>
                    <p className="text-base font-bold text-white mb-1 ">{selectedProfile.name}</p>
                    <p className="text-xs text-muted-foreground/80">
                      {formatValidity(selectedProfile.validityValue, selectedProfile.validityUnit)}
                    </p>
                    <div className="pt-3 mt-3 border-t-2 border-border flex justify-between items-baseline">
                      <span className="text-xs text-brand-500 font-semibold">Total Bayar</span>
                      <span className="text-xl font-bold text-brand-500">{formatCurrency(selectedProfile.sellingPrice)}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-card/50 border-2 border-dashed border-border rounded-lg p-5 text-center">
                    <Wifi className="w-8 h-8 text-primary/60 mx-auto mb-2" />
                    <p className="text-sm text-muted-foreground/60 font-medium">Pilih paket terlebih dahulu</p>
                  </div>
                )}

                <form onSubmit={handlePurchase} className="space-y-4">
                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-500 mb-2">
                      <User className="w-3.5 h-3.5 text-brand-500" /> Nama Lengkap *
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      placeholder="Masukkan nama Anda"
                      className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-card/50 text-white placeholder:text-muted-foreground/40 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 focus: transition"
                    />
                  </div>

                  <div>
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-500 mb-2">
                      <Bell className="w-3.5 h-3.5 text-brand-500" /> Kirim Notifikasi Melalui
                    </label>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          value="whatsapp"
                          checked={formData.notificationMethod === 'whatsapp'}
                          onChange={(e) => setFormData({ ...formData, notificationMethod: e.target.value })}
                          className="w-3.5 h-3.5 text-brand-500 focus:ring-2 focus:ring-brand-500"
                        />
                        <span className="text-xs text-muted-foreground/80">WhatsApp saja</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          value="email"
                          checked={formData.notificationMethod === 'email'}
                          onChange={(e) => setFormData({ ...formData, notificationMethod: e.target.value })}
                          className="w-3.5 h-3.5 text-brand-500 focus:ring-2 focus:ring-brand-500"
                        />
                        <span className="text-xs text-muted-foreground/80">Email saja</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          value="both"
                          checked={formData.notificationMethod === 'both'}
                          onChange={(e) => setFormData({ ...formData, notificationMethod: e.target.value })}
                          className="w-3.5 h-3.5 text-brand-500 focus:ring-2 focus:ring-brand-500"
                        />
                        <span className="text-xs text-muted-foreground/80">WhatsApp & Email</span>
                      </label>
                    </div>
                  </div>

                  {(formData.notificationMethod === 'whatsapp' || formData.notificationMethod === 'both') && (
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-500 mb-2">
                        <Phone className="w-3.5 h-3.5 text-brand-500" /> Nomor WhatsApp *
                      </label>
                      <input
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                        required
                        placeholder="08123456789"
                        className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-card/50 text-white placeholder:text-muted-foreground/40 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 focus: transition"
                      />
                    </div>
                  )}

                  {(formData.notificationMethod === 'email' || formData.notificationMethod === 'both') && (
                    <div>
                      <label className="flex items-center gap-1.5 text-xs font-semibold text-brand-500 mb-2">
                        <Mail className="w-3.5 h-3.5 text-brand-500" /> Email *
                      </label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        required
                        placeholder="email@contoh.com"
                        className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-card/50 text-white placeholder:text-muted-foreground/40 focus:ring-2 focus:ring-brand-500 focus:border-brand-500 focus: transition"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={!selectedProfile || purchasing}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-brand-500 hover:bg-brand-500/90 disabled:bg-primary/10 disabled:cursor-not-allowed disabled:shadow-none disabled:text-muted-foreground/40 text-black font-bold rounded-lg transition text-sm"
                  >
                    {purchasing ? (
                      <><Loader2 className="w-5 h-5 animate-spin" />Memproses...</>
                    ) : (
                      <><ShoppingCart className="w-5 h-5" />Beli Sekarang</>
                    )}
                  </button>

                  <p className="text-xs text-center text-muted-foreground/60 font-medium">
                    Dengan melanjutkan, Anda menyetujui syarat & ketentuan
                  </p>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-8 py-4 border-t border-primary/30">
        <p className="text-center text-xs text-gray-500">Powered by {poweredBy}</p>
      </div>
    </div>
  );
}
