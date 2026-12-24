'use client';

import { useState, useEffect } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { Server, Loader2, Zap, Save, CheckCircle, Info, ExternalLink, ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useToast } from '@/components/cyberpunk/CyberToast';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { NbiSecurityWarningModal } from '@/components/genieacs/NbiSecurityWarningModal';

interface GenieACSSettings {
  id?: string;
  host: string;
  username: string;
  password: string;
  isActive: boolean;
  hasPassword?: boolean;
  nbiSecurityAcknowledged?: boolean;
  provider?: 'genieacs' | 'native';
}

interface GenieACSSettingsResponse {
  settings?: GenieACSSettings;
}

interface GenieACSDevicesResponse {
  devices?: unknown[];
}

interface GenieACSTestResponse {
  success: boolean;
  deviceCount?: number;
  error?: string;
}

export default function GenieACSSettingsPage() {
  const { t } = useTranslation();
  const { addToast } = useToast();
  const queryClient = useQueryClient();
  const { data: settingsData, isLoading: loading } = useApiQuery<GenieACSSettingsResponse>('/api/settings/genieacs', { staleTime: 300000 });
  const { data: devicesData } = useApiQuery<GenieACSDevicesResponse>('/api/settings/genieacs/devices', { staleTime: 300000 });
  const [settings, setSettings] = useState<GenieACSSettings>({
    host: '',
    username: '',
    password: '',
    isActive: false,
    provider: 'genieacs'
  });
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [deviceCount, setDeviceCount] = useState(0);
  const [nbiWarningOpen, setNbiWarningOpen] = useState(false);
  const [nbiWarningDismissedThisVisit, setNbiWarningDismissedThisVisit] = useState(false);

  useEffect(() => {
    if (settingsData?.settings) {
      setSettings({
        id: settingsData.settings.id ?? '',
        host: settingsData.settings.host ?? '',
        username: settingsData.settings.username ?? '',
        password: '',
        isActive: settingsData.settings.isActive ?? false,
        hasPassword: settingsData.settings.hasPassword ?? false,
        nbiSecurityAcknowledged: settingsData.settings.nbiSecurityAcknowledged ?? false,
        provider: settingsData.settings.provider === 'native' ? 'native' : 'genieacs'
      });
    }
  }, [settingsData]);

  // Show the NBI security warning once per visit until acknowledged (persisted
  // to the DB once a settings row exists) — see NbiSecurityWarningModal.
  useEffect(() => {
    if (loading || nbiWarningDismissedThisVisit) return;
    setNbiWarningOpen(!settings.nbiSecurityAcknowledged);
  }, [loading, settings.nbiSecurityAcknowledged, nbiWarningDismissedThisVisit]);

  const acknowledgeNbiWarning = async () => {
    try {
      if (settings.id) {
        await apiAdmin('/api/settings/genieacs', {
          method: 'PATCH',
          body: JSON.stringify({ nbiSecurityAcknowledged: true }),
        });
        queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/settings/genieacs') });
      }
      // No settings row yet — nothing to persist against. The next successful
      // save (handleSaveSettings) sends nbiSecurityAcknowledged: true too, so
      // it's captured as soon as there's a row to attach it to.
      setSettings((prev) => ({ ...prev, nbiSecurityAcknowledged: true }));
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : t('genieacs.securityAckFailed');
      addToast({ type: 'warning', title: t('genieacs.attention'), description: msg });
    } finally {
      setNbiWarningOpen(false);
    }
  };

  useEffect(() => {
    setDeviceCount(devicesData?.devices?.length || 0);
  }, [devicesData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.host || !settings.username || (!settings.password && !settings.hasPassword)) {
      addToast({ type: 'warning', title: t('genieacs.attention'), description: t('genieacs.requiredFields') });
      return;
    }
    setSaving(true);
    try {
      const payload: Record<string, string | boolean> = {
        host: settings.host,
        username: settings.username,
        provider: settings.provider === 'native' ? 'native' : 'genieacs',
      };
      if (settings.password) payload.password = settings.password;
      // Belt-and-suspenders: if the admin already acknowledged the NBI
      // security warning locally before a settings row existed yet, this is
      // where that finally gets persisted (PATCH can't target a nonexistent row).
      if (settings.nbiSecurityAcknowledged) payload.nbiSecurityAcknowledged = true;
      await apiAdmin('/api/settings/genieacs', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
      setSettings(prev => ({ ...prev, hasPassword: true, password: '', isActive: true }));
      addToast({ type: 'success', title: t('common.success'), description: t('genieacs.settingsSaved'), duration: 2000 });
      queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/settings/genieacs') });
      queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/settings/genieacs/devices') });
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : t('genieacs.saveFailed');
      addToast({ type: 'error', title: t('common.error'), description: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async () => {
    if (!settings.host) {
      addToast({ type: 'warning', title: t('genieacs.attention'), description: t('genieacs.enterUrlFirst') });
      return;
    }
    setTesting(true);
    try {
      const data = await apiAdmin<GenieACSTestResponse>('/api/settings/genieacs/test', {
        method: 'POST',
        body: JSON.stringify({ host: settings.host, username: settings.username, password: settings.password, provider: settings.provider === 'native' ? 'native' : 'genieacs' })
      });
      if (data.success) {
        addToast({ type: 'success', title: t('genieacs.connectionSuccess'), description: t('genieacs.serverReachable').replace('{count}', String(data.deviceCount || 0)), duration: 3000 });
      } else {
        throw new Error(data.error || t('genieacs.connectionFailed'));
      }
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : t('genieacs.failedToConnect');
      addToast({ type: 'error', title: t('genieacs.connectionFailed'), description: msg });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-12 h-12 animate-spin text-brand-500 dark:text-brand-500 dark:drop- relative z-10" />
      </div>
    );
  }

  return (
    <div className="bg-background relative">
      <NbiSecurityWarningModal
        isOpen={nbiWarningOpen}
        onClose={() => { setNbiWarningOpen(false); setNbiWarningDismissedThisVisit(true); }}
        onAcknowledge={acknowledgeNbiWarning}
      />
      <div className="relative z-10 space-y-6 max-w-2xl">
        {/* Header */}
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
            <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm sm:inline-flex"><Server className="h-5 w-5" /></span>
            {t('genieacs.title')}
          </h1>
          <div className="flex items-center justify-between mt-2">
            <p className="text-xs sm:text-sm text-muted-foreground">
              {t('genieacs.subtitle')}
            </p>
            <span className={`px-2 py-1 text-xs font-medium rounded ${settings.isActive ? 'bg-success/100' : 'bg-destructive/100'}`}>
              {settings.isActive ? t('genieacs.active') : t('genieacs.inactive')}
            </span>
          </div>
          <button
            type="button"
            onClick={() => { setNbiWarningDismissedThisVisit(false); setNbiWarningOpen(true); }}
            className="flex items-center gap-1 mt-2 text-xs text-destructive hover:underline"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            {t('genieacs.securityReviewLink')}
          </button>
        </div>

      {/* Quick Stats */}
      {settings.isActive && (
        <div className="ao-card p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 dark:bg-primary/20">
                <Server className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">{deviceCount} {t('genieacs.device')}</p>
                <p className="text-xs text-muted-foreground">{t('genieacs.connectedToGenieacs')}</p>
              </div>
            </div>
            <Link
              href="/admin/genieacs/devices"
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-primary border border-primary hover:bg-primary/10 dark:hover:bg-primary/20 rounded-lg transition-colors"
            >
              <ExternalLink className="w-3 h-3" />
              {t('genieacs.viewDevices')}
            </Link>
          </div>
        </div>
      )}

      {/* Settings Form */}
      <div className="ao-card overflow-hidden">
        <div className="p-3 border-b border-border bg-muted">
          <h2 className="text-sm font-semibold text-foreground">{t('genieacs.serverConfiguration')}</h2>
          <p className="text-xs text-muted-foreground mt-0.5">{t('genieacs.enterCredentials')}</p>
        </div>

        <form onSubmit={handleSaveSettings} className="p-4 space-y-4">
          {/* Status Info */}
          {settings.hasPassword && (
            <div className="flex items-center gap-2 p-3 bg-success/10 border border-success/30 rounded-lg">
              <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />
              <p className="text-xs text-success">{t('genieacs.credentialsSaved')}</p>
            </div>
          )}

          {/* Penyedia ACS */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">Penyedia ACS</label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {([
                ['genieacs', 'GenieACS asli', 'Server GenieACS sendiri (NBI port 7557).'],
                ['native', 'Native ACS (Salfanet NMS)', 'ACS bawaan Salfanet NMS lewat API kompatibel NBI.'],
              ] as const).map(([value, label, desc]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setSettings({ ...settings, provider: value })}
                  className={`text-left p-3 rounded-lg border text-xs transition-colors ${settings.provider === value ? 'border-primary bg-primary/10' : 'border-border bg-card hover:bg-muted'}`}
                >
                  <span className="block font-medium text-foreground">{label}</span>
                  <span className="block text-muted-foreground mt-0.5">{desc}</span>
                </button>
              ))}
            </div>
            {settings.provider === 'native' && (
              <p className="text-xs text-muted-foreground mt-2">
                <b>Native ACS mandiri:</b> isi URL <code>https://alamat-acs/nbi</code> (bila hanya domain, <code>/nbi</code> ditambah otomatis), username bebas (mis. <code>radius</code>),
                kata sandi = <b>kata sandi NBI</b> yang diatur di halaman Pengaturan Native ACS (NBI harus diaktifkan di sana).{' '}
                <b>Native ACS di dalam NMS:</b> URL <code>http://192.168.54.131:5000/api/v1/acs/nbi</code>, kata sandi = <b>token API NMS</b> (NMS → Kustomisasi, kemampuan <code>acs:read,acs:write</code>).{' '}
                Preset, Provision, dan Virtual Parameter
                tidak dipakai di mode ini — atur lewat tab Provisioning/Preset di NMS. Lihat <Link href="/admin/genieacs/guide" className="text-primary underline">Panduan</Link>.
              </p>
            )}
          </div>

          {/* Info Box */}
          {settings.provider !== 'native' && <div className="flex items-start gap-2 p-3 bg-primary/10 border border-primary/30 rounded-lg">
            <Info className="w-4 h-4 text-primary flex-shrink-0 mt-0.5" />
            <div className="text-xs text-primary">
              <p className="font-medium mb-1">{t('genieacs.nbiApiInfo')}</p>
              <p>{t('genieacs.nbiApiHelp')}</p>
            </div>
          </div>}

          {/* Server URL */}
          <div>
            <label className="block text-xs font-medium text-foreground mb-1.5">
              {t('genieacs.serverUrl')} <span className="text-destructive">*</span>
            </label>
            <input
              type="url"
              value={settings.host || ''}
              onChange={(e) => setSettings({ ...settings, host: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-card focus:ring-2 focus:ring-primary focus:border-primary"
              placeholder={settings.provider === 'native' ? 'https://acs.contoh.id/nbi' : 'http://genieacs.local:7557'}
              required
            />
          </div>

          {/* Username & Password */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                {t('genieacs.username')} <span className="text-destructive">*</span>
              </label>
              <input
                type="text"
                value={settings.username || ''}
                onChange={(e) => setSettings({ ...settings, username: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-card focus:ring-2 focus:ring-primary focus:border-primary"
                placeholder={settings.provider === 'native' ? 'radius' : 'admin'}
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-foreground mb-1.5">
                {t('genieacs.password')} {!settings.hasPassword && <span className="text-destructive">*</span>}
              </label>
              <input
                type="password"
                value={settings.password || ''}
                onChange={(e) => setSettings({ ...settings, password: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-card focus:ring-2 focus:ring-primary focus:border-primary"
                placeholder={settings.hasPassword ? t('genieacs.passwordUnchanged') : '********'}
                required={!settings.hasPassword}
              />
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing || !settings.host}
              className="flex items-center gap-1.5 px-4 py-2 text-primary border border-primary hover:bg-primary/10 dark:hover:bg-primary/20 text-xs font-medium rounded-lg disabled:opacity-50 transition-colors"
            >
              {testing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
              {t('genieacs.testConnection')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded-xl disabled:opacity-50 transition-colors"
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              {t('genieacs.saveSettings')}
            </button>
          </div>
        </form>
      </div>

      {/* Help Section */}
      <div className="ao-card p-4">
        <h3 className="text-sm font-semibold text-foreground mb-2">{t('genieacs.help')}</h3>
        <ul className="text-xs text-muted-foreground dark:text-muted-foreground space-y-1.5">
          <li className="flex items-start gap-2">
            <span className="text-primary">•</span>
            {t('genieacs.ensureAccessible')}
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary">•</span>
            {t('genieacs.defaultPort')}
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary">•</span>
            {t('genieacs.useTestConnection')}
          </li>
          <li className="flex items-start gap-2">
            <span className="text-primary">•</span>
            {t('genieacs.afterConfig')}
          </li>
        </ul>
      </div>
      </div>
    </div>
  );
}
