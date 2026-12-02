"use client"

import { useState } from "react"
import { Plus, Loader2, Trash2, Edit, Ticket, RefreshCw, ChevronDown, ChevronRight, UploadCloud, Wifi } from "lucide-react"
import { useTranslation } from '@/hooks/useTranslation'
import { showSuccess, showError } from '@/lib/sweetalert'
import { apiAdmin } from '@/lib/api'
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks'
import {
  SimpleModal,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalBody,
  ModalFooter,
  ModalInput,
  ModalSelect,
  ModalLabel,
  ModalButton,
} from '@/components/cyberpunk'

interface HotspotProfile {
  id: string
  name: string
  costPrice: number
  resellerFee: number
  sellingPrice: number
  speed: string
  groupProfile: string | null
  sharedUsers: number
  validityValue: number
  validityUnit: string
  usageQuota: number | null
  usageDuration: number | null
  usageDurationUnit: string
  agentAccess: boolean
  eVoucherAccess: boolean
  isActive: boolean
}

export default function HotspotProfilePage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingProfile, setEditingProfile] = useState<HotspotProfile | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteProfileId, setDeleteProfileId] = useState<string | null>(null)
  const [showBurst, setShowBurst] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncingProfileId, setSyncingProfileId] = useState<string | null>(null)

  // ─── React Query: Profiles list ──────────────────────────────────────────────
  const { data: profilesData, isLoading: loading } = useApiQuery<{ profiles?: HotspotProfile[] }>('/api/hotspot/profiles', { staleTime: 30000 })
  const profiles = profilesData?.profiles || []

  const [formData, setFormData] = useState({
    name: "",
    costPrice: "",
    resellerFee: "0",
    speedDownload: "5",
    speedUpload: "5",
    speedUnit: "Mbps" as "Mbps" | "Kbps",
    burstDownload: "",
    burstUpload: "",
    burstThresholdDownload: "",
    burstThresholdUpload: "",
    burstTime: "8",
    priority: "8",
    limitAtDownload: "",
    limitAtUpload: "",
    groupProfile: "salfanetradius",
    sharedUsers: "1",
    validityValue: "",
    validityUnit: "HOURS",
    usageQuota: "",
    usageQuotaUnit: "MB",
    usageDuration: "",
    usageDurationUnit: "HOURS",
    agentAccess: true,
    eVoucherAccess: true,
  })

  const buildHotspotSpeed = () => {
    const dl = formData.speedDownload || '0';
    const ul = formData.speedUpload || '0';
    const unit = formData.speedUnit === 'Mbps' ? 'M' : 'k';
    if (showBurst && (formData.burstDownload || formData.burstUpload)) {
      const bDl = formData.burstDownload || dl;
      const bUl = formData.burstUpload || ul;
      const tDl = formData.burstThresholdDownload || dl;
      const tUl = formData.burstThresholdUpload || ul;
      const bt = formData.burstTime || '8';
      if (formData.limitAtDownload || formData.limitAtUpload) {
        const prio = formData.priority || '8';
        const laDl = formData.limitAtDownload || '0';
        const laUl = formData.limitAtUpload || '0';
        return `${dl}${unit}/${ul}${unit} ${bDl}${unit}/${bUl}${unit} ${tDl}${unit}/${tUl}${unit} ${bt} ${prio} ${laDl}${unit}/${laUl}${unit}`;
      }
      return `${dl}${unit}/${ul}${unit} ${bDl}${unit}/${bUl}${unit} ${tDl}${unit}/${tUl}${unit} ${bt}`;
    }
    return `${dl}${unit}/${ul}${unit}`;
  }

  const resetForm = () => {
    setFormData({
      name: "",
      costPrice: "",
      resellerFee: "0",
      speedDownload: "5",
      speedUpload: "5",
      speedUnit: "Mbps",
      burstDownload: "",
      burstUpload: "",
      burstThresholdDownload: "",
      burstThresholdUpload: "",
      burstTime: "8",
      priority: "8",
      limitAtDownload: "",
      limitAtUpload: "",
      groupProfile: "salfanetradius",
      sharedUsers: "1",
      validityValue: "",
      validityUnit: "HOURS",
      usageQuota: "",
      usageQuotaUnit: "MB",
      usageDuration: "",
      usageDurationUnit: "HOURS",
      agentAccess: true,
      eVoucherAccess: true,
    })
    setShowBurst(false)
    setEditingProfile(null)
  }

  const handleEdit = (profile: HotspotProfile) => {
    setEditingProfile(profile)

    // Convert bytes to appropriate unit for display
    let quotaValue = ""
    let quotaUnit = "MB"
    if (profile.usageQuota) {
      const quotaInMB = Number(profile.usageQuota) / (1024 * 1024)
      if (quotaInMB >= 1024) {
        quotaValue = (quotaInMB / 1024).toString()
        quotaUnit = "GB"
      } else {
        quotaValue = quotaInMB.toString()
        quotaUnit = "MB"
      }
    }

    // Parse speed string back into builder fields
    let speedDownload = '5', speedUpload = '5', speedUnit: 'Mbps' | 'Kbps' = 'Mbps';
    let burstDl = '', burstUl = '', thDl = '', thUl = '', burstT = '8', prio = '8', laDl = '', laUl = '';
    let hasBurst = false;
    if (profile.speed) {
      const parts = profile.speed.trim().split(/\s+/);
      const mainPart = parts[0]?.split('/') || [];
      const rawDl = mainPart[0] || '5M';
      const rawUl = mainPart[1] || rawDl;
      speedUnit = rawDl.toLowerCase().endsWith('k') ? 'Kbps' : 'Mbps';
      speedDownload = rawDl.replace(/[^0-9.]/g, '') || '5';
      speedUpload = rawUl.replace(/[^0-9.]/g, '') || '5';
      if (parts.length >= 3) {
        hasBurst = true;
        const bPart = parts[1]?.split('/') || [];
        const tPart = parts[2]?.split('/') || [];
        burstDl = bPart[0]?.replace(/[^0-9.]/g, '') || '';
        burstUl = bPart[1]?.replace(/[^0-9.]/g, '') || '';
        thDl = tPart[0]?.replace(/[^0-9.]/g, '') || '';
        thUl = tPart[1]?.replace(/[^0-9.]/g, '') || '';
        burstT = parts[3]?.replace(/[^0-9]/g, '') || '8';
        if (parts.length >= 5) prio = parts[4]?.replace(/[^0-9]/g, '') || '8';
        if (parts.length >= 6) {
          const laPart = parts[5]?.split('/') || [];
          laDl = laPart[0]?.replace(/[^0-9.]/g, '') || '';
          laUl = laPart[1]?.replace(/[^0-9.]/g, '') || '';
        }
      }
    }
    setShowBurst(hasBurst);

    setFormData({
      name: profile.name,
      costPrice: profile.costPrice.toString(),
      resellerFee: profile.resellerFee.toString(),
      speedDownload,
      speedUpload,
      speedUnit,
      burstDownload: burstDl,
      burstUpload: burstUl,
      burstThresholdDownload: thDl,
      burstThresholdUpload: thUl,
      burstTime: burstT,
      priority: prio,
      limitAtDownload: laDl,
      limitAtUpload: laUl,
      groupProfile: profile.groupProfile || "",
      sharedUsers: profile.sharedUsers.toString(),
      validityValue: profile.validityValue.toString(),
      validityUnit: profile.validityUnit,
      usageQuota: quotaValue,
      usageQuotaUnit: quotaUnit,
      usageDurationUnit: profile.usageDurationUnit || "HOURS",
      usageDuration: profile.usageDuration?.toString() || "",
      agentAccess: profile.agentAccess,
      eVoucherAccess: profile.eVoucherAccess,
    })
    setIsDialogOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      // Convert quota to bytes
      let usageQuotaBytes = null
      if (formData.usageQuota && parseFloat(formData.usageQuota) > 0) {
        const quotaValue = parseFloat(formData.usageQuota)
        if (formData.usageQuotaUnit === 'GB') {
          usageQuotaBytes = Math.floor(quotaValue * 1024 * 1024 * 1024)
        } else {
          usageQuotaBytes = Math.floor(quotaValue * 1024 * 1024)
        }
      }

      // Convert duration to number or null
      const usageDurationMinutes = formData.usageDuration && parseInt(formData.usageDuration) > 0
        ? parseInt(formData.usageDuration)
        : null

      const url = '/api/hotspot/profiles'
      const method = editingProfile ? 'PUT' : 'POST'
      const body = {
        ...(editingProfile ? { id: editingProfile.id } : {}),
        name: formData.name,
        costPrice: formData.costPrice,
        resellerFee: formData.resellerFee,
        speed: buildHotspotSpeed(),
        groupProfile: formData.groupProfile,
        sharedUsers: formData.sharedUsers,
        validityValue: formData.validityValue,
        validityUnit: formData.validityUnit,
        usageDurationUnit: formData.usageDurationUnit,
        agentAccess: formData.agentAccess,
        eVoucherAccess: formData.eVoucherAccess,
        usageQuota: usageQuotaBytes,
        usageDuration: usageDurationMinutes,
      }

      await apiAdmin(url, {
        method,
        body: JSON.stringify(body),
      })
      setIsDialogOpen(false)
      resetForm()
      queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/hotspot/profiles') })
      await showSuccess(t('hotspot.profileSavedSuccess'))
    } catch (error: unknown) {
      await showError(t('hotspot.failedPrefix', { error: error instanceof Error ? error.message : String(error) }))
    } finally {
      setSaving(false)
    }
  }

  const handleSyncProfile = async (profileId: string) => {
    setSyncingProfileId(profileId)
    try {
      const res = await apiAdmin<{ success: boolean; message: string; total?: number; successCount?: number; failedCount?: number }>('/api/hotspot/profiles/sync', {
        method: 'POST',
        body: JSON.stringify({ profileId }),
      })
      await showSuccess(res.message || 'Sync berhasil')
    } catch (error: unknown) {
      await showError(error instanceof Error ? error.message : String(error))
    } finally {
      setSyncingProfileId(null)
    }
  }

  const handleSyncAll = async () => {
    setSyncing(true)
    try {
      const res = await apiAdmin<{ success: boolean; message: string; totalProfiles?: number; totalRouters?: number }>('/api/hotspot/profiles/sync', {
        method: 'POST',
        body: JSON.stringify({}),
      })
      await showSuccess(res.message || 'Sync semua profil berhasil')
    } catch (error: unknown) {
      await showError(error instanceof Error ? error.message : String(error))
    } finally {
      setSyncing(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteProfileId) return
    try {
      await apiAdmin(`/api/hotspot/profiles?id=${deleteProfileId}`, { method: 'DELETE' })
      queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/hotspot/profiles') })
      await showSuccess(t('hotspot.profileDeletedSuccess'))
    } catch (error: unknown) {
      await showError(t('hotspot.failedPrefix', { error: error instanceof Error ? error.message : String(error) }))
    } finally {
      setDeleteProfileId(null)
    }
  }

  const formatValidity = (value: number, unit: string) => {
    const unitMap: Record<string, string> = {
      MINUTES: t('hotspot.minutes'),
      HOURS: t('hotspot.hours'),
      DAYS: t('hotspot.days'),
      MONTHS: t('hotspot.months'),
    }
    return `${value} ${unitMap[unit] || unit}`
  }

  const formatQuota = (bytes: number | null) => {
    if (!bytes) return '∞';
    const gb = bytes / (1024 * 1024 * 1024);
    if (gb >= 1) return `${gb.toFixed(2)} GB`;
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(2)} MB`;
  };

  const formatDuration = (value: number | null, unit?: string) => {
    if (!value) return '∞';

    const unitMap: Record<string, string> = {
      MINUTES: 'menit',
      HOURS: 'jam',
      DAYS: 'hari',
      MONTHS: 'bulan',
    }

    return `${value} ${unitMap[unit || 'HOURS'] || 'jam'}`;
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount)

  const sellingPrice = parseFloat(formData.costPrice || '0') + parseFloat(formData.resellerFee || '0')

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-primary/10 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute bottom-1/4 right-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-brand-500/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
        </div>
        <Loader2 className="w-12 h-12 animate-spin text-brand-500 dark:text-brand-500 dark:drop- relative z-10" />
      </div>
    )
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
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground dark:text-transparent dark:bg-clip-text dark:bg-gradient-to-r dark:from-brand-500 dark:via-white dark:to-pink-500 dark:drop- flex items-center gap-2">
              <Ticket className="w-5 h-5 text-brand-500" />
              {t('hotspot.profiles')}
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-1">{t('hotspot.profilesSubtitle')}</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/hotspot/profiles') })}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-card border border-border rounded-md hover:bg-muted"
              title="Perbarui Data"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handleSyncAll}
              disabled={syncing || profiles.length === 0}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-card border border-border rounded-md hover:bg-muted disabled:opacity-50"
              title="Sync semua profil ke router local-only"
            >
              {syncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
              Sync Router
            </button>
            <button
              onClick={() => { resetForm(); setIsDialogOpen(true) }}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-primary text-white rounded-md hover:bg-primary/90"
            >
              <Plus className="w-3.5 h-3.5" />
              {t('hotspot.addProfile')}
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <div className="bg-card p-2.5 rounded-lg border border-border">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground uppercase">{t('common.total')}</div>
                <div className="text-lg font-bold text-foreground">{profiles.length}</div>
              </div>
              <Ticket className="w-4 h-4 text-info" />
            </div>
          </div>
          <div className="bg-card p-2.5 rounded-lg border border-border">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground uppercase">{t('common.active')}</div>
                <div className="text-lg font-bold text-success">{profiles.filter(p => p.isActive).length}</div>
              </div>
              <Ticket className="w-4 h-4 text-success" />
            </div>
          </div>
          <div className="bg-card p-2.5 rounded-lg border border-border">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[11px] font-medium text-muted-foreground uppercase">{t('hotspot.avgPrice')}</div>
                <div className="text-sm font-bold text-primary">
                  {profiles.length > 0 ? formatCurrency(profiles.reduce((sum, p) => sum + p.sellingPrice, 0) / profiles.length) : 'Rp 0'}
                </div>
              </div>
              <Ticket className="w-4 h-4 text-primary" />
            </div>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="block md:hidden space-y-3">
          {profiles.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground"><Wifi className="w-8 h-8 mx-auto mb-2 opacity-40" /><p className="text-xs">{t('hotspot.noProfiles')}</p></div>
          ) : (
            profiles.map((profile) => (
              <div key={profile.id} className="bg-card rounded-xl border border-border p-3">
                <div className="flex items-start justify-between mb-2 min-w-0">
                  <div>
                    <div className="font-medium text-sm text-foreground">{profile.name}</div>
                    {profile.groupProfile && (
                      <div className="text-[11px] text-muted-foreground">({profile.groupProfile})</div>
                    )}
                  </div>
                  <span className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${profile.isActive ? 'bg-success/10 text-success' : 'bg-muted text-muted-foreground'}`}>
                    {profile.isActive ? t('common.active') : t('common.inactive')}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mb-3">
                  <div>
                    <div className="text-[11px] text-muted-foreground">{t('hotspot.speed')}</div>
                    <div className="font-mono text-xs">{profile.speed}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">{t('hotspot.validity')}</div>
                    <div>{formatValidity(profile.validityValue, profile.validityUnit)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Kuota</div>
                    <div>{formatQuota(profile.usageQuota)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">Durasi</div>
                    <div>{formatDuration(profile.usageDuration, profile.usageDurationUnit)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">{t('hotspot.costPrice')}</div>
                    <div>{formatCurrency(profile.costPrice)}</div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted-foreground">{t('hotspot.sellingPrice')}</div>
                    <div className="font-medium text-success">{formatCurrency(profile.sellingPrice)}</div>
                  </div>
                </div>
                <div className="flex justify-end gap-1 border-t border-border pt-2">
                  <button onClick={() => handleSyncProfile(profile.id)} disabled={syncingProfileId === profile.id} className="p-2 text-info hover:bg-info/10 rounded disabled:opacity-50" title="Sync ke Router Local">
                    {syncingProfileId === profile.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <UploadCloud className="w-4 h-4" />}
                  </button>
                  <button onClick={() => handleEdit(profile)} className="p-2 text-muted-foreground hover:bg-muted rounded" title="Edit Paket">
                    <Edit className="w-4 h-4" />
                  </button>
                  <button onClick={() => setDeleteProfileId(profile.id)} className="p-2 text-destructive hover:bg-destructive/10 rounded" title="Hapus Paket">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Table - Desktop */}
        <div className="hidden md:block bg-card rounded-lg border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted border-b border-border">
                <tr>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">{t('hotspot.profile')}</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">{t('hotspot.speed')}</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">{t('hotspot.validity')}</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase hidden md:table-cell">Kuota</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase hidden md:table-cell">Durasi</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase hidden sm:table-cell">{t('hotspot.costPrice')}</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">{t('hotspot.sellingPrice')}</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">{t('common.status')}</th>
                  <th className="px-3 py-2 text-right text-[11px] font-medium text-muted-foreground uppercase">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {profiles.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-3 py-8 text-center text-muted-foreground text-xs">
                      {t('hotspot.noProfiles')}
                    </td>
                  </tr>
                ) : (
                  profiles.map((profile) => (
                    <tr key={profile.id} className="hover:bg-muted">
                      <td className="px-3 py-2">
                        <span className="font-medium text-xs text-foreground">{profile.name}</span>
                        {profile.groupProfile && (
                          <span className="ml-1 text-[11px] text-muted-foreground">({profile.groupProfile})</span>
                        )}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-muted-foreground">{profile.speed}</td>
                      <td className="px-3 py-2 text-[11px] text-muted-foreground">{formatValidity(profile.validityValue, profile.validityUnit)}</td>
                      <td className="px-3 py-2 text-[11px] text-muted-foreground hidden md:table-cell">{formatQuota(profile.usageQuota)}</td>
                      <td className="px-3 py-2 text-[11px] text-muted-foreground hidden md:table-cell">{formatDuration(profile.usageDuration, profile.usageDurationUnit)}</td>
                      <td className="px-3 py-2 text-[11px] text-muted-foreground hidden sm:table-cell">{formatCurrency(profile.costPrice)}</td>
                      <td className="px-3 py-2 text-xs font-medium text-success">{formatCurrency(profile.sellingPrice)}</td>
                      <td className="px-3 py-2">
                        <span className={`px-1.5 py-0.5 rounded text-[11px] font-medium ${profile.isActive
                            ? 'bg-success/10 text-success'
                            : 'bg-muted text-muted-foreground'
                          }`}>
                          {profile.isActive ? t('common.active') : t('common.inactive')}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => handleSyncProfile(profile.id)}
                            disabled={syncingProfileId === profile.id}
                            className="p-1 text-info hover:bg-info/10 rounded disabled:opacity-50"
                            title="Sync ke Router Local"
                          >
                            {syncingProfileId === profile.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={() => handleEdit(profile)}
                            className="p-1 text-muted-foreground hover:bg-muted rounded"
                            title="Edit Paket"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setDeleteProfileId(profile.id)}
                            className="p-1 text-destructive hover:bg-destructive/10 rounded"
                            title="Hapus Paket"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add/Edit Dialog */}
        <SimpleModal isOpen={isDialogOpen} onClose={() => { setIsDialogOpen(false); resetForm(); }} size="xl">
          <ModalHeader>
            <ModalTitle>{editingProfile ? t('hotspot.editProfile') : t('hotspot.addProfile')}</ModalTitle>
            <ModalDescription>{editingProfile ? t('common.update') : t('common.create')}</ModalDescription>
          </ModalHeader>
          <form onSubmit={handleSubmit}>
            <ModalBody>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Kolom Kiri */}
                <div className="space-y-3">
                  <div>
                    <ModalLabel required>{t('common.name')}</ModalLabel>
                    <ModalInput value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="e.g., 3Jam-5M" required />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <ModalLabel required>{t('hotspot.costPrice')}</ModalLabel>
                      <ModalInput type="number" min={0} value={formData.costPrice} onChange={(e) => setFormData({ ...formData, costPrice: e.target.value })} placeholder="0" required />
                    </div>
                    <div>
                      <ModalLabel>{t('hotspot.resellerFee')}</ModalLabel>
                      <ModalInput type="number" min={0} value={formData.resellerFee} onChange={(e) => setFormData({ ...formData, resellerFee: e.target.value })} placeholder="0" />
                    </div>
                  </div>
                  <div className="bg-green-500/10 p-2 rounded-lg border border-green-500/30">
                    <div className="text-[11px] text-muted-foreground">{t('hotspot.sellingPrice')}</div>
                    <div className="text-base font-bold text-green-500 drop-">{formatCurrency(sellingPrice)}</div>
                  </div>
                  <div>
                    <ModalLabel>{t('hotspot.groupProfile')}</ModalLabel>
                    <ModalInput value={formData.groupProfile} onChange={(e) => setFormData({ ...formData, groupProfile: e.target.value })} placeholder={t('common.optional')} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="col-span-1">
                      <ModalLabel required>{t('hotspot.sharedUsers')}</ModalLabel>
                      <ModalInput type="number" min={1} value={formData.sharedUsers} onChange={(e) => setFormData({ ...formData, sharedUsers: e.target.value })} required />
                    </div>
                    <div>
                      <ModalLabel required>{t('hotspot.activePeriod')}</ModalLabel>
                      <ModalInput type="number" min={1} value={formData.validityValue} onChange={(e) => setFormData({ ...formData, validityValue: e.target.value })} required />
                    </div>
                    <div>
                      <ModalLabel>{t('common.type')}</ModalLabel>
                      <ModalSelect value={formData.validityUnit} onChange={(e) => setFormData({ ...formData, validityUnit: e.target.value })}>
                        <option value="MINUTES" className="dark:bg-card">{t('hotspot.minutes')}</option>
                        <option value="HOURS" className="dark:bg-card">{t('hotspot.hours')}</option>
                        <option value="DAYS" className="dark:bg-card">{t('hotspot.days')}</option>
                        <option value="MONTHS" className="dark:bg-card">{t('hotspot.months')}</option>
                      </ModalSelect>
                    </div>
                  </div>
                </div>
                {/* Kolom Kanan */}
                <div className="space-y-3">
                  {/* Kecepatan Builder */}
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-center justify-between mb-2 min-w-0">
                        <ModalLabel className="mb-0" required>Kecepatan</ModalLabel>
                        <div className="flex rounded overflow-hidden border border-border text-[11px]">
                          {(['Mbps', 'Kbps'] as const).map(u => (
                            <button key={u} type="button" onClick={() => setFormData({ ...formData, speedUnit: u })}
                              className={`px-3 py-1 transition-colors ${formData.speedUnit === u ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>
                              {u}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <ModalLabel required>Download ({formData.speedUnit})</ModalLabel>
                          <ModalInput type="number" min="1" value={formData.speedDownload} onChange={(e) => setFormData({ ...formData, speedDownload: e.target.value })} required />
                        </div>
                        <div>
                          <ModalLabel required>Upload ({formData.speedUnit})</ModalLabel>
                          <ModalInput type="number" min="1" value={formData.speedUpload} onChange={(e) => setFormData({ ...formData, speedUpload: e.target.value })} required />
                        </div>
                      </div>
                      <div className="mt-1.5 px-2 py-1.5 bg-muted/30 rounded text-[11px] font-mono text-brand-500">
                        Rate Limit: {buildHotspotSpeed()}
                      </div>
                    </div>
                    {/* Burst Section */}
                    <div className="border border-border rounded-lg overflow-hidden">
                      <button type="button" onClick={() => setShowBurst(!showBurst)}
                        className="w-full flex items-center gap-2 px-4 py-3 text-xs font-medium hover:bg-muted/50 transition-colors text-left">
                        {showBurst ? <ChevronDown className="h-3.5 w-3.5 text-brand-500" /> : <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />}
                        <span>Burst + Priority + Limit-at</span>
                        <span className="text-[11px] font-normal text-muted-foreground ml-1">opsional</span>
                      </button>
                      {showBurst && (
                        <div className="px-4 pb-4 space-y-3 border-t border-border bg-muted/20">
                          <p className="text-[11px] text-muted-foreground pt-3">
                            Burst memberi kecepatan lebih tinggi sementara. Aktif saat trafik rata-rata di bawah <strong>threshold</strong> selama <strong>burst time</strong> detik.
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <ModalLabel>Burst Download ({formData.speedUnit})</ModalLabel>
                              <ModalInput type="number" min="0" value={formData.burstDownload} onChange={(e) => setFormData({ ...formData, burstDownload: e.target.value })} placeholder={formData.speedDownload ? String(parseInt(formData.speedDownload) * 2) : '10'} />
                            </div>
                            <div>
                              <ModalLabel>Burst Upload ({formData.speedUnit})</ModalLabel>
                              <ModalInput type="number" min="0" value={formData.burstUpload} onChange={(e) => setFormData({ ...formData, burstUpload: e.target.value })} placeholder={formData.speedUpload ? String(parseInt(formData.speedUpload) * 2) : '10'} />
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <ModalLabel>Threshold Download ({formData.speedUnit})</ModalLabel>
                              <ModalInput type="number" min="0" value={formData.burstThresholdDownload} onChange={(e) => setFormData({ ...formData, burstThresholdDownload: e.target.value })} placeholder={formData.speedDownload ? String(Math.round(parseInt(formData.speedDownload) * 0.8)) : '4'} />
                              <p className="text-[11px] text-muted-foreground mt-0.5">Kosong = pakai kecepatan normal</p>
                            </div>
                            <div>
                              <ModalLabel>Threshold Upload ({formData.speedUnit})</ModalLabel>
                              <ModalInput type="number" min="0" value={formData.burstThresholdUpload} onChange={(e) => setFormData({ ...formData, burstThresholdUpload: e.target.value })} placeholder={formData.speedUpload ? String(Math.round(parseInt(formData.speedUpload) * 0.8)) : '4'} />
                              <p className="text-[11px] text-muted-foreground mt-0.5">Kosong = pakai kecepatan normal</p>
                            </div>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <ModalLabel>Burst Time (detik)</ModalLabel>
                              <ModalInput type="number" min="1" value={formData.burstTime} onChange={(e) => setFormData({ ...formData, burstTime: e.target.value })} />
                              <p className="text-[11px] text-muted-foreground mt-0.5">Durasi pengukuran rata-rata (umumnya 8s)</p>
                            </div>
                            <div>
                              <ModalLabel>Priority (1-8)</ModalLabel>
                              <ModalInput type="number" min="1" max="8" value={formData.priority} onChange={(e) => setFormData({ ...formData, priority: e.target.value })} />
                              <p className="text-[11px] text-muted-foreground mt-0.5">1=tertinggi, 8=terendah (default 8)</p>
                            </div>
                          </div>
                          <div>
                            <ModalLabel>Limit-at / Minimum Guarantee ({formData.speedUnit})</ModalLabel>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <ModalInput type="number" min="0" value={formData.limitAtDownload} onChange={(e) => setFormData({ ...formData, limitAtDownload: e.target.value })} placeholder="0" />
                                <p className="text-[11px] text-muted-foreground mt-0.5">↓ Download minimum</p>
                              </div>
                              <div>
                                <ModalInput type="number" min="0" value={formData.limitAtUpload} onChange={(e) => setFormData({ ...formData, limitAtUpload: e.target.value })} placeholder="0" />
                                <p className="text-[11px] text-muted-foreground mt-0.5">↑ Upload minimum</p>
                              </div>
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-1">Kecepatan minimum yang selalu dijamin meski jaringan penuh (kosong = tidak dijamin)</p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="border border-brand-500/30 rounded-lg p-3 bg-brand-500/5">
                    <div className="text-[11px] font-medium text-brand-500 mb-2">Pembatasan Penggunaan</div>
                    <p className="text-[11px] text-muted-foreground mb-3">Masa aktif adalah waktu voucher berlaku sejak pertama kali digunakan. Kuota & Durasi adalah batasan penggunaan selama masa aktif tersebut.</p>
                    <div className="space-y-3">
                      <div>
                        <ModalLabel>{t('hotspot.dataQuotaLabel')}</ModalLabel>
                        <div className="flex gap-2">
                          <ModalInput type="number" min={0} step={0.1} value={formData.usageQuota} onChange={(e) => setFormData({ ...formData, usageQuota: e.target.value })} placeholder="0 = Unlimited" className="flex-1" />
                          <ModalSelect value={formData.usageQuotaUnit} onChange={(e) => setFormData({ ...formData, usageQuotaUnit: e.target.value })} className="w-20">
                            <option value="MB" className="dark:bg-card">MB</option>
                            <option value="GB" className="dark:bg-card">GB</option>
                          </ModalSelect>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">Kosongkan untuk unlimited</p>
                      </div>
                      <div>
                        <ModalLabel>{t('hotspot.usageDurationLabel')}</ModalLabel>
                        <div className="flex gap-2">
                          <ModalInput type="number" min={0} value={formData.usageDuration} onChange={(e) => setFormData({ ...formData, usageDuration: e.target.value })} placeholder="0 = Unlimited" className="flex-1" />
                          <ModalSelect value={formData.usageDurationUnit} onChange={(e) => setFormData({ ...formData, usageDurationUnit: e.target.value })} className="w-20">
                            <option value="MINUTES" className="dark:bg-card">Menit</option>
                            <option value="HOURS" className="dark:bg-card">Jam</option>
                            <option value="DAYS" className="dark:bg-card">Hari</option>
                            <option value="MONTHS" className="dark:bg-card">Bulan</option>
                          </ModalSelect>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">Total waktu penggunaan (kosongkan = unlimited)</p>
                      </div>
                    </div>
                  </div>
                  <div className="border border-border rounded-lg p-3 space-y-2 bg-primary/10">
                    <div className="text-[11px] font-medium text-primary mb-2">🔐 Access Control</div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={formData.agentAccess} onChange={(e) => setFormData({ ...formData, agentAccess: e.target.checked })} className="rounded border-border bg-background dark:bg-card accent-brand-500 dark:accent-brand-500" />
                      <span className="text-xs text-foreground">{t('hotspot.agentAccess')}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={formData.eVoucherAccess} onChange={(e) => setFormData({ ...formData, eVoucherAccess: e.target.checked })} className="rounded border-border bg-background dark:bg-card accent-brand-500 dark:accent-brand-500" />
                      <span className="text-xs text-foreground">{t('hotspot.evoucherAccess')}</span>
                    </label>
                  </div>
                </div>
              </div>
            </ModalBody>
            <ModalFooter>
              <ModalButton type="button" variant="secondary" onClick={() => { setIsDialogOpen(false); resetForm(); }}>{t('common.cancel')}</ModalButton>
              <ModalButton type="submit" variant="primary" disabled={saving}>
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : editingProfile ? t('common.update') : t('common.create')}
              </ModalButton>
            </ModalFooter>
          </form>
        </SimpleModal>

        {/* Delete Confirmation */}
        <SimpleModal isOpen={!!deleteProfileId} onClose={() => setDeleteProfileId(null)} size="sm">
          <ModalBody className="text-center py-6">
            <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/50">
              <Trash2 className="w-7 h-7 text-cyber-pink" />
            </div>
            <h2 className="text-base font-bold text-foreground mb-2">{t('hotspot.deleteProfile')}</h2>
            <p className="text-xs text-muted-foreground">{t('hotspot.confirmDeleteProfile')}</p>
          </ModalBody>
          <ModalFooter className="justify-center">
            <ModalButton variant="secondary" onClick={() => setDeleteProfileId(null)}>{t('common.cancel')}</ModalButton>
            <ModalButton variant="danger" onClick={handleDelete}>{t('common.delete')}</ModalButton>
          </ModalFooter>
        </SimpleModal>
      </div>
    </div>
  )
}
