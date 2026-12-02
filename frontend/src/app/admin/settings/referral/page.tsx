'use client';

import { useState, useEffect } from 'react';
import { useToast } from '@/components/cyberpunk/CyberToast';
import { useTranslation } from '@/hooks/useTranslation';
import { apiAdmin } from '@/lib/api';
import { Toggle } from '@/components/ui/toggle';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Gift, Save, Loader2, ToggleLeft, ToggleRight,
  Wallet, AlertCircle
} from 'lucide-react';
import { NumberInput } from '@/components/ui/number-input';

interface ReferralConfig {
  enabled: boolean;
  rewardAmount: number;
  rewardType: string;
  rewardBoth: boolean;
  referredAmount: number;
}

interface ReferralConfigResponse {
  success: boolean;
  config: ReferralConfig;
  error?: string;
}

export default function ReferralSettingsPage() {
  const { addToast } = useToast();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: queryData, isLoading: loading } = useApiQuery<ReferralConfigResponse>('/api/admin/referrals/config', { staleTime: 300000 });
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<ReferralConfig>({
    enabled: false,
    rewardAmount: 10000,
    rewardType: 'FIRST_PAYMENT',
    rewardBoth: false,
    referredAmount: 0,
  });

  useEffect(() => {
    if (queryData?.success) {
      setConfig(queryData.config);
    }
  }, [queryData]);

  const saveConfig = async () => {
    setSaving(true);
    try {
      const data = await apiAdmin<ReferralConfigResponse>('/api/admin/referrals/config', {
        method: 'PUT',
        body: JSON.stringify(config),
      });

      if (data.success) {
        addToast({ type: 'success', title: 'Berhasil!', description: t('referrals.saveSuccess') });
        setConfig(data.config);
        queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/referrals/config') });
      } else {
        addToast({ type: 'error', title: 'Error', description: data.error || t('referrals.saveError') });
      }
    } catch (e: unknown) {
      addToast({ type: 'error', title: 'Error', description: (e instanceof Error ? e.message : String(e)) || t('referrals.saveError') });
    } finally {
      setSaving(false);
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-cyan-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
          <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><Gift className="h-5 w-5" /></span>
          {t('referrals.settingsTitle')}
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          {t('referrals.settingsSubtitle')}
        </p>
      </div>

      {/* Enable/Disable */}
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {config.enabled ? (
              <ToggleRight className="w-6 h-6 text-emerald-500" />
            ) : (
              <ToggleLeft className="w-6 h-6 text-muted-foreground" />
            )}
            <div>
              <h3 className="font-semibold text-foreground">{t('referrals.enableSystem')}</h3>
              <p className="text-sm text-muted-foreground">
                {t('referrals.enableDesc')}
              </p>
            </div>
          </div>
          <Toggle checked={config.enabled} onChange={(v) => setConfig({ ...config, enabled: v })} />
        </div>
      </Card>

      {/* Reward Configuration */}
      <Card className="p-5">
        <h3 className="font-semibold text-foreground flex items-center gap-2 mb-4">
          <Wallet className="w-4 h-4 text-cyan-500" />
          {t('referrals.rewardConfig')}
        </h3>

        <div className="space-y-4">
          {/* Reward Type */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {t('referrals.whenReward')}
            </label>
            <select
              value={config.rewardType}
              onChange={(e) => setConfig({ ...config, rewardType: e.target.value })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
            >
              <option value="FIRST_PAYMENT">{t('referrals.afterFirstPayment')}</option>
              <option value="REGISTRATION">{t('referrals.atRegistration')}</option>
            </select>
            <p className="text-xs text-muted-foreground mt-1">
              {config.rewardType === 'FIRST_PAYMENT'
                ? t('referrals.afterFirstPaymentDesc')
                : t('referrals.atRegistrationDesc')}
            </p>
          </div>

          {/* Referrer Reward Amount */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              {t('referrals.referrerBonus')}
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">Rp</span>
              <NumberInput
                type="number"
                value={config.rewardAmount}
                onChange={(e) => setConfig({ ...config, rewardAmount: parseInt(e.target.value) || 0 })}
                min={0}
                step={1000}
                className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-cyan-500/50"
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              {t('referrals.referrerBonusDesc')}
            </p>
          </div>
        </div>
      </Card>

      {/* Summary */}
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-cyan-500 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-muted-foreground">
            <p className="font-medium text-foreground mb-1">{t('referrals.summary')}</p>
            <ul className="space-y-1 list-disc list-inside">
              <li>Status: <span className={config.enabled ? 'text-emerald-500 font-medium' : 'text-red-500 font-medium'}>
                {config.enabled ? t('referrals.statusActive') : t('referrals.statusInactive')}
              </span></li>
              <li>{t('referrals.referrerGets')} <span className="font-medium text-foreground">{formatCurrency(config.rewardAmount)}</span> {t('referrals.perReferral')}</li>
              <li>{t('referrals.rewardGiven')}: <span className="font-medium text-foreground">
                {config.rewardType === 'FIRST_PAYMENT' ? t('referrals.afterFirstPaymentShort') : t('referrals.atRegistrationShort')}
              </span></li>
            </ul>
          </div>
        </div>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={saveConfig} disabled={saving}>
          {saving ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Save className="w-4 h-4 mr-2" />
          )}
          {saving ? t('referrals.saving') : t('referrals.saveSettings')}
        </Button>
      </div>
    </div>
  );
}
