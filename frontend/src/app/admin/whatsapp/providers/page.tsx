'use client';

import { useState, useEffect, useRef } from 'react';
import { MessageSquare } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';
import { useToast } from '@/components/cyberpunk/CyberToast';
import {
  SimpleModal,
  ModalHeader,
  ModalTitle,
  ModalBody,
  ModalFooter,
  ModalInput,
  ModalSelect,
  ModalTextarea,
  ModalLabel,
  ModalButton,
} from '@/components/cyberpunk';
import { apiAdmin, buildUrl } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';

interface Provider {
  id: string;
  name: string;
  type: string;
  apiUrl: string;
  apiKey: string | null;
  senderNumber?: string | null;
  templateName?: string | null;
  templateLang?: string | null;
  priority: number;
  isActive: boolean;
  description: string | null;
}

interface ProviderStatus {
  status: string;
  connected: boolean;
  phone?: string | null;
  name?: string | null;
}

export default function WhatsAppProvidersPage() {
  const { t } = useTranslation();
  const { addToast, confirm } = useToast();
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editingProvider, setEditingProvider] = useState<Provider | null>(null);
  const [showQrModal, setShowQrModal] = useState(false);
  const [qrProvider, setQrProvider] = useState<Provider | null>(null);
  const [qrImage, setQrImage] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrTimedOut, setQrTimedOut] = useState(false);
  const [qrWaitMessage, setQrWaitMessage] = useState('');
  const qrRetryRef = useRef(0);
  const [qrConnected, setQrConnected] = useState(false);
  const [_qrPollingRef, setQrPollingRef] = useState<ReturnType<typeof setInterval> | null>(null);
  const showQrModalRef = useRef(false);
  const [providerStatuses, setProviderStatuses] = useState<Record<string, ProviderStatus>>({});
  const [restartingProvider, setRestartingProvider] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // ─── React Query: Providers list ─────────────────────────────────────────────
  const { data: providersData, isLoading: loading } = useApiQuery<Provider[]>('/api/whatsapp/providers', { staleTime: 30000 });
  const providers = (providersData ?? []).sort((a, b) => a.priority - b.priority);

  const invalidateProviders = () => {
    queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/whatsapp/providers') });
  };

  const copyWebhookUrl = async () => {
    const webhookUrl = `${window.location.origin}/api/whatsapp/webhook`;
    try {
      await navigator.clipboard.writeText(webhookUrl);
      setCopiedWebhook(true);
      setTimeout(() => setCopiedWebhook(false), 2000);
    } catch {
      addToast({ type: 'error', title: 'Error!', description: 'Gagal menyalin URL' });
    }
  };

  const [formData, setFormData] = useState({
    name: '',
    type: 'mpwa',
    apiUrl: '',
    apiKey: '',
    senderNumber: '',
    templateName: '',
    templateLang: 'id',
    priority: 0,
    description: ''
  });

  // Default base URLs for cloud/well-known providers.
  // Self-hosted types (mpwa, waha, gowa, wablast) intentionally have no default.
  const DEFAULT_URLS: Record<string, string> = {
    fonnte: 'https://api.fonnte.com/send',
    wablas: 'https://wa.wablas.com',
    kirimi: 'https://api.kirimi.id',
    gokachat: 'https://gokachat.com/api/v1/unofficial',
    meta: 'https://graph.facebook.com/v22.0',
    '360dialog': 'https://waba-v2.360dialog.io',
    twilio: 'https://api.twilio.com',
    qiscus: 'https://omnichannel.qiscus.com',
    qontak: 'https://service-chat.qontak.com',
    baileys: 'internal',
  };

  // Known Wablas server hostnames - user picks one which sets apiUrl
  const WABLAS_SERVERS = [
    'wa', 'jakarta', 'pati', 'deu', 'kudus', 'solo', 'bogor', 'jogja', 'bandung',
  ];

  const handleTypeChange = (newType: string) => {
    const newDefault = DEFAULT_URLS[newType] || '';
    // Auto-fill URL when: field is empty, OR the current value is already a known default URL
    const isCurrentlyDefault =
      formData.apiUrl === '' ||
      Object.values(DEFAULT_URLS).includes(formData.apiUrl);
    setFormData({
      ...formData,
      type: newType,
      apiUrl: isCurrentlyDefault ? newDefault : formData.apiUrl,
      apiKey: newType === 'baileys' ? 'internal' : formData.apiKey,
    });
  };

  useEffect(() => {
    const interval = setInterval(() => {
      fetchAllStatuses();
    }, 30000);
    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (providers.length > 0) {
      fetchAllStatuses();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [providers]);

  const fetchAllStatuses = async () => {
    if (providers.length === 0) return;

    const newStatuses: Record<string, ProviderStatus> = {};

    await Promise.all(
      providers.map(async (provider) => {
        if (provider.type === 'mpwa' || provider.type === 'waha' || provider.type === 'gowa' || provider.type === 'baileys') {
          try {
            const data = await apiAdmin<ProviderStatus>(`/api/whatsapp/providers/${provider.id}/status`);
            newStatuses[provider.id] = data;
          } catch (error) {
            console.error(`Error fetching status for ${provider.name}:`, error);
          }
        }
      })
    );

    setProviderStatuses(prev => ({ ...prev, ...newStatuses }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name || !formData.type || (formData.type !== 'baileys' && !formData.apiUrl)) {
      addToast({ type: 'error', title: 'Error!', description: t('whatsapp.nameTypeUrlRequired') });
      return;
    }

    if ((formData.type === 'mpwa' || formData.type === 'gowa' || formData.type === 'kirimi' || formData.type === 'gokachat') && !formData.apiKey) {
      addToast({ type: 'error', title: 'Error!', description: t('whatsapp.apiKeyRequiredFor').replace('{type}', formData.type.toUpperCase()) });
      return;
    }

    if (formData.type === 'meta') {
      if (!formData.apiKey) {
        addToast({ type: 'error', title: 'Error!', description: 'Access token wajib diisi untuk WhatsApp Cloud API' });
        return;
      }
      if (!/^\d{8,20}$/.test(formData.senderNumber.trim())) {
        addToast({ type: 'error', title: 'Error!', description: 'Phone Number ID harus berupa angka (bukan nomor telepon)' });
        return;
      }
    }

    if (formData.type === '360dialog' && !formData.apiKey) {
      addToast({ type: 'error', title: 'Error!', description: 'API key wajib diisi untuk 360dialog' });
      return;
    }

    if (formData.type === 'qiscus' || formData.type === 'qontak') {
      if (!formData.apiKey || !formData.senderNumber.trim()) {
        addToast({ type: 'error', title: 'Error!', description: formData.type === 'qiscus' ? 'API Key (AppID:SecretKey) dan Channel ID wajib diisi untuk Qiscus' : 'Token dan Channel Integration ID wajib diisi untuk Qontak' });
        return;
      }
      if (formData.type === 'qontak' && !formData.templateName.trim()) {
        addToast({ type: 'error', title: 'Error!', description: 'Qontak hanya mengirim lewat template: isi Message Template ID' });
        return;
      }
    }

    if (formData.type === 'twilio') {
      if (!/^AC[0-9a-fA-F]{32}:.+/.test(formData.apiKey.trim())) {
        addToast({ type: 'error', title: 'Error!', description: 'API Key Twilio harus format AccountSid:AuthToken' });
        return;
      }
      if (!formData.senderNumber.replace(/\D/g, '')) {
        addToast({ type: 'error', title: 'Error!', description: 'Nomor pengirim WhatsApp Twilio wajib diisi' });
        return;
      }
    }

    if (formData.type === 'kirimi' && !formData.senderNumber) {
      addToast({ type: 'error', title: 'Error!', description: 'Device ID wajib diisi untuk Kirimi.id' });
      return;
    }

    if (formData.type === 'mpwa' && !formData.senderNumber) {
      addToast({ type: 'error', title: 'Error!', description: t('whatsapp.senderNumberRequiredMpwa') });
      return;
    }

    try {
      const url = editingProvider
        ? `/api/whatsapp/providers/${editingProvider.id}`
        : '/api/whatsapp/providers';

      await apiAdmin(url, {
        method: editingProvider ? 'PUT' : 'POST',
        body: JSON.stringify({
          ...formData,
          // Ensure baileys has 'internal' for required fields if they are missing
          apiUrl: formData.type === 'baileys' ? (formData.apiUrl || 'internal') : formData.apiUrl,
          apiKey: formData.type === 'baileys' ? (formData.apiKey || 'internal') : formData.apiKey,
        })
      });

      addToast({ type: 'success', title: t('common.success'), description: t('whatsapp.providerSaved') });
      invalidateProviders();
      resetForm();
    } catch (error: unknown) {
      console.error('Error saving provider:', error);
      addToast({ type: 'error', title: 'Error!', description: (error instanceof Error ? error.message : String(error)) || t('whatsapp.failedSaveProvider') });
    }
  };

  const toggleActive = async (id: string, currentStatus: boolean) => {
    try {
      await apiAdmin(`/api/whatsapp/providers/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !currentStatus })
      });

      addToast({ type: 'success', title: t('common.success'), description: !currentStatus ? t('whatsapp.providerActivated') : t('whatsapp.providerDeactivated') });
      invalidateProviders();
    } catch (error: unknown) {
      console.error('Error toggling provider:', error);
      addToast({ type: 'error', title: 'Error!', description: (error instanceof Error ? error.message : String(error)) || t('whatsapp.failedToggleProvider') });
    }
  };

  const deleteProvider = async (id: string) => {
    if (!await confirm({
      title: t('whatsapp.deleteProvider'),
      message: t('whatsapp.deleteProviderConfirm'),
      confirmText: t('common.yesDelete'),
      cancelText: t('common.cancel'),
      variant: 'danger',
    })) return;

    try {
      await apiAdmin(`/api/whatsapp/providers/${id}`, {
        method: 'DELETE'
      });

      addToast({ type: 'success', title: t('common.deleted'), description: t('whatsapp.providerDeleted') });
      invalidateProviders();
    } catch (error: unknown) {
      console.error('Error deleting provider:', error);
      addToast({ type: 'error', title: 'Error!', description: (error instanceof Error ? error.message : String(error)) || t('whatsapp.failedDeleteProvider') });
    }
  };

  const editProvider = (provider: Provider) => {
    setEditingProvider(provider);
    setFormData({
      name: provider.name,
      type: provider.type,
      apiUrl: provider.apiUrl,
      apiKey: provider.apiKey || '',
      senderNumber: provider.senderNumber || '',
      templateName: provider.templateName || '',
      templateLang: provider.templateLang || 'id',
      priority: provider.priority,
      description: provider.description || ''
    });
    setShowForm(true);
  };

  // Penyedia baru menjadi cadangan di urutan paling akhir, bukan menyamai yang utama.
  const openNewProvider = () => {
    setFormData((f) => ({ ...f, priority: providers.length ? Math.max(...providers.map((p) => p.priority)) + 1 : 0 }));
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'mpwa',
      apiUrl: '',
      apiKey: '',
      senderNumber: '',
      templateName: '',
      templateLang: 'id',
      priority: 0,
      description: ''
    });
    setEditingProvider(null);
    setShowForm(false);
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'mpwa': return 'bg-primary/20 text-primary dark:bg-primary/20 dark:text-primary';
      case 'waha': return 'bg-accent/20 text-accent dark:bg-purple-900/30 dark:text-primary';
      case 'fonnte': return 'bg-success/20 text-success dark:bg-green-900/30 dark:text-success';
      case 'wablas': return 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400';
      case 'gowa': return 'bg-teal-100 text-teal-700 dark:bg-teal-900/30 dark:text-teal-400';
      case 'wablast': return 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400';
      case 'kirimi': return 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400';
      case 'gokachat': return 'bg-lime-100 text-lime-700 dark:bg-lime-900/30 dark:text-lime-400';
      case 'meta': return 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400';
      case '360dialog': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400';
      case 'twilio': return 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400';
      case 'qiscus': return 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-400';
      case 'qontak': return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
      case 'baileys': return 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400';
      default: return 'bg-gray-100 text-foreground dark:bg-gray-800 dark:text-muted-foreground';
    }
  };

  const restartSession = async (provider: Provider) => {
    if (!await confirm({
      title: t('whatsapp.restartSessionTitle', { name: provider.name }),
      message: `${t('whatsapp.restartInstructions')} ${t('whatsapp.restartDesc')}`,
      confirmText: t('whatsapp.yesRestart'),
      cancelText: t('common.cancel'),
      variant: 'warning',
    })) return;

    setRestartingProvider(provider.id);

    try {
      const _data = await apiAdmin(`/api/whatsapp/providers/${provider.id}/restart`, {
        method: 'POST'
      });

      addToast({ type: 'success', title: t('common.success'), description: t('whatsapp.sessionRestarted') });
      fetchAllStatuses();

      setTimeout(() => {
        showQrCode(provider);
      }, 1000);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : t('whatsapp.failedRestartSession');
      addToast({ type: 'error', title: 'Error!', description: errorMessage });
    } finally {
      setRestartingProvider(null);
    }
  };

  const stopQrPolling = () => {
    setQrPollingRef(prev => {
      if (prev) clearInterval(prev);
      return null;
    });
  };

  const closeQrModal = () => {
    stopQrPolling();
    showQrModalRef.current = false;
    setShowQrModal(false);
    setQrImage(null);
    setQrConnected(false);
    // Auto-refresh statuses so provider card updates without page reload
    setTimeout(() => fetchAllStatuses(), 500);
  };

  const startQrPolling = (provider: Provider) => {
    stopQrPolling();
    const interval = setInterval(async () => {
      try {
        const data = await apiAdmin<ProviderStatus>(`/api/whatsapp/providers/${provider.id}/status`);
        if (data.connected) {
          stopQrPolling();
          setQrConnected(true);
          setQrImage(null);
          setProviderStatuses(prev => ({ ...prev, [provider.id]: data }));
        }
      } catch {
        // ignore polling errors
      }
    }, 3000);
    setQrPollingRef(interval);
  };

  const showQrCode = async (provider: Provider, isRetry = false) => {
    if (!isRetry) qrRetryRef.current = 0;
    showQrModalRef.current = true;
    setQrTimedOut(false);
    if (!isRetry) setQrWaitMessage('');
    setQrProvider(provider);
    setShowQrModal(true);
    setQrLoading(true);
    setQrImage(null);
    setQrConnected(false);
    stopQrPolling();

    let retrying = false;
    try {
      const url = `/api/whatsapp/providers/${provider.id}/qr`;
      const response = await fetch(buildUrl(url), { credentials: 'include' });

      if (response.status === 202) {
        const waiting = await response.json().catch(() => ({}));
        setQrWaitMessage(typeof waiting?.message === 'string' ? waiting.message : '');
        qrRetryRef.current += 1;
        if (qrRetryRef.current > 40) {
          setQrTimedOut(true);
        } else {
          retrying = true;
          setTimeout(() => {
            if (showQrModalRef.current) showQrCode(provider, true);
          }, 2500);
        }
      } else if (response.ok) {
        if (provider.type === 'mpwa' || provider.type === 'baileys') {
          const data = await response.json();
          if (data.status === 'qrcode' && data.qrcode) {
            setQrImage(data.qrcode);
            startQrPolling(provider);
          } else {
            addToast({ type: 'info', title: 'Info', description: `${t('whatsapp.deviceStatusPrefix')}: ${data.message || data.status}` });
          }
        } else {
          const blob = await response.blob();
          const imageUrl = URL.createObjectURL(blob);
          setQrImage(imageUrl);
          startQrPolling(provider);
        }
      } else if (response.status === 422) {
        const errorData = await response.json();
        addToast({ type: 'info', title: 'Info', description: errorData.error || t('whatsapp.deviceAlreadyConnected') });
        closeQrModal();
      } else {
        const errorData = await response.json();
        addToast({ type: 'error', title: 'Error!', description: errorData.error || t('whatsapp.failedFetchQr') });
        setShowQrModal(false);
      }
    } catch (error) {
      console.error('Error fetching QR:', error);
      addToast({ type: 'error', title: 'Error!', description: t('whatsapp.errorFetchingQr') });
      setShowQrModal(false);
    } finally {
      if (!retrying) setQrLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-12 h-12 border-4 border-brand-500 dark:border-brand-500 border-t-transparent rounded-full animate-spin dark:drop- relative z-10"></div>
      </div>
    );
  }

  return (
    <div className="bg-background relative">
      <div className="relative z-10 space-y-6">
        <div className="max-w-7xl mx-auto space-y-3">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight"><span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm sm:inline-flex"><MessageSquare className="h-5 w-5" /></span>{t('whatsapp.providersTitle')}</h1>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">{t('whatsapp.providersSubtitle')}</p>
            </div>
            <button
              onClick={openNewProvider}
              className="h-7 px-3 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded-xl transition-colors flex items-center gap-1.5 self-start sm:self-auto"
            >
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              {t('whatsapp.addProvider')}
            </button>
          </div>

          {/* Webhook URL Info */}
          <div className="ao-card p-3">
            <div className="flex items-start gap-2">
              <svg className="w-4 h-4 text-primary mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-foreground mb-1">Webhook URL (Incoming Messages)</p>
                <p className="text-xs text-muted-foreground mb-2">
                  Gunakan URL ini di dashboard provider WhatsApp Anda (Kirimi.id, Wablas, Fonnte, WAHA) untuk menerima pesan masuk.
                </p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 font-mono text-xs bg-muted text-foreground px-2 py-1.5 rounded break-all">
                    {typeof window !== 'undefined' ? `${window.location.origin}/api/whatsapp/webhook` : '/api/whatsapp/webhook'}
                  </code>
                  <button
                    onClick={copyWebhookUrl}
                    className="flex-shrink-0 h-7 px-2.5 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded flex items-center gap-1 transition-colors"
                  >
                    {copiedWebhook ? (
                      <><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg> Copied!</>
                    ) : (
                      <><svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg> Copy</>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Provider Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {providers.map((provider) => (
              <div
                key={provider.id}
                className={`bg-card rounded-lg border border-border p-3 space-y-2.5 ${!provider.isActive ? 'opacity-60' : ''}`}
              >
                {/* Header */}
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">{provider.name}</h3>
                    <div className="flex gap-1.5 items-center mt-1 flex-wrap">
                      <span className={`inline-flex px-1.5 py-0.5 rounded text-xs font-medium ${getTypeColor(provider.type)}`}>
                        {provider.type.toUpperCase()}
                      </span>
                      {providerStatuses[provider.id] && (
                        <span className={`inline-flex px-1.5 py-0.5 rounded text-xs font-medium ${providerStatuses[provider.id].connected
                            ? 'bg-success/20 text-success dark:bg-green-900/30 dark:text-success'
                            : 'bg-destructive/20 text-destructive dark:bg-red-900/30 dark:text-destructive'
                          }`}>
                          {providerStatuses[provider.id].connected ? `● ${t('whatsapp.connected')}` : `○ ${t('whatsapp.disconnected')}`}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => toggleActive(provider.id, provider.isActive)}
                    className="p-1 hover:bg-accent rounded transition-colors"
                    title={provider.isActive ? t('whatsapp.deactivate') : t('whatsapp.activate')}
                  >
                    {provider.isActive ? (
                      <svg className="w-4 h-4 text-success" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                      </svg>
                    )}
                  </button>
                </div>

                {/* Info */}
                <div className="space-y-1.5 text-xs">
                  <div>
                    <span className="text-muted-foreground dark:text-muted-foreground">{t('whatsapp.baseUrl')}:</span>
                    <p className="font-mono text-xs text-foreground break-all">{provider.apiUrl}</p>
                  </div>
                  {provider.senderNumber && (
                    <div>
                      <span className="text-muted-foreground dark:text-muted-foreground">{t('whatsapp.senderNumber')}:</span>
                      <span className="font-mono text-xs text-foreground ml-1">{provider.senderNumber}</span>
                    </div>
                  )}
                  {providerStatuses[provider.id]?.connected && providerStatuses[provider.id]?.phone && (
                    <div>
                      <span className="text-muted-foreground dark:text-muted-foreground">{t('whatsapp.connected')}:</span>
                      <span className="font-mono text-xs text-success dark:text-success ml-1">{providerStatuses[provider.id].phone}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-muted-foreground dark:text-muted-foreground">{t('whatsapp.priority')}:</span>
                    <span className="font-semibold text-foreground ml-1">{provider.priority}</span>
                  </div>
                  {provider.description && (
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground">{provider.description}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col gap-1.5 pt-1">
                  <div className="flex gap-1.5">
                    {(provider.type === 'waha' || provider.type === 'mpwa' || provider.type === 'gowa' || provider.type === 'baileys') && (
                      <button
                        onClick={() => showQrCode(provider)}
                        className="flex-1 h-7 bg-primary hover:bg-primary/90 text-primary-foreground text-white text-xs font-medium rounded flex items-center justify-center gap-1 transition-colors"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
                        </svg>
                        {t('whatsapp.qrCode')}
                      </button>
                    )}
                    <button
                      onClick={() => editProvider(provider)}
                      className="flex-1 h-7 bg-muted hover:bg-muted/80 text-foreground dark:text-gray-200 text-xs font-medium rounded flex items-center justify-center gap-1 transition-colors"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      {t('common.edit')}
                    </button>
                    <button
                      onClick={() => deleteProvider(provider.id)}
                      className="h-7 px-2 bg-destructive hover:bg-destructive/90 text-destructive-foreground text-white text-xs font-medium rounded transition-colors"
                      title="Hapus"
                    >
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                  {(provider.type === 'waha' || provider.type === 'gowa' || provider.type === 'baileys') && (
                    <button
                      onClick={() => restartSession(provider)}
                      disabled={restartingProvider === provider.id}
                      className="w-full h-7 bg-warning/100 hover:bg-warning text-white text-xs font-medium rounded flex items-center justify-center gap-1 transition-colors disabled:opacity-50"
                    >
                      {restartingProvider === provider.id ? (
                        <>
                          <svg className="w-3 h-3 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          {t('whatsapp.restarting')}
                        </>
                      ) : (
                        <>
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                          </svg>
                          {t('whatsapp.restartSession')}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Empty State */}
          {providers.length === 0 && !showForm && (
            <div className="bg-card rounded-lg border border-border p-4 sm:p-8 text-center">
              <svg className="w-12 h-12 mx-auto text-gray-300 dark:text-muted-foreground mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <p className="text-xs text-muted-foreground dark:text-muted-foreground mb-3">{t('whatsapp.noProviders')}</p>
              <button
                onClick={openNewProvider}
                className="h-7 px-3 ao-gradient-primary hover:brightness-110 text-white text-xs font-medium rounded-xl transition-colors inline-flex items-center gap-1.5"
              >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                {t('whatsapp.addFirstProvider')}
              </button>
            </div>
          )}
        </div>

        {/* Form Modal */}
        <SimpleModal isOpen={showForm} onClose={resetForm} size="lg">
          <ModalHeader>
            <ModalTitle>{editingProvider ? t('whatsapp.editProvider') : t('whatsapp.addProvider')}</ModalTitle>
          </ModalHeader>
          <form onSubmit={handleSubmit}>
            <ModalBody className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <ModalLabel required>{t('whatsapp.providerName')}</ModalLabel>
                  <ModalInput type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="MPWA Device 1" required />
                </div>
                <div>
                  <ModalLabel>{t('whatsapp.providerType')}</ModalLabel>
                  <ModalSelect value={formData.type} onChange={(e) => handleTypeChange(e.target.value)}>
                    <option value="mpwa" className="dark:bg-card">MPWA</option>
                    <option value="baileys" className="dark:bg-card">Baileys (Native)</option>
                    <option value="waha" className="dark:bg-card">WAHA</option>
                    <option value="gowa" className="dark:bg-card">GOWA</option>
                    <option value="fonnte" className="dark:bg-card">Fonnte</option>
                    <option value="wablas" className="dark:bg-card">Wablas</option>
                    <option value="kirimi" className="dark:bg-card">Kirimi.id</option>
                    <option value="gokachat" className="dark:bg-card">GoKaChat (WhatsApp Unofficial)</option>
                    <option value="meta" className="dark:bg-card">WhatsApp Cloud API (Meta resmi)</option>
                    <option value="360dialog" className="dark:bg-card">360dialog (BSP resmi)</option>
                    <option value="twilio" className="dark:bg-card">Twilio WhatsApp (BSP resmi)</option>
                    <option value="qiscus" className="dark:bg-card">Qiscus (BSP resmi)</option>
                    <option value="qontak" className="dark:bg-card">Mekari Qontak (BSP resmi)</option>
                  </ModalSelect>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <ModalLabel required>{t('whatsapp.baseUrl')}</ModalLabel>
                    {DEFAULT_URLS[formData.type] && (
                      <button
                        type="button"
                        onClick={() => setFormData({ ...formData, apiUrl: DEFAULT_URLS[formData.type] })}
                        className="text-xs px-1.5 py-0.5 rounded bg-primary/10 text-primary hover:bg-primary/20 border border-primary/30"
                      >
                        ↺ reset default
                      </button>
                    )}
                  </div>
                  <ModalInput
                    type="text"
                    value={formData.type === 'baileys' ? 'internal' : formData.apiUrl}
                    onChange={(e) => setFormData({ ...formData, apiUrl: e.target.value })}
                    placeholder={DEFAULT_URLS[formData.type] || 'http://10.100.0.245:2451'}
                    required={formData.type !== 'baileys'}
                    disabled={formData.type === 'baileys'}
                  />
                  {formData.type === 'wablas' && (
                    <div className="mt-1">
                      <p className="text-xs text-muted-foreground mb-1">Pilih server Wablas Anda:</p>
                      <div className="flex flex-wrap gap-1">
                        {WABLAS_SERVERS.map(srv => {
                          const url = `https://${srv}.wablas.com`;
                          const active = formData.apiUrl === url;
                          return (
                            <button
                              key={srv}
                              type="button"
                              onClick={() => setFormData({ ...formData, apiUrl: url })}
                              className={`text-xs px-1.5 py-0.5 rounded border transition-colors ${
                                active
                                  ? 'bg-primary text-background border-primary'
                                  : 'bg-primary/10 text-primary border-primary/30 hover:bg-primary/20'
                              }`}
                            >
                              {srv}
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs text-muted-foreground/60 mt-0.5">Server sesuai akun Wablas Anda - lihat di dashboard Wablas</p>
                    </div>
                  )}
                  {formData.type !== 'wablas' && DEFAULT_URLS[formData.type] && formData.apiUrl === DEFAULT_URLS[formData.type] && (
                    <p className="text-xs text-primary/70 mt-0.5">✓ URL default {formData.type} - bisa diubah manual</p>
                  )}
                  {formData.type !== 'wablas' && DEFAULT_URLS[formData.type] && formData.apiUrl !== DEFAULT_URLS[formData.type] && formData.apiUrl && (
                    <p className="text-xs text-amber-500 mt-0.5">⚠ URL custom - berbeda dari default</p>
                  )}
                  {!DEFAULT_URLS[formData.type] && (
                    <p className="text-xs text-muted-foreground mt-0.5">Self-hosted - isi URL server {formData.type.toUpperCase()} Anda</p>
                  )}
                </div>
                <div>
                  <ModalLabel required={(formData.type === 'mpwa' || formData.type === 'gowa' || formData.type === 'kirimi' || formData.type === 'gokachat' || formData.type === 'meta' || formData.type === '360dialog' || formData.type === 'twilio' || formData.type === 'qiscus' || formData.type === 'qontak')}>{formData.type === 'meta' ? 'Access Token' : t('whatsapp.apiKey')}</ModalLabel>
                  <ModalInput type="text" value={formData.type === 'baileys' ? 'internal' : formData.apiKey} onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })} placeholder={formData.type === 'gowa' ? 'username:password' : formData.type === 'kirimi' ? 'user_code:secret' : formData.type === 'gokachat' ? 'gkc_...' : 'API Key or Token'} required={(formData.type === 'mpwa' || formData.type === 'gowa' || formData.type === 'kirimi' || formData.type === 'meta' || formData.type === '360dialog' || formData.type === 'twilio' || formData.type === 'qiscus' || formData.type === 'qontak')} disabled={formData.type === 'baileys'} />
                  {formData.type === 'qiscus' && <p className="text-xs text-muted-foreground mt-0.5">Format: AppID:SecretKey (dari dashboard Qiscus Omnichannel)</p>}
                  {formData.type === 'qontak' && <p className="text-xs text-muted-foreground mt-0.5">Access token API Qontak (Bearer)</p>}
                  {formData.type === '360dialog' && <p className="text-xs text-muted-foreground mt-0.5">D360-API-KEY dari 360dialog Hub (nomor sudah terhubung ke WhatsApp)</p>}
                  {formData.type === 'twilio' && <p className="text-xs text-muted-foreground mt-0.5">Format: AccountSid:AuthToken (dari Twilio Console)</p>}
                  {formData.type === 'meta' && <p className="text-xs text-muted-foreground mt-0.5">Token permanen dari System User di Meta Business (izin whatsapp_business_messaging)</p>}
                  {formData.type === 'gowa' && <p className="text-xs text-muted-foreground mt-0.5">Format: username:password</p>}
                  {formData.type === 'kirimi' && <p className="text-xs text-muted-foreground mt-0.5">Format: user_code:secret (dari dashboard kirimi.id)</p>}
                  {formData.type === 'gokachat' && <p className="text-xs text-muted-foreground mt-0.5">API token (diawali gkc_) dari dashboard GoKaChat. Nomor harus sudah ditautkan lewat scan QR di WhatsApp Unofficial.</p>}
                  {formData.type === 'wablas' && <p className="text-xs text-muted-foreground mt-0.5">Format: <b>token.secret_key</b> (dari Device → Settings di dashboard Wablas)</p>}
                </div>
              </div>
              {formData.type === 'mpwa' && (
                <div>
                  <ModalLabel required>{t('whatsapp.senderNumber')}</ModalLabel>
                  <ModalInput type="text" value={formData.senderNumber} onChange={(e) => setFormData({ ...formData, senderNumber: e.target.value })} placeholder="0816104997" required />
                </div>
              )}
              {formData.type === 'twilio' && (
                <div>
                  <ModalLabel required>Nomor pengirim WhatsApp</ModalLabel>
                  <ModalInput type="text" value={formData.senderNumber} onChange={(e) => setFormData({ ...formData, senderNumber: e.target.value })} placeholder="+14155238886" required />
                </div>
              )}
              {(formData.type === 'qiscus' || formData.type === 'qontak') && (
                <div>
                  <ModalLabel required>{formData.type === 'qiscus' ? 'Channel ID' : 'Channel Integration ID'}</ModalLabel>
                  <ModalInput type="text" value={formData.senderNumber} onChange={(e) => setFormData({ ...formData, senderNumber: e.target.value })} placeholder={formData.type === 'qiscus' ? 'mis. 12345' : 'UUID channel WhatsApp'} required />
                </div>
              )}
              {(formData.type === '360dialog' || formData.type === 'twilio' || formData.type === 'qiscus' || formData.type === 'qontak') && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <ModalLabel required={formData.type === 'qontak'}>{formData.type === 'twilio' ? 'Content SID template (HX...)' : formData.type === 'qontak' ? 'Message Template ID' : formData.type === 'qiscus' ? 'Template (namespace/nama_template)' : 'Nama template (di luar jendela 24 jam)'}</ModalLabel>
                    <ModalInput type="text" value={formData.templateName} onChange={(e) => setFormData({ ...formData, templateName: e.target.value })} placeholder={formData.type === 'twilio' ? 'HXxxxxxxxx' : formData.type === 'qontak' ? 'UUID template yang disetujui' : formData.type === 'qiscus' ? 'namespace/salfanet_notifikasi' : 'mis. salfanet_notifikasi'} />
                  </div>
                  {formData.type !== 'twilio' && (
                    <div>
                      <ModalLabel>Bahasa</ModalLabel>
                      <ModalInput type="text" value={formData.templateLang} onChange={(e) => setFormData({ ...formData, templateLang: e.target.value })} placeholder="id" />
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground sm:col-span-3">Di luar 24 jam setelah pelanggan membalas, pesan dikirim lewat template yang sudah disetujui, dengan satu variabel {'{{1}}'} berisi isi pesan.</p>
                </div>
              )}
              {formData.type === 'meta' && (
                <>
                  <div>
                    <ModalLabel required>Phone Number ID</ModalLabel>
                    <ModalInput type="text" inputMode="numeric" value={formData.senderNumber} onChange={(e) => setFormData({ ...formData, senderNumber: e.target.value })} placeholder="mis. 109876543210987" required />
                    <p className="text-xs text-muted-foreground mt-0.5">Ada di Meta Business: WhatsApp Manager, Phone numbers. Bukan nomor telepon.</p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <ModalLabel>Nama template (di luar jendela 24 jam)</ModalLabel>
                      <ModalInput type="text" value={formData.templateName} onChange={(e) => setFormData({ ...formData, templateName: e.target.value })} placeholder="mis. salfanet_notifikasi" />
                    </div>
                    <div>
                      <ModalLabel>Bahasa</ModalLabel>
                      <ModalInput type="text" value={formData.templateLang} onChange={(e) => setFormData({ ...formData, templateLang: e.target.value })} placeholder="id" />
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground -mt-2">Meta hanya mengizinkan pesan bebas dalam 24 jam setelah pelanggan membalas. Di luar itu pesan dikirim lewat template yang sudah disetujui Meta, dengan satu variabel {'{{1}}'} berisi isi pesan. Tanpa template, pengingat tagihan dan OTP akan ditolak Meta.</p>
                </>
              )}
              {formData.type === 'gokachat' && (
                <div>
                  <ModalLabel>Device ID (opsional)</ModalLabel>
                  <ModalInput type="text" value={formData.senderNumber} onChange={(e) => setFormData({ ...formData, senderNumber: e.target.value })} placeholder="kosongkan untuk memakai device pertama" />
                  <p className="text-xs text-muted-foreground mt-0.5">Isi hanya bila akun punya beberapa device (lihat GET /account di dokumentasi GoKaChat).</p>
                </div>
              )}
              {formData.type === 'kirimi' && (
                <div>
                  <ModalLabel required>Device ID</ModalLabel>
                  <ModalInput type="text" value={formData.senderNumber} onChange={(e) => setFormData({ ...formData, senderNumber: e.target.value })} placeholder="device_id dari dashboard kirimi.id" required />
                </div>
              )}
              <div>
                <ModalLabel>{t('whatsapp.priority')} (0 = utama, 1 = cadangan)</ModalLabel>
                <ModalInput type="number" value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: parseInt(e.target.value) || 0 })} min={0} required />
              </div>
              <div>
                <ModalLabel>{t('whatsapp.description')}</ModalLabel>
                <ModalTextarea value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={2} placeholder={t('whatsapp.additionalNotes')} />
              </div>
            </ModalBody>
            <ModalFooter>
              <ModalButton type="button" variant="secondary" onClick={resetForm}>{t('common.cancel')}</ModalButton>
              <ModalButton type="submit" variant="primary">{editingProvider ? t('common.update') : t('common.save')}</ModalButton>
            </ModalFooter>
          </form>
        </SimpleModal>

        {/* QR Modal */}
        <SimpleModal isOpen={showQrModal} onClose={closeQrModal} size="sm">
          <ModalHeader>
            <ModalTitle>{t('whatsapp.qrCode')} - {qrProvider?.name}</ModalTitle>
          </ModalHeader>
          <ModalBody className="flex flex-col items-center justify-center space-y-4">
            {qrLoading ? (
              <div className="flex flex-col items-center space-y-2 py-8">
                <div className="w-10 h-10 border-4 border-brand-500 dark:border-brand-500 border-t-transparent rounded-full animate-spin dark:drop-" />
                <p className="text-xs text-muted-foreground">{t('common.loading')}</p>
                {qrWaitMessage && <p className="text-xs text-muted-foreground text-center max-w-xs">{qrWaitMessage}</p>}
              </div>
            ) : qrConnected ? (
              <div className="flex flex-col items-center space-y-3 py-6">
                <div className="w-16 h-16 rounded-full bg-green-500/20 flex items-center justify-center ">
                  <svg className="w-10 h-10 text-green-600 dark:text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="text-base font-semibold text-green-600 dark:text-green-400">WhatsApp Berhasil Terhubung!</p>
                <p className="text-xs text-muted-foreground text-center">Nomor sudah terdaftar dan siap mengirim pesan.</p>
              </div>
            ) : qrImage ? (
              <>
                <div className="p-3 bg-white rounded-lg ">
                  <img src={qrImage} alt="QR Code" width={192} height={192} className="w-48 h-48" />
                </div>
                <p className="text-xs text-muted-foreground text-center">{t('whatsapp.scanWhatsapp')}</p>
                <div className="flex items-center gap-2 text-xs text-amber-400">
                  <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  Menunggu scan...
                </div>
                <ModalButton variant="primary" onClick={() => showQrCode(qrProvider!)}>{t('whatsapp.refreshQr')}</ModalButton>
              </>
            ) : (
              <div className="py-4 space-y-1">
                <p className="text-xs text-cyber-pink">{qrTimedOut ? t('whatsapp.qrTimeoutHint') : t('whatsapp.failedLoadQr')}</p>
                {qrTimedOut && qrWaitMessage && <p className="text-xs text-muted-foreground">{qrWaitMessage}</p>}
              </div>
            )}
          </ModalBody>
          <ModalFooter className="justify-center">
            <ModalButton variant="secondary" onClick={closeQrModal}>{t('common.close')}</ModalButton>
          </ModalFooter>
        </SimpleModal>
      </div>
    </div>
  );
}
