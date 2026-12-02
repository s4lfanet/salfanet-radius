'use client';

import { useState, useEffect } from 'react';
import {
  Send,
  Shield,
  Loader2,
  Database,
} from 'lucide-react';
import { showSuccess, showError } from '@/lib/sweetalert';
import { usePermissions } from '@/hooks/usePermissions';
import { PERMISSIONS } from '@/lib/permissions';
import { useTranslation } from '@/hooks/useTranslation';
import { apiAdmin } from '@/lib/api';
import { formatWIB } from '@/lib/timezone';
import { Toggle } from '@/components/ui/toggle';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { NumberInput } from '@/components/ui/number-input';

interface TelegramSettings {
  enabled: boolean;
  botToken: string;
  chatId: string;
  backupTopicId: string;
  healthTopicId: string;
  schedule: string;
  scheduleTime: string;
  keepLastN: number;
}

interface TelegramSettingsResponse extends TelegramSettings {
  error?: string;
}

interface TelegramSaveResponse {
  success: boolean;
  error?: string;
}

interface TelegramTestResponse {
  success: boolean;
  error?: string;
}

interface BackupStatus {
  success: boolean;
  enabled: boolean;
  canRun: boolean;
  problems: string[];
  nextRunAt: string | null;
  duePending: boolean;
  lastRunner: { at: string; status: string; result: string | null; error: string | null } | null;
  recent: { at: string; filename: string; status: string; sentToTelegram: boolean; error: string | null }[];
}

interface TelegramTestBackupResponse {
  success: boolean;
  filename?: string;
  error?: string;
}

export default function TelegramSettingsPage() {
  const { hasPermission, loading: permLoading } = usePermissions();
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { data: telegramData, isLoading: loading } = useApiQuery<TelegramSettingsResponse>('/api/telegram/settings', { staleTime: 300000, enabled: hasPermission('settings.view') });
  const statusQuery = useApiQuery<BackupStatus>('/api/telegram/backup-status', { staleTime: 30000, enabled: hasPermission('settings.view') });
  const refreshStatus = () => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/telegram/backup-status') });
  const [testing, setTesting] = useState(false);
  const [testingBackup, setTestingBackup] = useState(false);

  const [telegramSettings, setTelegramSettings] = useState<TelegramSettings>({
    enabled: false,
    botToken: '',
    chatId: '',
    backupTopicId: '',
    healthTopicId: '',
    schedule: 'daily',
    scheduleTime: '02:00',
    keepLastN: 7,
  });

  useEffect(() => {
    if (telegramData && !telegramData.error) {
      setTelegramSettings(telegramData);
    }
  }, [telegramData]);

  const handleSaveTelegramSettings = async () => {
    try {
      const data = await apiAdmin<TelegramSaveResponse>('/api/telegram/settings', {
        method: 'POST',
        body: JSON.stringify(telegramSettings),
      });

      if (data.success) {
        // Restart cron jobs to apply new settings
        await apiAdmin('/api/cron/telegram', {
          method: 'POST',
          body: JSON.stringify({ action: 'restart', job: 'all' }),
        });

        await showSuccess(t('settings.telegramTestSuccess'));
        queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/telegram/settings') });
        refreshStatus();
      } else {
        await showError(data.error || t('common.saveFailed'));
      }
    } catch (error: unknown) {
      await showError(t('common.failedSave') + ': ' + (error instanceof Error ? error.message : String(error)));
    }
  };

  const handleTestTelegram = async () => {
    if (!telegramSettings.botToken || !telegramSettings.chatId) {
      await showError(t('settings.enterTokenChatIdFirst'));
      return;
    }

    setTesting(true);
    try {
      const data = await apiAdmin<TelegramTestResponse>('/api/telegram/test', {
        method: 'POST',
        body: JSON.stringify({
          botToken: telegramSettings.botToken,
          chatId: telegramSettings.chatId,
          backupTopicId: telegramSettings.backupTopicId || undefined,
          healthTopicId: telegramSettings.healthTopicId || undefined,
        }),
      });

      if (data.success) {
        await showSuccess(t('settings.telegramTestSuccess'));
      } else {
        await showError(data.error || t('settings.telegramTestFailed'));
      }
    } catch (error: unknown) {
      await showError(t('settings.failedTest') + ': ' + (error instanceof Error ? error.message : String(error)));
    } finally {
      setTesting(false);
    }
  };

  const handleTestBackup = async () => {
    if (!telegramSettings.botToken || !telegramSettings.chatId) {
      await showError(t('settings.enterTokenChatIdFirst'));
      return;
    }

    // Uses what is typed in the form, like Test Connection: no need to save or enable first.
    setTestingBackup(true);
    try {
      const data = await apiAdmin<TelegramTestBackupResponse>('/api/telegram/test-backup', {
        method: 'POST',
        body: JSON.stringify({
          botToken: telegramSettings.botToken,
          chatId: telegramSettings.chatId,
          backupTopicId: telegramSettings.backupTopicId || undefined,
        }),
      });

      if (data.success) {
        await showSuccess(`Backup berhasil dikirim ke Telegram!\nFile: ${data.filename}`);
        refreshStatus();
      } else {
        await showError(data.error || 'Gagal mengirim backup ke Telegram');
      }
    } catch (error: unknown) {
      await showError('Gagal test backup: ' + (error instanceof Error ? error.message : String(error)));
    } finally {
      setTestingBackup(false);
    }
  };

  const canView = hasPermission('settings.view');
  const canEdit = hasPermission(PERMISSIONS.SETTINGS_EDIT);

  if (!permLoading && !canView) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-primary/10 rounded-full blur-3xl"></div>
          <div className="absolute top-1/3 right-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-brand-500/20 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 left-1/2 w-48 h-48 sm:w-96 sm:h-96 bg-pink-500/20 rounded-full blur-3xl"></div>
          <div className="hidden dark:block absolute inset-0 bg-[linear-gradient(rgba(139,92,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(139,92,246,0.03)_1px,transparent_1px)] bg-[size:50px_50px]"></div>
        </div>
        <div className="relative z-10 text-center">
          <Shield className="w-16 h-16 text-red-600 dark:text-red-400 drop- mx-auto mb-4" />
          <h2 className="text-xl sm:text-2xl font-bold text-foreground dark:text-transparent dark:bg-clip-text dark:bg-gradient-to-r dark:from-brand-500 dark:via-white dark:to-pink-500 mb-2">
            Access Denied
          </h2>
          <p className="text-muted-foreground">
            You don&apos;t have permission to view Telegram settings.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-0 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-primary/10 rounded-full blur-3xl"></div>
          <div className="absolute top-1/3 right-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-brand-500/20 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 left-1/2 w-48 h-48 sm:w-96 sm:h-96 bg-pink-500/20 rounded-full blur-3xl"></div>
          <div className="hidden dark:block absolute inset-0 bg-[linear-gradient(rgba(139,92,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(139,92,246,0.03)_1px,transparent_1px)] bg-[size:50px_50px]"></div>
        </div>
        <Loader2 className="w-12 h-12 animate-spin text-brand-500 dark:text-brand-500 dark:drop- relative z-10" />
      </div>
    );
  }

  return (
    <div className="bg-background relative">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-primary/10 rounded-full blur-3xl"></div>
        <div className="absolute top-1/3 right-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-brand-500/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-1/2 w-48 h-48 sm:w-96 sm:h-96 bg-pink-500/20 rounded-full blur-3xl"></div>
        <div className="hidden dark:block absolute inset-0 bg-[linear-gradient(rgba(139,92,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(139,92,246,0.03)_1px,transparent_1px)] bg-[size:50px_50px]"></div>
      </div>

      <div className="relative z-10 space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground dark:text-transparent dark:bg-clip-text dark:bg-gradient-to-r dark:from-brand-500 dark:via-white dark:to-pink-500 dark:drop-">
            <Send className="w-6 h-6 text-brand-500 inline mr-2" />
            Telegram Auto-Backup
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">
            Konfigurasi backup otomatis database melalui Telegram
          </p>
        </div>

        {/* Form */}
        <div className="bg-card rounded-lg border border-border shadow-sm p-6">
          <h3 className="text-lg font-semibold text-foreground mb-4 flex items-center gap-2">
            <Send className="w-5 h-5" />
            Telegram Auto-Backup Configuration
          </h3>

          <div className="space-y-4">
            {/* Enable Toggle */}
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div>
                <label className="font-medium text-foreground">{t('settings.enableAutoBackup')}</label>
                <p className="text-sm text-muted-foreground">{t('settings.autoBackupDesc')}</p>
              </div>
              <Toggle
                checked={telegramSettings.enabled}
                onChange={(v) => setTelegramSettings({ ...telegramSettings, enabled: v })}
                disabled={!canEdit}
              />
            </div>

            {/* Bot Token */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Telegram Bot Token
              </label>
              <input
                type="text"
                value={telegramSettings.botToken || ''}
                onChange={(e) =>
                  setTelegramSettings({ ...telegramSettings, botToken: e.target.value })
                }
                placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyz"
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground"
                disabled={!canEdit}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Get token from @BotFather on Telegram
              </p>
            </div>

            {/* Chat ID */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Chat ID (Group)
              </label>
              <input
                type="text"
                value={telegramSettings.chatId || ''}
                onChange={(e) =>
                  setTelegramSettings({ ...telegramSettings, chatId: e.target.value })
                }
                placeholder="-1001234567890"
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground"
                disabled={!canEdit}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Get Chat ID from @userinfobot or your group
              </p>
            </div>

            {/* Backup Topic ID */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Backup Topic ID
              </label>
              <input
                type="text"
                value={telegramSettings.backupTopicId || ''}
                onChange={(e) =>
                  setTelegramSettings({ ...telegramSettings, backupTopicId: e.target.value })
                }
                placeholder="123"
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground"
                disabled={!canEdit}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Topic ID for backup messages (right-click topic → Copy Link → extract ID)
              </p>
            </div>

            {/* Health Topic ID */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Health Topic ID (Optional)
              </label>
              <input
                type="text"
                value={telegramSettings.healthTopicId || ''}
                onChange={(e) =>
                  setTelegramSettings({ ...telegramSettings, healthTopicId: e.target.value })
                }
                placeholder="456"
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground"
                disabled={!canEdit}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Topic ID for health check reports
              </p>
            </div>

            {/* Schedule */}
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Schedule
                </label>
                <select
                  value={telegramSettings.schedule || 'daily'}
                  onChange={(e) =>
                    setTelegramSettings({ ...telegramSettings, schedule: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground"
                  disabled={!canEdit}
                >
                  <option value="daily">{t('settings.dailyOption')}</option>
                  <option value="12h">{t('settings.every12Hours')}</option>
                  <option value="6h">{t('settings.every6Hours')}</option>
                  <option value="weekly">{t('settings.weeklySunday')}</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-2">
                  Time (WIB)
                </label>
                <input
                  type="time"
                  value={telegramSettings.scheduleTime || '00:00'}
                  onChange={(e) =>
                    setTelegramSettings({ ...telegramSettings, scheduleTime: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground"
                  disabled={!canEdit}
                />
              </div>
            </div>

            {/* Keep Last N */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Keep Last Backups
              </label>
              <NumberInput
                type="number"
                min="1"
                max="30"
                value={telegramSettings.keepLastN || 7}
                onChange={(e) =>
                  setTelegramSettings({ ...telegramSettings, keepLastN: parseInt(e.target.value) || 7 })
                }
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-foreground"
                disabled={!canEdit}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Automatically delete old backups, keep only last N files
              </p>
            </div>

            {/* Action Buttons */}
            {canEdit && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4">
                <button
                  onClick={handleTestTelegram}
                  disabled={testing || testingBackup}
                  className="px-4 py-2 border border-primary text-primary dark:text-violet-200 hover:bg-primary/10 dark:hover:bg-primary/20 rounded-lg transition flex items-center justify-center gap-2"
                >
                  {testing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Testing...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Test Connection
                    </>
                  )}
                </button>
                <button
                  onClick={handleTestBackup}
                  disabled={testing || testingBackup}
                  className="px-4 py-2 border border-emerald-500 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10 rounded-lg transition flex items-center justify-center gap-2"
                >
                  {testingBackup ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Database className="w-4 h-4" />
                      Test Auto Backup
                    </>
                  )}
                </button>
                <button
                  onClick={handleSaveTelegramSettings}
                  disabled={testing || testingBackup}
                  className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground text-white rounded-lg transition"
                >
                  Save Settings
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Status backup otomatis */}
        {statusQuery.data?.success && (
          <div className="bg-card rounded-lg border border-border shadow-sm p-6">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-semibold text-foreground">Status Backup Otomatis</h3>
              <button onClick={refreshStatus} className="text-xs text-muted-foreground hover:text-foreground">Muat ulang</button>
            </div>
            {statusQuery.data.problems.length > 0 ? (
              <ul className="text-sm text-amber-700 dark:text-amber-400 space-y-1 list-disc list-inside mb-3">
                {statusQuery.data.problems.map((p) => <li key={p}>{p}</li>)}
              </ul>
            ) : (
              <p className="text-sm text-emerald-700 dark:text-emerald-400 mb-3">
                Siap berjalan.
                {statusQuery.data.duePending
                  ? ' Ada jadwal yang belum terkirim ke Telegram; dicoba otomatis dalam beberapa menit.'
                  : statusQuery.data.nextRunAt
                    ? ` Backup berikutnya ${formatWIB(statusQuery.data.nextRunAt, 'dd MMM yyyy HH:mm')}.`
                    : ''}
              </p>
            )}
            <p className="text-xs text-muted-foreground mb-3">
              Pengaturan yang baru disimpan baru dipakai pada jadwal berikutnya, bukan langsung. Untuk mencoba sekarang, pakai Test Auto Backup.
            </p>
            {statusQuery.data.recent.length > 0 ? (
              <ul className="divide-y divide-border text-sm">
                {statusQuery.data.recent.map((b) => (
                  <li key={b.at + b.filename} className="py-2">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-muted-foreground">{formatWIB(b.at, 'dd MMM yyyy HH:mm')}</span>
                      <span className={b.status === 'success' && b.sentToTelegram ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>
                        {b.status !== 'success' ? 'Gagal dibuat' : b.sentToTelegram ? 'Terkirim ke Telegram' : 'Tersimpan di server, gagal dikirim'}
                      </span>
                    </div>
                    {b.error && <p className="text-xs text-muted-foreground mt-1 break-words">{b.error}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Belum ada backup otomatis tercatat.</p>
            )}
            {statusQuery.data.lastRunner && (
              <p className="text-xs text-muted-foreground mt-3 break-words">
                Pengecekan terakhir {formatWIB(statusQuery.data.lastRunner.at, 'dd MMM yyyy HH:mm')}: {statusQuery.data.lastRunner.status}
                {statusQuery.data.lastRunner.result ? ` ${statusQuery.data.lastRunner.result}` : ''}
                {statusQuery.data.lastRunner.error ? ` ${statusQuery.data.lastRunner.error}` : ''}
              </p>
            )}
          </div>
        )}

        {/* Info Card */}
        <div className="bg-primary/10 dark:bg-primary/20 border border-primary/30 dark:border-primary/40 rounded-lg p-4">
          <h4 className="font-medium text-foreground dark:text-violet-200 mb-2">
            📘 How to Setup Telegram Backup
          </h4>
          <ol className="text-sm text-foreground dark:text-violet-100 space-y-1 list-decimal list-inside">
            <li>Create a bot via @BotFather on Telegram and get the Bot Token</li>
            <li>Create a group, add your bot as admin</li>
            <li>Enable Topics in group settings</li>
            <li>Create topics: &quot;Backup&quot; and &quot;Health&quot;</li>
            <li>Get Chat ID from @getidsbot in your group</li>
            <li>Right-click each topic → Copy Link → extract topic ID from URL</li>
            <li>Enter all credentials above and click &quot;Save Settings&quot;</li>
            <li>Click &quot;Test Connection&quot; to verify bot can send messages</li>
            <li>Click &quot;Test Auto Backup&quot; to send an actual backup file to Telegram</li>
            <li>Enable auto-backup and save settings</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
