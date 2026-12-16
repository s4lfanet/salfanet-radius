"use client"
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { formatCurrency } from '@/lib/utils';
import { useEffect, useState, useCallback } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { format } from 'date-fns'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Pagination } from "@/components/Pagination"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Plus, Loader2, Trash2, Ticket, Printer, Check, Download, Upload, FileSpreadsheet, MessageCircle, Wifi, Pencil, Search, X, UserPlus } from "lucide-react"
import { renderVoucherTemplate, getPrintableHtml } from '@/lib/utils/templateRenderer'
import { Switch } from "@/components/ui/switch"
import { useTranslation } from '@/hooks/useTranslation'
import { useSSE } from '@/hooks/useSSE'
import { apiAdmin, buildUrl } from '@/lib/api'
import { useApiQuery, useQueryClient } from '@/lib/api/hooks'

interface Voucher {
  id: string; code: string; password: string | null; batchCode: string | null;
  status: 'WAITING' | 'ACTIVE' | 'EXPIRED'; voucherType: string; codeType: string;
  firstLoginAt: string | null; expiresAt: string | null; lastUsedBy: string | null; createdAt: string;
  profile: { name: string; sellingPrice: number; validityValue: number; validityUnit: string; usageQuota: number | null; usageDuration: number | null; usageDurationUnit?: string | null };
  router?: { id: string; name: string; shortname: string } | null;
  agent?: { id: string; name: string; phone: string } | null;
}
interface Profile { id: string; name: string; sellingPrice: number }
interface RouterItem { id: string; name: string; shortname: string; nasname: string }
interface Agent { id: string; name: string; phone: string }

// ─── API response types ──────────────────────────────────────────────────────
interface ProfilesResponse { profiles: Profile[] }
interface AgentsResponse { agents: Agent[] }
interface VoucherTemplate { id: string; isActive: boolean; isDefault: boolean; htmlTemplate: string }
interface VoucherListResponse {
  vouchers: Voucher[];
  batches: string[];
  /** Pilihan dropdown yang cocok dengan filter lain yang sedang aktif. */
  filterOptions?: { profileIds: string[]; routerIds: string[]; agentIds: string[] };
  totalPages: number;
  total: number;
  stats: { total: number; waiting: number; active: number; expired: number; totalValue: number };
}
interface VoucherGenerateResponse { count: number; batchCode: string }
interface VoucherDeleteResponse { count: number }
interface VoucherDeleteMultipleResponse { deleted: number }
interface VoucherWhatsAppResponse { success: boolean; error?: string }
interface PdfSummaryItem { label: string; value: string }
interface PdfExportResponse {
  pdfData: {
    title: string;
    generatedAt: string;
    headers: string[];
    rows: string[][];
    summary?: PdfSummaryItem[];
  };
}
interface VoucherImportResponse {
  results: { imported: number; failed: number; errors?: string[]; batchCode?: string; message?: string };
}
interface VoucherEditResponse { updated: number }

export default function HotspotVoucherPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [isGenerateDialogOpen, setIsGenerateDialogOpen] = useState(false)
  const [generating, setGenerating] = useState(false)
  const [genOverlay, setGenOverlay] = useState<{
    open: boolean; current: number; total: number;
    phase: '' | 'generating' | 'done' | 'error';
    batchCode: string; count: number; errorMsg: string;
  }>({ open: false, current: 0, total: 0, phase: '', batchCode: '', count: 0, errorMsg: '' })
  const [deleteBatchCode, setDeleteBatchCode] = useState<string | null>(null)
  const [selectedVouchers, setSelectedVouchers] = useState<string[]>([])
  const [isPrintDialogOpen, setIsPrintDialogOpen] = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState<string>('')
  const [deletingVouchers, setDeletingVouchers] = useState(false)
  const [isWhatsAppDialogOpen, setIsWhatsAppDialogOpen] = useState(false)
  const [whatsappPhone, setWhatsappPhone] = useState('')
  const [sendingWhatsApp, setSendingWhatsApp] = useState(false)
  const [filterProfile, setFilterProfile] = useState("")
  const [filterBatch, setFilterBatch] = useState("")
  const [filterStatus, setFilterStatus] = useState("")
  const [filterRouter, setFilterRouter] = useState("")
  const [filterAgent, setFilterAgent] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [debouncedSearch, setDebouncedSearch] = useState("")
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false)
  const [editTargetIds, setEditTargetIds] = useState<string[]>([])
  const [editMode, setEditMode] = useState<'single' | 'batch'>('single')
  const [editForm, setEditForm] = useState({ profileId: '', routerId: '', agentId: '', clearAgent: false, clearRouter: false })
  const [editSaving, setEditSaving] = useState(false)
  const [isManualDialogOpen, setIsManualDialogOpen] = useState(false)
  const [manualForm, setManualForm] = useState({ username: '', password: '', profileId: '', routerId: '' })
  const [manualSaving, setManualSaving] = useState(false)
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [importProfileId, setImportProfileId] = useState('')
  const [importBatchCode, setImportBatchCode] = useState('')
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ success?: boolean; imported?: number; failed?: number; errors?: string[]; batchCode?: string; message?: string } | null>(null)
  const [formData, setFormData] = useState({ quantity: "", profileId: "", routerId: "", agentId: "", codeLength: "6", prefix: "", voucherType: "same", codeType: "alpha-upper", lockMac: false })
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(100)
  const [stats, setStats] = useState({ total: 0, waiting: 0, active: 0, expired: 0, totalValue: 0 })
  const [isSSEConnected, setIsSSEConnected] = useState(false)
  const [deleteOverlay, setDeleteOverlay] = useState<{
    open: boolean; phase: '' | 'deleting' | 'done' | 'error';
    count: number; label: string; errorMsg: string;
  }>({ open: false, phase: '', count: 0, label: '', errorMsg: '' })

  // ─── React Query: Voucher list (filters + pagination + 30s polling) ──────────
  const voucherParams: Record<string, unknown> = {
    profileId: filterProfile && filterProfile !== 'all' ? filterProfile : undefined,
    batchCode: filterBatch && filterBatch !== 'all' ? filterBatch : undefined,
    status: filterStatus && filterStatus !== 'all' ? filterStatus : undefined,
    routerId: filterRouter && filterRouter !== 'all' ? filterRouter : undefined,
    agentId: filterAgent && filterAgent !== 'all' ? filterAgent : undefined,
    search: debouncedSearch.trim() || undefined,
    page: currentPage,
    limit: pageSize,
  }
  const { data: voucherData, isLoading: loading, error: voucherError } = useApiQuery<VoucherListResponse>(
    '/api/hotspot/voucher',
    { params: voucherParams, refetchInterval: 30000, placeholderData: 'keepPreviousData' }
  )
  const vouchers = voucherData?.vouchers || []
  const batches = voucherData?.batches || []
  const filterOptions = voucherData?.filterOptions
  const totalPages = voucherData?.totalPages || 1
  const totalVouchers = voucherData?.total || 0

  // ─── React Query: Profiles (rarely change - 5min stale) ──────────────────────
  const { data: profilesData } = useApiQuery<ProfilesResponse>('/api/hotspot/profiles', { staleTime: 5 * 60 * 1000 })
  const profiles = profilesData?.profiles || []

  // ─── React Query: Routers (rarely change - 5min stale) ───────────────────────
  const { data: routersData } = useApiQuery<{ routers: RouterItem[] }>('/api/network/routers', { staleTime: 5 * 60 * 1000 })
  const routers = routersData?.routers || []

  // ─── React Query: Agents (rarely change - 5min stale) ────────────────────────
  const { data: agentsData } = useApiQuery<AgentsResponse>('/api/hotspot/agents', { staleTime: 5 * 60 * 1000 })
  const agents = agentsData?.agents || []

  // Dropdown filter hanya menampilkan pilihan yang cocok dengan filter lain (mis. Agen A -> batch milik Agen A).
  const profileFilterOptions = filterOptions ? profiles.filter(p => filterOptions.profileIds.includes(p.id)) : profiles
  const routerFilterOptions = filterOptions ? routers.filter(r => filterOptions.routerIds.includes(r.id)) : routers
  const agentFilterOptions = filterOptions ? agents.filter(a => filterOptions.agentIds.includes(a.id)) : agents

  // ─── React Query: Voucher templates (rarely change - 5min stale) ─────────────
  const { data: templatesData } = useApiQuery<VoucherTemplate[]>('/api/voucher-templates', { staleTime: 5 * 60 * 1000 })
  const templates: any[] = (templatesData || []).filter((t: any) => t.isActive)

  // ─── React Query: Company info (rarely change - 30min stale) ─────────────────
  const { data: companyData } = useApiQuery<{ success: boolean; company?: { name: string } }>('/api/public/company', { staleTime: 30 * 60 * 1000 })
  const companyName = companyData?.company?.name || 'ISP'

  // Sync stats from voucher query data (also updated by SSE)
  useEffect(() => {
    if (voucherData?.stats) {
      setStats(voucherData.stats)
    }
  }, [voucherData])

  useEffect(() => {
    if (templatesData) {
      const def = templatesData.find((t: VoucherTemplate) => t.isDefault)
      if (def) setSelectedTemplate(def.id)
    }
  }, [templatesData])

  // Log query errors (preserving previous console.error behavior)
  useEffect(() => {
    if (voucherError) console.error(voucherError)
  }, [voucherError])
  
  // SSE Handler for real-time updates
  const handleSSEMessage = useCallback((event: string, data: {
    stats?: { total: number; waiting: number; active: number; expired: number; totalValue: number };
    changes?: { activated: number; expired: number };
  }) => {
    if (event === 'voucher-stats') {
      setStats(data.stats ?? { total: 0, waiting: 0, active: 0, expired: 0, totalValue: 0 })

      // Show notification for changes
      if ((data.changes?.activated ?? 0) > 0 || (data.changes?.expired ?? 0) > 0) {
        const message = []
        if ((data.changes?.activated ?? 0) > 0) message.push(`${data.changes?.activated} activated`)
        if ((data.changes?.expired ?? 0) > 0) message.push(`${data.changes?.expired} expired`)
      }
    } else if (event === 'voucher-changed') {
      queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] })
    }
  }, [queryClient])

  // Setup SSE connection
  useSSE('/api/sse/voucher-updates', handleSSEMessage, {
    onConnected: () => {
      setIsSSEConnected(true)
    },
    onError: () => {
      setIsSSEConnected(false)
    },
    onReconnecting: () => {
      setIsSSEConnected(false)
    },
  })

  // Format datetime as-is (already in server local time from API)
  // Backend stores in server timezone (Asia/Jakarta WIB)
  // Display without any timezone conversion
  const formatLocal = (date: Date | string | null, formatStr: string) => {
    if (!date) return '-'
    try {
      // Parse ISO string but format in local system time (which should match server)
      const d = typeof date === 'string' ? new Date(date) : date
      // Use UTC formatting to prevent browser timezone conversion
      // Since backend already sends in server timezone
      return format(d, formatStr)
    } catch {
      return '-'
    }
  }

  const timeLeft = (expiresAt: Date | string | null) => {
    if (!expiresAt) return '-'
    try {
      const d = typeof expiresAt === 'string' ? new Date(expiresAt) : expiresAt
      const now = new Date()
      const diff = Math.max(0, Math.floor((d.getTime() - now.getTime()) / 1000))
      if (diff === 0) return t('hotspot.expired')
      const days = Math.floor(diff / 86400)
      const h = Math.floor((diff % 86400) / 3600)
      const m = Math.floor((diff % 3600) / 60)
      const s = diff % 60
      if (days > 0) return `${days}d ${h}h left`
      if (h > 0) return `${h}h ${m}m left`
      if (m > 0) return `${m}m ${s}s left`
      return `${s}s left`
    } catch {
      return '-'
    }
  }

  // Debounce search input (300ms) - avoids refetch on every keystroke
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery)
      setCurrentPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [searchQuery])

  // Bila pilihan sebuah filter tidak lagi cocok dengan filter lain (data berubah), kembalikan ke "Semua".
  useEffect(() => {
    if (!filterOptions) return
    if (filterProfile && filterProfile !== 'all' && !filterOptions.profileIds.includes(filterProfile)) setFilterProfile('')
    if (filterRouter && filterRouter !== 'all' && !filterOptions.routerIds.includes(filterRouter)) setFilterRouter('')
    if (filterAgent && filterAgent !== 'all' && !filterOptions.agentIds.includes(filterAgent)) setFilterAgent('')
    if (filterBatch && filterBatch !== 'all' && !batches.includes(filterBatch)) setFilterBatch('')
  }, [filterOptions, batches, filterProfile, filterRouter, filterAgent, filterBatch])

  // Reset to page 1 when filters change (React Query auto-refetches on param change)
  useEffect(() => { setCurrentPage(1); }, [filterProfile, filterBatch, filterStatus, filterRouter, filterAgent])

  const CHUNK_SIZE = 2000;
  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    const totalQty = parseInt(formData.quantity);
    if (!totalQty || totalQty < 1) return;

    // Close form dialog, show progress overlay immediately
    setIsGenerateDialogOpen(false);
    setGenerating(true);
    setGenOverlay({ open: true, current: 0, total: totalQty, phase: 'generating', batchCode: '', count: 0, errorMsg: '' });

    // Generate a shared batchCode prefix for all chunks
    const sharedBatch = `BATCH-${Date.now()}`;
    let totalGenerated = 0;
    let lastBatchCode = '';
    let remaining = totalQty;

    try {
      while (remaining > 0) {
        const chunkQty = Math.min(CHUNK_SIZE, remaining);
        const data = await apiAdmin<VoucherGenerateResponse>('/api/hotspot/voucher', {
          method: 'POST',
          body: JSON.stringify({
            ...formData,
            quantity: chunkQty,
            codeLength: parseInt(formData.codeLength),
            batchCode: sharedBatch,
          }),
        });
        totalGenerated += Number(data.count) || 0;
        lastBatchCode = data.batchCode || lastBatchCode;
        remaining -= chunkQty;
        setGenOverlay(prev => ({ ...prev, current: totalGenerated, batchCode: lastBatchCode }));
      }

      setGenOverlay(prev => ({ ...prev, phase: 'done', count: totalGenerated, batchCode: lastBatchCode }));
      setFormData({ quantity: "", profileId: "", routerId: "", agentId: "", codeLength: "6", prefix: "", voucherType: "same", codeType: "alpha-upper", lockMac: false });
      queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] });
      setTimeout(() => setGenOverlay({ open: false, current: 0, total: 0, phase: '', batchCode: '', count: 0, errorMsg: '' }), 3500);
    } catch (err: unknown) {
      console.error(err);
      setGenOverlay(prev => ({ ...prev, phase: 'error', errorMsg: (err instanceof Error ? err.message : String(err)) || t('common.failed') }));
      if (totalGenerated > 0) queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] });
    } finally {
      setGenerating(false);
    }
  }

  const handleManualCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setManualSaving(true);
    try {
      const data = await apiAdmin<{ message: string; routerSynced: boolean | null; radiusSynced: boolean }>('/api/hotspot/voucher/manual', {
        method: 'POST',
        body: JSON.stringify({
          username: manualForm.username,
          password: manualForm.password,
          profileId: manualForm.profileId,
          routerId: manualForm.routerId && manualForm.routerId !== 'none' ? manualForm.routerId : undefined,
        }),
      });
      setIsManualDialogOpen(false);
      setManualForm({ username: '', password: '', profileId: '', routerId: '' });
      queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] });
      if (data.radiusSynced && data.routerSynced !== false) await showSuccess(data.message);
      else await showError(data.message);
    } catch (err: unknown) {
      await showError((err instanceof Error ? err.message : String(err)) || t('common.failed'));
    } finally {
      setManualSaving(false);
    }
  }

  const handleDeleteBatch = async () => {
    if (!deleteBatchCode) return;
    const label = `Batch: ${deleteBatchCode}`;
    setDeleteOverlay({ open: true, phase: 'deleting', count: 0, label, errorMsg: '' });
    try {
      const data = await apiAdmin<VoucherDeleteResponse>(`/api/hotspot/voucher?batchCode=${deleteBatchCode}`, { method: 'DELETE' });
      setDeleteOverlay({ open: true, phase: 'done', count: data.count, label, errorMsg: '' });
      queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] });
      setTimeout(() => setDeleteOverlay({ open: false, phase: '', count: 0, label: '', errorMsg: '' }), 2500);
    } catch (e: unknown) { console.error(e); setDeleteOverlay({ open: true, phase: 'error', count: 0, label, errorMsg: (e instanceof Error ? e.message : String(e)) || t('common.failed') }); } finally { setDeleteBatchCode(null); }
  }

  const handleDeleteVoucher = async (voucherId: string, code: string) => {
    const confirmed = await showConfirm(t('hotspot.deleteCode').replace('{code}', code));
    if (!confirmed) return;
    try {
      await apiAdmin(`/api/hotspot/voucher/${voucherId}`, { method: 'DELETE' });
      await showSuccess(t('common.deleted')); queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] });
    } catch (e: unknown) { console.error(e); await showError((e instanceof Error ? e.message : String(e)) || t('common.failed')); }
  }

  const handleDeleteSelected = async () => {
    if (selectedVouchers.length === 0) { await showError(t('hotspot.selectVouchersFirst')); return; }
    const confirmed = await showConfirm(t('hotspot.deleteVouchersConfirm').replace('{count}', String(selectedVouchers.length)));
    if (!confirmed) return;
    const label = `${selectedVouchers.length} voucher dipilih`;
    setDeleteOverlay({ open: true, phase: 'deleting', count: selectedVouchers.length, label, errorMsg: '' });
    setDeletingVouchers(true);
    try {
      const data = await apiAdmin<VoucherDeleteMultipleResponse>('/api/hotspot/voucher/delete-multiple', { method: 'POST', body: JSON.stringify({ voucherIds: selectedVouchers }) });
      setDeleteOverlay({ open: true, phase: 'done', count: data.deleted, label: '', errorMsg: '' });
      setSelectedVouchers([]);
      queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] });
      setTimeout(() => setDeleteOverlay({ open: false, phase: '', count: 0, label: '', errorMsg: '' }), 2500);
    } catch (e: unknown) {
      setDeleteOverlay({ open: true, phase: 'error', count: 0, label, errorMsg: (e instanceof Error ? e.message : String(e)) || t('common.failed') });
    } finally { setDeletingVouchers(false); }
  }

  const handleSelectVoucher = (id: string) => { setSelectedVouchers(prev => prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]); }
  const handleSelectAll = () => { const w = vouchers.filter(v => v.status === 'WAITING').map(v => v.id); setSelectedVouchers(w.length === selectedVouchers.length ? [] : w); }
  const handlePrintSelected = async () => { if (selectedVouchers.length === 0) { await showError(t('hotspot.selectVouchers')); return; } setIsPrintDialogOpen(true); }
  const handleSendWhatsApp = async () => { if (selectedVouchers.length === 0) { await showError(t('hotspot.selectVouchers')); return; } setIsWhatsAppDialogOpen(true); }
  
  const handleWhatsAppSubmit = async () => {
    if (!whatsappPhone) { await showError(t('hotspot.enterPhone')); return; }
    setSendingWhatsApp(true);
    try {
      const vouchersToSend = vouchers.filter(v => selectedVouchers.includes(v.id));
      const data = await apiAdmin<VoucherWhatsAppResponse>('/api/hotspot/voucher/send-whatsapp', { method: 'POST', body: JSON.stringify({ phone: whatsappPhone, vouchers: vouchersToSend.map(v => ({ code: v.code, profileName: v.profile.name, price: v.profile.sellingPrice, validity: `${v.profile.validityValue} ${v.profile.validityUnit.toLowerCase()}` })) }) });
      if (data.success) { await showSuccess(t('hotspot.sent')); setIsWhatsAppDialogOpen(false); setWhatsappPhone(''); setSelectedVouchers([]); }
      else { await showError(data.error || t('common.failed')); }
    } catch (e: unknown) { console.error(e); await showError((e instanceof Error ? e.message : String(e)) || t('common.failed')); } finally { setSendingWhatsApp(false); }
  }

  const handlePrintBatch = async () => { if (!filterBatch || filterBatch === 'all') { await showError(t('hotspot.filterByBatchFirst')); return; } const bv = vouchers.filter(v => v.batchCode === filterBatch && v.status === 'WAITING').map(v => v.id); setSelectedVouchers(bv); setIsPrintDialogOpen(true); }
  const handlePrint = async () => {
    if (!selectedTemplate) { await showError(t('hotspot.selectTemplate')); return; }
    const template = templates.find(t => t.id === selectedTemplate); if (!template) return;
    const vouchersToPrint = vouchers.filter(v => selectedVouchers.includes(v.id));
    const voucherData = vouchersToPrint.map(v => ({ 
      code: v.code, 
      secret: v.password || v.code, 
      total: v.profile.sellingPrice,
      profile: {
        name: v.profile.name,
        validityValue: v.profile.validityValue,
        validityUnit: v.profile.validityUnit,
        usageQuota: v.profile.usageQuota,
        usageDuration: v.profile.usageDuration,
        usageDurationUnit: v.profile.usageDurationUnit
      },
      router: v.router ? { name: v.router.name, shortname: v.router.shortname } : undefined
    }));
    const firstRouter = vouchersToPrint.find(v => v.router)?.router?.name || companyName;
    const rendered = renderVoucherTemplate(template.htmlTemplate, voucherData, { currencyCode: 'Rp', companyName: firstRouter });
    const printHtml = getPrintableHtml(rendered);
    const printWindow = window.open('', '_blank');
    if (printWindow) { printWindow.document.write(printHtml); printWindow.document.close(); printWindow.focus(); setTimeout(() => { printWindow.print(); }, 500); }
    setIsPrintDialogOpen(false); setSelectedVouchers([]);
  }

  const handleDownloadTemplate = async () => { try { const res = await fetch(buildUrl('/api/hotspot/voucher/bulk?type=template'), { credentials: 'include' }); const blob = await res.blob(); const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'voucher-template.csv'; document.body.appendChild(a); a.click(); document.body.removeChild(a); window.URL.revokeObjectURL(url); } catch (e) { console.error(e); await showError(t('common.failed')); } }
  const _handleExportData = async () => { try { const res = await fetch(buildUrl('/api/hotspot/voucher/bulk?type=export'), { credentials: 'include' }); const blob = await res.blob(); const url = window.URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `vouchers-${new Date().toISOString().split('T')[0]}.csv`; document.body.appendChild(a); a.click(); document.body.removeChild(a); window.URL.revokeObjectURL(url); } catch (e) { console.error(e); await showError(t('common.failed')); } }
  
  const handleExportExcel = async () => {
    try {
      const params = new URLSearchParams();
      params.set('format', 'excel');
      if (filterProfile && filterProfile !== 'all') params.set('profileId', filterProfile);
      if (filterBatch && filterBatch !== 'all') params.set('batchCode', filterBatch);
      if (filterStatus && filterStatus !== 'all') params.set('status', filterStatus);
      if (filterRouter && filterRouter !== 'all') params.set('routerId', filterRouter);
      if (filterAgent && filterAgent !== 'all') params.set('agentId', filterAgent);
      const res = await fetch(buildUrl(`/api/hotspot/voucher/export?${params}`), { credentials: 'include' });
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = `Vouchers-${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a); window.URL.revokeObjectURL(url);
    } catch (e) { console.error(e); await showError(t('hotspot.exportFailed')); }
  };

  const handleExportPDFList = async () => {
    try {
      const params = new URLSearchParams();
      params.set('format', 'pdf');
      if (filterProfile && filterProfile !== 'all') params.set('profileId', filterProfile);
      if (filterBatch && filterBatch !== 'all') params.set('batchCode', filterBatch);
      if (filterStatus && filterStatus !== 'all') params.set('status', filterStatus);
      const data = await apiAdmin<PdfExportResponse>(`/api/hotspot/voucher/export?${params}`);
      if (data.pdfData) {
        const jsPDF = (await import('jspdf')).default;
        const autoTable = (await import('jspdf-autotable')).default;
        const doc = new jsPDF({ orientation: 'landscape' });
        doc.setFontSize(14); doc.text(data.pdfData.title, 14, 15);
        doc.setFontSize(8); doc.text(`Generated: ${data.pdfData.generatedAt}`, 14, 21);
        autoTable(doc, { head: [data.pdfData.headers], body: data.pdfData.rows, startY: 26, styles: { fontSize: 7 }, headStyles: { fillColor: [13, 148, 136] } });
        if (data.pdfData.summary) {
          // jspdf-autotable adds lastAutoTable to the doc instance at runtime
          const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
          doc.setFontSize(9); doc.setFont('helvetica', 'bold');
          data.pdfData.summary.forEach((s: PdfSummaryItem, i: number) => { doc.text(`${s.label}: ${s.value}`, 14, finalY + (i * 5)); });
        }
        doc.save(`Vouchers-${new Date().toISOString().split('T')[0]}.pdf`);
      }
    } catch (e) { console.error(e); await showError(t('hotspot.pdfExportFailed')); }
  };

  const handleExportVoucherCards = async () => {
    const vouchersToExport = selectedVouchers.length > 0 
      ? vouchers.filter(v => selectedVouchers.includes(v.id))
      : vouchers.filter(v => v.status === 'WAITING');
    
    if (vouchersToExport.length === 0) { await showError(t('hotspot.noVouchersToExport')); return; }
    
    const jsPDF = (await import('jspdf')).default;
    const doc = new jsPDF();
    
    // 4 cards per page (2x2)
    const cardWidth = 85;
    const cardHeight = 55;
    const margin = 12;
    const cardsPerRow = 2;
    const cardsPerPage = 4;
    
    vouchersToExport.forEach((v, idx) => {
      if (idx > 0 && idx % cardsPerPage === 0) doc.addPage();
      
      const pageIdx = idx % cardsPerPage;
      const row = Math.floor(pageIdx / cardsPerRow);
      const col = pageIdx % cardsPerRow;
      const x = margin + col * (cardWidth + margin);
      const y = margin + row * (cardHeight + margin);
      
      // Card border
      doc.setDrawColor(200); doc.setLineWidth(0.5);
      doc.roundedRect(x, y, cardWidth, cardHeight, 3, 3, 'S');
      
      // Title
      doc.setFontSize(10); doc.setFont('helvetica', 'bold');
      doc.text('HOTSPOT VOUCHER', x + cardWidth/2, y + 8, { align: 'center' });
      
      // Code
      doc.setFontSize(16); doc.setFont('courier', 'bold');
      doc.text(v.code, x + cardWidth/2, y + 22, { align: 'center' });
      
      // Password if different
      if (v.password && v.voucherType === 'different') {
        doc.setFontSize(8); doc.setFont('helvetica', 'normal');
        doc.text(`Password: ${v.password}`, x + cardWidth/2, y + 28, { align: 'center' });
      }
      
      // Profile & price
      doc.setFontSize(9); doc.setFont('helvetica', 'normal');
      doc.text(v.profile.name, x + cardWidth/2, y + 36, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.text(formatCurrency(v.profile.sellingPrice), x + cardWidth/2, y + 43, { align: 'center' });
      
      // Validity
      doc.setFontSize(7); doc.setFont('helvetica', 'normal');
      doc.text(`Valid: ${v.profile.validityValue} ${v.profile.validityUnit.toLowerCase()}`, x + cardWidth/2, y + 50, { align: 'center' });
    });
    
    doc.save(`Voucher-Cards-${new Date().toISOString().split('T')[0]}.pdf`);
    setSelectedVouchers([]);
  };

  const handleImport = async () => {
    if (!importFile || !importProfileId) { await showError(t('pppoe.selectFileAndProfile')); return; }
    setImporting(true); setImportResult(null);
    try {
      const fd = new FormData(); fd.append('file', importFile); fd.append('profileId', importProfileId); if (importBatchCode) fd.append('batchCode', importBatchCode);
      const data = await apiAdmin<VoucherImportResponse>('/api/hotspot/voucher/bulk', { method: 'POST', body: fd });
      setImportResult(data.results); queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] }); if (data.results.failed === 0) setTimeout(() => { setIsImportDialogOpen(false); setImportFile(null); setImportProfileId(''); setImportBatchCode(''); setImportResult(null); }, 3000);
    } catch (e: unknown) { console.error(e); await showError((e instanceof Error ? e.message : String(e)) || t('common.failed')); } finally { setImporting(false); }
  }

  const openEditSingle = (v: Voucher) => {
    const matchedProfile = profiles.find(p => p.name === v.profile.name)
    setEditTargetIds([v.id])
    setEditMode('single')
    setEditForm({
      profileId: matchedProfile?.id || '',
      routerId: v.router?.id || '',
      agentId: v.agent?.id || '',
      clearAgent: false,
      clearRouter: false,
    })
    setIsEditDialogOpen(true)
  }

  const openEditBatch = () => {
    setEditTargetIds([...selectedVouchers])
    setEditMode('batch')
    setEditForm({ profileId: '', routerId: '', agentId: '', clearAgent: false, clearRouter: false })
    setIsEditDialogOpen(true)
  }

  const handleEditSave = async () => {
    if (editTargetIds.length === 0) return
    setEditSaving(true)
    try {
      const body: { ids: string[]; profileId?: string; routerId?: string; agentId?: string; clearRouter?: boolean; clearAgent?: boolean } = { ids: editTargetIds }
      if (editForm.profileId) body.profileId = editForm.profileId
      if (editForm.routerId) body.routerId = editForm.routerId
      else if (editForm.clearRouter) body.clearRouter = true
      if (editForm.agentId) body.agentId = editForm.agentId
      else if (editForm.clearAgent) body.clearAgent = true

      if (!body.profileId && !body.routerId && !body.agentId && !body.clearRouter && !body.clearAgent) {
        await showError('Pilih setidaknya satu field untuk diubah')
        setEditSaving(false)
        return
      }
      const data = await apiAdmin<VoucherEditResponse>('/api/hotspot/voucher', { method: 'PATCH', body: JSON.stringify(body) })
      await showSuccess(`${data.updated} voucher berhasil diperbarui`)
      setIsEditDialogOpen(false)
      setSelectedVouchers([])
      queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] })
    } catch (e: unknown) {
      console.error(e)
      await showError((e instanceof Error ? e.message : String(e)) || t('common.failed'))
      await showError('Terjadi kesalahan')
    } finally {
      setEditSaving(false)
    }
  }

  const selectedProfile = profiles.find(p => p.id === formData.profileId);
  if (loading) { return <div className="flex items-center justify-center min-h-[60vh]"><Loader2 className="w-12 h-12 animate-spin text-brand-500 dark:text-brand-500 dark:drop- relative z-10" /></div>; }
  // Stats are now loaded from API

  return (
    <div className="bg-background relative">
      {/* ─── Delete Progress Overlay ─── */}
      {deleteOverlay.open && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-red-500/60 rounded-2xl p-4 sm:p-8 max-w-sm w-full mx-4 shadow-md ">
            <div className="flex justify-center mb-5">
              {deleteOverlay.phase === 'done' ? (
                <div className="w-16 h-16 rounded-full bg-green-500/20 border border-green-400 flex items-center justify-center">
                  <Check className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
              ) : deleteOverlay.phase === 'error' ? (
                <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-400 flex items-center justify-center">
                  <Trash2 className="h-8 w-8 text-red-600 dark:text-red-400" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-500 flex items-center justify-center animate-pulse">
                  <Loader2 className="h-8 w-8 text-red-600 dark:text-red-400 animate-spin" />
                </div>
              )}
            </div>
            <h3 className="text-center text-base font-bold text-foreground mb-1">
              {deleteOverlay.phase === 'done'  ? 'Voucher Berhasil Dihapus!' :
               deleteOverlay.phase === 'error' ? 'Hapus Gagal' :
               'Sedang Menghapus Voucher...'}
            </h3>
            {deleteOverlay.phase === 'deleting' && (
              <>
                <p className="text-center text-xs text-muted-foreground mt-1">Mohon jangan tutup halaman ini</p>
                {deleteOverlay.label && <p className="text-center text-xs text-muted-foreground mt-2 font-medium">{deleteOverlay.label}</p>}
              </>
            )}
            {deleteOverlay.phase === 'done' && (
              <div className="mt-4 p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-center">
                <p className="text-sm font-semibold text-green-600 dark:text-green-400">{deleteOverlay.count.toLocaleString()} voucher berhasil dihapus</p>
                <p className="text-xs text-muted-foreground mt-0.5">Halaman akan diperbarui otomatis...</p>
              </div>
            )}
            {deleteOverlay.phase === 'error' && (
              <div className="mt-4 space-y-3">
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-center">
                  <p className="text-sm text-red-600 dark:text-red-400">{deleteOverlay.errorMsg}</p>
                </div>
                <Button variant="outline" size="sm" className="w-full" onClick={() => setDeleteOverlay({ open: false, phase: '', count: 0, label: '', errorMsg: '' })}>Tutup</Button>
              </div>
            )}
          </div>
        </div>
      )}
      {/* ─── Generate Progress Overlay ─── */}
      {genOverlay.open && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl p-4 sm:p-8 max-w-sm w-full mx-4 ">
            {/* Icon */}
            <div className="flex justify-center mb-5">
              {genOverlay.phase === 'done' ? (
                <div className="w-16 h-16 rounded-full bg-green-500/20 border border-green-400 flex items-center justify-center">
                  <Check className="h-8 w-8 text-green-600 dark:text-green-400" />
                </div>
              ) : genOverlay.phase === 'error' ? (
                <div className="w-16 h-16 rounded-full bg-red-500/20 border border-red-400 flex items-center justify-center">
                  <Ticket className="h-8 w-8 text-red-600 dark:text-red-400" />
                </div>
              ) : (
                <div className="w-16 h-16 rounded-full bg-primary/10 border border-primary flex items-center justify-center">
                  <Loader2 className="h-8 w-8 text-primary animate-spin" />
                </div>
              )}
            </div>
            {/* Title */}
            <h3 className="text-center text-base font-bold text-foreground mb-1">
              {genOverlay.phase === 'done'  ? 'Voucher Berhasil Dibuat!' :
               genOverlay.phase === 'error' ? 'Generate Gagal' :
               'Sedang Generate Voucher...'}
            </h3>
            {genOverlay.phase === 'generating' && (
              <p className="text-center text-xs text-muted-foreground mb-5">Mohon jangan tutup halaman ini</p>
            )}
            {/* Progress bar */}
            {genOverlay.phase !== 'error' && (
              <div className="mt-4">
                <div className="flex justify-between text-xs text-muted-foreground mb-1.5">
                  <span>Voucher dibuat</span>
                  <span className="font-medium text-foreground">{genOverlay.current.toLocaleString()} / {genOverlay.total.toLocaleString()}</span>
                </div>
                <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                  <div
                    className="h-3 rounded-full transition duration-500 bg-primary"
                    style={{ width: `${genOverlay.total > 0 ? Math.round((genOverlay.current / genOverlay.total) * 100) : 0}%` }}
                  />
                </div>
                <p className="text-center text-sm font-bold text-brand-500 mt-2">
                  {genOverlay.total > 0 ? Math.round((genOverlay.current / genOverlay.total) * 100) : 0}%
                </p>
              </div>
            )}
            {/* Success info */}
            {genOverlay.phase === 'done' && (
              <div className="mt-4 p-3 bg-green-500/10 border border-green-500/30 rounded-lg text-center">
                <p className="text-sm font-semibold text-green-600 dark:text-green-400">{genOverlay.count.toLocaleString()} voucher berhasil dibuat</p>
                {genOverlay.batchCode && <p className="text-xs text-muted-foreground mt-1">Batch: {genOverlay.batchCode}</p>}
                <p className="text-xs text-muted-foreground mt-0.5">Halaman akan diperbarui otomatis...</p>
              </div>
            )}
            {/* Error info */}
            {genOverlay.phase === 'error' && (
              <div className="mt-4 space-y-3">
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-center">
                  <p className="text-sm text-red-600 dark:text-red-400">{genOverlay.errorMsg}</p>
                  {genOverlay.current > 0 && (
                    <p className="text-xs text-muted-foreground mt-1">{genOverlay.current.toLocaleString()} voucher sudah berhasil sebelum error</p>
                  )}
                </div>
                <Button variant="outline" size="sm" className="w-full" onClick={() => setGenOverlay({ open: false, current: 0, total: 0, phase: '', batchCode: '', count: 0, errorMsg: '' })}>
                  Tutup
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
      <div className="relative z-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground tracking-tight">{t('hotspot.title')}</h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-1">{t('hotspot.generateVoucher')}</p>
        </div>
        <div className="flex gap-1.5 flex-wrap">
          <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="h-7 text-[11px] px-2"><Download className="h-3 w-3 mr-1" />{t('nav.template')}</Button>
          <Button variant="outline" size="sm" onClick={handleExportExcel} className="h-7 text-[11px] px-2 border-success text-success hover:bg-success/10"><Download className="h-3 w-3 mr-1" />Excel</Button>
          <Button variant="outline" size="sm" onClick={handleExportPDFList} className="h-7 text-[11px] px-2 border-destructive text-destructive hover:bg-destructive/10"><Download className="h-3 w-3 mr-1" />PDF</Button>
          <Button variant="outline" size="sm" onClick={handleExportVoucherCards} className="h-7 text-[11px] px-2 border-primary text-primary hover:bg-primary/10"><Printer className="h-3 w-3 mr-1" />Cards</Button>
          <Button variant="outline" size="sm" onClick={() => setIsImportDialogOpen(true)} className="h-7 text-[11px] px-2"><Upload className="h-3 w-3 mr-1" />{t('common.import')}</Button>
          <Button variant="outline" size="sm" onClick={() => setIsManualDialogOpen(true)} className="h-7 text-[11px] px-2"><UserPlus className="h-3 w-3 mr-1" />Tambah User</Button>
          <Dialog open={isGenerateDialogOpen} onOpenChange={setIsGenerateDialogOpen} modal={false}>
            <DialogTrigger asChild><Button size="sm" className="h-7 text-[11px] px-2"><Plus className="h-3 w-3 mr-1" />{t('hotspot.generateVoucher')}</Button></DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader className="border-b pb-3">
                <DialogTitle className="text-base font-semibold">{t('hotspot.generateVoucher')}</DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">{t('hotspot.bulkGenerate')}</DialogDescription>
              </DialogHeader>
              <form onSubmit={handleGenerate} className="space-y-4 pt-2">
                {/* Profile & Quantity - Most Important */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4 bg-primary/5 rounded-lg border border-primary/20">
                  <div>
                    <Label className="text-sm font-medium text-foreground">{t('hotspot.profile')} *</Label>
                    <Select value={formData.profileId} onValueChange={(v) => setFormData({ ...formData, profileId: v })} required>
                      <SelectTrigger className="h-10 text-sm mt-1.5">
                        <SelectValue placeholder={t('common.select')} />
                      </SelectTrigger>
                      <SelectContent>
                        {profiles.map(p => (
                          <SelectItem key={p.id} value={p.id} className="text-sm">
                            <div className="flex items-center justify-between w-full">
                              <span>{p.name}</span>
                              <span className="ml-2 text-primary font-medium">{formatCurrency(p.sellingPrice)}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-sm font-medium text-foreground">{t('common.quantity')} *</Label>
                    <Input 
                      type="number" 
                      min="1" 
                      max="25000" 
                      value={formData.quantity} 
                      onChange={(e) => setFormData({ ...formData, quantity: e.target.value })} 
                      className="h-10 text-sm mt-1.5" 
                      placeholder="Max 25,000"
                      required 
                    />
                    <p className="text-xs text-muted-foreground mt-1">{t('hotspot.maxPerBatch')}</p>
                  </div>
                </div>

                {/* Total Price Display */}
                {selectedProfile && formData.quantity && (
                  <div className="p-4 bg-teal-500 rounded-lg text-white">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs opacity-90">{t('hotspot.totalValue')}</p>
                        <p className="text-lg sm:text-2xl font-bold">{formatCurrency(selectedProfile.sellingPrice * parseInt(formData.quantity || '0'))}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs opacity-90">{t('hotspot.items')}</p>
                        <p className="text-xl font-semibold">{parseInt(formData.quantity || '0').toLocaleString()}</p>
                      </div>
                    </div>
                  </div>
                )}

                {/* Code Configuration */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Ticket className="h-4 w-4 text-primary" />
                    {t('hotspot.codeConfiguration')}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">{t('common.type')}</Label>
                      <Select value={formData.voucherType} onValueChange={(v) => setFormData({ ...formData, voucherType: v })}>
                        <SelectTrigger className="h-9 text-sm mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="same">{t('hotspot.userPassSame')}</SelectItem>
                          <SelectItem value="different">{t('hotspot.userPassDiff')}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">{t('hotspot.code')} {t('common.type')}</Label>
                      <Select value={formData.codeType} onValueChange={(v) => setFormData({ ...formData, codeType: v })}>
                        <SelectTrigger className="h-9 text-sm mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="alpha-upper">{t('hotspot.uppercase')}</SelectItem>
                          <SelectItem value="alpha-lower">{t('hotspot.lowercase')}</SelectItem>
                          <SelectItem value="alpha-mixed">Huruf Besar + Kecil</SelectItem>
                          <SelectItem value="numeric">{t('hotspot.numeric')}</SelectItem>
                          <SelectItem value="alphanumeric-upper">{t('hotspot.alphaNum')}</SelectItem>
                          <SelectItem value="alphanumeric-lower">Huruf Kecil + Angka</SelectItem>
                          <SelectItem value="alphanumeric-mixed">Besar + Kecil + Angka</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">{t('hotspot.prefixOptional')}</Label>
                      <Input 
                        value={formData.prefix} 
                        onChange={(e) => setFormData({ ...formData, prefix: e.target.value })} 
                        maxLength={5} 
                        className="h-9 text-sm mt-1" 
                        placeholder="e.g., HS-" 
                      />
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">{t('hotspot.lengthLabel')}</Label>
                      <Input 
                        type="number" 
                        min="4" 
                        max="12" 
                        value={formData.codeLength} 
                        onChange={(e) => setFormData({ ...formData, codeLength: e.target.value })} 
                        className="h-9 text-sm mt-1" 
                        required 
                      />
                      <p className="text-[11px] text-muted-foreground mt-0.5">Termasuk prefix. Misal: prefix "HS-" + length 7 = "HS-" + 4 karakter acak</p>
                    </div>
                  </div>
                </div>

                {/* Assignment & Options */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-foreground">{t('hotspot.assignmentOptions')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-muted-foreground">{t('nav.router')}</Label>
                      <Select value={formData.routerId} onValueChange={(v) => setFormData({ ...formData, routerId: v === 'all' ? '' : v })}>
                        <SelectTrigger className="h-9 text-sm mt-1">
                          <SelectValue placeholder={t('common.all')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">{t('hotspot.allRoutersGlobal')}</SelectItem>
                          {routers.map(r => (
                            <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs text-muted-foreground">{t('nav.agent')}</Label>
                      <Select value={formData.agentId} onValueChange={(v) => setFormData({ ...formData, agentId: v === 'none' ? '' : v })}>
                        <SelectTrigger className="h-9 text-sm mt-1">
                          <SelectValue placeholder={t('hotspot.noAgent')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t('hotspot.noAgent')}</SelectItem>
                          {agents.map(a => (
                            <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex items-center justify-between p-3 bg-muted rounded-lg border border-border">
                    <div>
                      <Label className="text-sm font-medium">{t('hotspot.lockMacAddress')}</Label>
                      <p className="text-xs text-muted-foreground mt-0.5">{t('hotspot.lockMacDesc')}</p>
                    </div>
                    <Switch 
                      checked={formData.lockMac} 
                      onCheckedChange={(c) => setFormData({ ...formData, lockMac: c })} 
                    />
                  </div>
                </div>

                <DialogFooter className="gap-2 pt-4 border-t">
                  <Button 
                    type="button" 
                    variant="outline" 
                    size="sm" 
                    onClick={() => setIsGenerateDialogOpen(false)} 
                    className="h-9 text-sm"
                  >
                    {t('common.cancel')}
                  </Button>
                  <Button 
                    type="submit" 
                    size="sm" 
                    disabled={generating} 
                    className="h-9 text-sm px-6"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        {t('common.loading')}
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        {t('hotspot.generateVoucher')}
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="bg-card rounded-xl border border-border p-3  hover:border-border transition relative">
          <div className="flex items-center justify-between"><div><p className="text-[13px] font-medium text-muted-foreground">{t('common.total')}</p><p className="text-lg sm:text-2xl font-bold text-foreground drop-shadow-none mt-1">{stats.total}</p></div><Ticket className="h-6 w-6 text-brand-500" /></div>
          {isSSEConnected && <div className="absolute top-2 right-2" title="Real-time updates active"><Wifi className="h-3 w-3 text-green-600 dark:text-green-400 animate-pulse" /></div>}
        </div>
        <div className="ao-card p-3">
          <div className="flex items-center justify-between"><div><p className="text-[13px] font-medium text-muted-foreground">{t('hotspot.waiting')}</p><p className="text-lg sm:text-2xl font-bold text-foreground drop-shadow-none mt-1">{stats.waiting}</p></div><Ticket className="h-6 w-6 text-amber-400" /></div>
        </div>
        <div className="ao-card p-3">
          <div className="flex items-center justify-between"><div><p className="text-[13px] font-medium text-muted-foreground">{t('hotspot.active')}</p><p className="text-lg sm:text-2xl font-bold text-foreground drop-shadow-none mt-1">{stats.active}</p></div><Ticket className="h-6 w-6 text-green-600 dark:text-green-400" /></div>
        </div>
        <div className="ao-card p-3">
          <div className="flex items-center justify-between"><div><p className="text-[13px] font-medium text-muted-foreground">{t('hotspot.expired')}</p><p className="text-lg sm:text-2xl font-bold text-foreground drop-shadow-none mt-1">{stats.expired}</p></div><Ticket className="h-6 w-6 text-red-600 dark:text-red-400 drop-shadow-md " /></div>
        </div>
        <div className="bg-card rounded-xl border border-border p-3  hover:border-border transition col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between"><div><p className="text-[13px] font-medium text-muted-foreground">{t('common.total')} {t('common.price')}</p><p className="text-xl font-bold text-foreground drop-shadow-none mt-1">{formatCurrency(stats.totalValue)}</p></div><Ticket className="h-6 w-6 text-pink-500" /></div>
        </div>
      </div>

      {/* Filters */}
      <div className="ao-card p-3">
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
          <div className="relative col-span-2 sm:col-span-1">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
            <input type="text" placeholder={t('common.search')} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full pl-7 pr-6 py-1.5 text-xs bg-card border border-border rounded focus:outline-none focus:ring-4 focus:ring-primary/15 hover:border-primary/40" />
            {searchQuery && <button onClick={() => setSearchQuery('')} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground" aria-label="Tutup"><X className="h-3 w-3" /></button>}
          </div>
          <select value={filterProfile} onChange={(e) => setFilterProfile(e.target.value)} className="px-2 py-1.5 text-xs bg-muted border border-border rounded"><option value="">{t('common.all')} {t('nav.profiles')}</option><option value="all">{t('common.all')} {t('nav.profiles')}</option>{profileFilterOptions.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <select value={filterRouter} onChange={(e) => setFilterRouter(e.target.value)} className="px-2 py-1.5 text-xs bg-muted border border-border rounded"><option value="">{t('common.all')} {t('nav.routers')}</option><option value="all">{t('common.all')} {t('nav.routers')}</option>{routerFilterOptions.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
          <select value={filterAgent} onChange={(e) => setFilterAgent(e.target.value)} className="px-2 py-1.5 text-xs bg-muted border border-border rounded"><option value="">{t('common.all')} {t('nav.agent')}</option><option value="all">{t('common.all')} {t('nav.agent')}</option>{agentFilterOptions.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <select value={filterBatch} onChange={(e) => setFilterBatch(e.target.value)} className="px-2 py-1.5 text-xs bg-muted border border-border rounded"><option value="">{t('common.all')} Batch</option><option value="all">{t('common.all')} Batch</option>{batches.map(b => <option key={b} value={b}>{b}</option>)}</select>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="px-2 py-1.5 text-xs bg-muted border border-border rounded"><option value="">{t('common.all')} {t('common.status')}</option><option value="all">{t('common.all')} {t('common.status')}</option><option value="ACTIVE">{t('hotspot.active')}</option><option value="EXPIRED">{t('hotspot.expired')}</option><option value="WAITING">{t('hotspot.waiting')}</option></select>
        </div>
      </div>

      {/* Vouchers Table */}
      <div className="ao-card overflow-hidden">
        <div className="px-3 py-2 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-medium">{t('nav.voucher')} ({vouchers.length})</span>
          <div className="flex gap-1 flex-wrap">
            {selectedVouchers.length > 0 && (
              <>
                <button onClick={handleDeleteSelected} disabled={deletingVouchers} className="px-2 py-1 text-[11px] bg-destructive text-destructive-foreground rounded flex items-center gap-0.5">{deletingVouchers ? <Loader2 className="h-2.5 w-2.5 animate-spin" /> : <Trash2 className="h-2.5 w-2.5" />}{t('common.delete')} ({selectedVouchers.length})</button>
                <button onClick={openEditBatch} className="px-2 py-1 text-[11px] ao-gradient-primary text-white rounded flex items-center gap-0.5"><Pencil className="h-2.5 w-2.5" />Edit ({selectedVouchers.length})</button>
                <button onClick={handleSendWhatsApp} className="px-2 py-1 text-[11px] bg-success text-success-foreground rounded flex items-center gap-0.5"><MessageCircle className="h-2.5 w-2.5" />WA ({selectedVouchers.length})</button>
                <button onClick={handlePrintSelected} className="px-2 py-1 text-[11px] ao-gradient-primary text-white rounded flex items-center gap-0.5"><Printer className="h-2.5 w-2.5" />{t('common.print')} ({selectedVouchers.length})</button>
              </>
            )}
            {filterBatch && filterBatch !== 'all' && <button onClick={handlePrintBatch} className="px-2 py-1 text-[11px] bg-muted-foreground text-background rounded flex items-center gap-0.5"><Printer className="h-2.5 w-2.5" />Batch</button>}
            {stats.expired > 0 && <button onClick={async () => { const c = await showConfirm(`${t('common.delete')} ${t('hotspot.expired')}?`); if (!c) return; setDeleteOverlay({ open: true, phase: 'deleting', count: stats.expired, label: `${stats.expired} voucher expired`, errorMsg: '' }); try { const data = await apiAdmin<VoucherDeleteResponse>('/api/hotspot/voucher/delete-expired', { method: 'POST' }); setDeleteOverlay({ open: true, phase: 'done', count: data.count, label: '', errorMsg: '' }); queryClient.invalidateQueries({ queryKey: ['/api/hotspot/voucher'] }); setTimeout(() => setDeleteOverlay({ open: false, phase: '', count: 0, label: '', errorMsg: '' }), 2500); } catch (e: unknown) { setDeleteOverlay({ open: true, phase: 'error', count: 0, label: '', errorMsg: (e instanceof Error ? e.message : String(e)) || t('common.failed') }); } }} className="px-2 py-1 text-[11px] bg-destructive text-destructive-foreground rounded flex items-center gap-0.5"><Trash2 className="h-2.5 w-2.5" />{t('hotspot.expired')} ({stats.expired})</button>}
            {filterBatch && filterBatch !== 'all' && <button onClick={() => setDeleteBatchCode(filterBatch)} className="px-2 py-1 text-[11px] bg-destructive text-destructive-foreground rounded flex items-center gap-0.5"><Trash2 className="h-2.5 w-2.5" />{t('common.delete')} Batch</button>}
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="block md:hidden space-y-3 p-3">
          {vouchers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground"><Ticket className="w-8 h-8 mx-auto mb-2 opacity-40" /><p className="text-xs">{t('table.noResults')}</p></div>
          ) : (
            vouchers.map((v) => (
              <div key={v.id} className="bg-card rounded-xl border border-border p-3 space-y-2">
                {/* Header: Checkbox + Code + Status + Delete */}
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    {v.status === 'WAITING' && (
                      <input type="checkbox" checked={selectedVouchers.includes(v.id)} onChange={() => handleSelectVoucher(v.id)} className="rounded border-border w-4 h-4 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <span className="font-mono font-bold text-sm text-foreground">{v.code}</span>
                      {v.password && v.voucherType === 'different' && (
                        <div className="text-[11px] text-muted-foreground">P: {v.password}</div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {v.status === 'WAITING' && <Badge className="text-[11px] px-1.5 py-0.5 bg-warning/10 text-warning">{t('hotspot.waiting')}</Badge>}
                    {v.status === 'ACTIVE' && <Badge className="text-[11px] px-1.5 py-0.5 bg-success/10 text-success">{t('hotspot.active')}</Badge>}
                    {v.status === 'EXPIRED' && <Badge className="text-[11px] px-1.5 py-0.5 bg-destructive/10 text-destructive">{t('hotspot.expired')}</Badge>}
                    <button onClick={() => openEditSingle(v)} className="p-2 text-primary hover:bg-primary/10 rounded" title="Edit Voucher"><Pencil className="h-4 w-4" /></button>
                    <button onClick={() => handleDeleteVoucher(v.id, v.code)} className="p-2 text-destructive hover:bg-destructive/10 rounded" title="Hapus Voucher">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">{t('hotspot.profile')}</span>
                    <span className="text-sm text-foreground font-medium truncate">{v.profile.name}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">{t('hotspot.price')}</span>
                    <span className="text-sm text-foreground font-medium">{formatCurrency(v.profile.sellingPrice)}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">{t('nav.router')}</span>
                    <span>{v.router ? <Badge variant="outline" className="text-[11px] px-1 mt-0.5">{v.router.shortname || v.router.name}</Badge> : <span className="text-xs text-muted-foreground">Global</span>}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">{t('nav.agent')}</span>
                    <span>{v.agent ? <Badge variant="secondary" className="text-[11px] px-1 mt-0.5">{v.agent.name}</Badge> : <span className="text-xs text-muted-foreground">-</span>}</span>
                  </div>
                  {v.batchCode && (
                    <div className="flex flex-col">
                      <span className="text-[11px] text-muted-foreground">Batch</span>
                      <span className="font-mono text-[11px] text-muted-foreground">{v.batchCode}</span>
                    </div>
                  )}
                  <div className="flex flex-col">
                    <span className="text-[11px] text-muted-foreground">{t('hotspot.generated')}</span>
                    <span className="text-[11px]">{formatLocal(v.createdAt, 'dd/MM/yy HH:mm')}</span>
                  </div>
                  {v.firstLoginAt && (
                    <div className="flex flex-col">
                      <span className="text-[11px] text-muted-foreground">{t('hotspot.firstLogin')}</span>
                      <span className="text-[11px]">{formatLocal(v.firstLoginAt, 'dd/MM/yy HH:mm')}</span>
                    </div>
                  )}
                  {v.expiresAt && (
                    <div className="flex flex-col col-span-2">
                      <span className="text-[11px] text-muted-foreground">{t('hotspot.validUntil')}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px]">{formatLocal(v.expiresAt, 'dd/MM/yy HH:mm')}</span>
                        {v.status === 'ACTIVE' && <span className="text-primary font-medium text-[11px]">{timeLeft(v.expiresAt)}</span>}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table View */}
        <div className="hidden md:block overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8 py-2"><input type="checkbox" checked={selectedVouchers.length > 0 && selectedVouchers.length === vouchers.filter(v => v.status === 'WAITING').length} onChange={handleSelectAll} className="rounded border-border w-3 h-3" /></TableHead>
                <TableHead className="text-[11px] py-2">{t('hotspot.code')}</TableHead>
                <TableHead className="text-[11px] py-2 hidden sm:table-cell">{t('hotspot.profile')}</TableHead>
                <TableHead className="text-[11px] py-2 hidden md:table-cell">{t('nav.router')}</TableHead>
                <TableHead className="text-[11px] py-2 hidden lg:table-cell">{t('nav.agent')}</TableHead>
                <TableHead className="text-[11px] py-2 hidden xl:table-cell">{t('hotspot.batch')}</TableHead>
                <TableHead className="text-[11px] py-2">{t('hotspot.price')}</TableHead>
                <TableHead className="text-[11px] py-2">{t('common.status')}</TableHead>
                <TableHead className="text-[11px] py-2 hidden lg:table-cell">{t('hotspot.generated')}</TableHead>
                <TableHead className="text-[11px] py-2 hidden sm:table-cell">{t('hotspot.firstLogin')}</TableHead>
                <TableHead className="text-[11px] py-2 hidden md:table-cell">{t('hotspot.validUntil')}</TableHead>
                <TableHead className="text-[11px] py-2 text-right"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {vouchers.length === 0 ? (
                <TableRow><TableCell colSpan={12} className="text-center py-8 text-muted-foreground text-xs">{t('table.noResults')}</TableCell></TableRow>
              ) : (
                vouchers.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="py-1.5">{v.status === 'WAITING' && <input type="checkbox" checked={selectedVouchers.includes(v.id)} onChange={() => handleSelectVoucher(v.id)} className="rounded border-border w-3 h-3" />}</TableCell>
                    <TableCell className="py-1.5 font-mono font-bold text-xs">{v.code}{v.password && v.voucherType === 'different' && <div className="text-[11px] text-muted-foreground font-normal">P: {v.password}</div>}</TableCell>
                    <TableCell className="py-1.5 text-xs hidden sm:table-cell">{v.profile.name}</TableCell>
                    <TableCell className="py-1.5 hidden md:table-cell">{v.router ? <Badge variant="outline" className="text-[11px] px-1">{v.router.shortname || v.router.name}</Badge> : <span className="text-[11px] text-muted-foreground">Global</span>}</TableCell>
                    <TableCell className="py-1.5 hidden lg:table-cell">{v.agent ? <Badge variant="secondary" className="text-[11px] px-1">{v.agent.name}</Badge> : <span className="text-[11px] text-muted-foreground">-</span>}</TableCell>
                    <TableCell className="py-1.5 hidden xl:table-cell"><span className="text-[11px] font-mono text-muted-foreground">{v.batchCode || 'N/A'}</span></TableCell>
                    <TableCell className="py-1.5 text-xs font-medium">{formatCurrency(v.profile.sellingPrice)}</TableCell>
                    <TableCell className="py-1.5">
                      {v.status === 'WAITING' && <Badge className="text-[11px] px-1 bg-warning/10 text-warning">{t('hotspot.waiting')}</Badge>}
                      {v.status === 'ACTIVE' && <Badge className="text-[11px] px-1 bg-success/10 text-success">{t('hotspot.active')}</Badge>}
                      {v.status === 'EXPIRED' && <Badge className="text-[11px] px-1 bg-destructive/10 text-destructive">{t('hotspot.expired')}</Badge>}
                    </TableCell>
                    <TableCell className="py-1.5 text-[11px] hidden lg:table-cell">{v.createdAt ? <div><div>{formatLocal(v.createdAt, 'dd/MM/yyyy')}</div><div className="text-muted-foreground">{formatLocal(v.createdAt, 'HH:mm:ss')}</div></div> : <span className="text-muted-foreground">-</span>}</TableCell>
                    <TableCell className="py-1.5 text-[11px] hidden sm:table-cell">{v.firstLoginAt ? <div><div>{formatLocal(v.firstLoginAt, 'dd/MM/yyyy')}</div><div className="text-muted-foreground">{formatLocal(v.firstLoginAt, 'HH:mm:ss')}</div></div> : <span className="text-muted-foreground italic">-</span>}</TableCell>
                    <TableCell className="py-1.5 text-[11px] hidden md:table-cell">{v.expiresAt ? <div><div>{formatLocal(v.expiresAt, 'dd MMM yyyy HH:mm')}</div>{v.status === 'ACTIVE' && <div className="text-primary font-medium">{timeLeft(v.expiresAt)}</div>}</div> : <span className="text-muted-foreground">-</span>}</TableCell>
                    <TableCell className="py-1.5 text-right">
                      <div className="flex items-center justify-end gap-0.5">
                        <button onClick={() => openEditSingle(v)} className="p-1 text-primary hover:bg-primary/10 rounded" title="Edit Voucher"><Pencil className="h-3 w-3" /></button>
                        <button onClick={() => handleDeleteVoucher(v.id, v.code)} className="p-1 text-destructive hover:bg-destructive/10 rounded" title="Hapus Voucher"><Trash2 className="h-3 w-3" /></button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <div className="px-3 sm:px-4 py-3 border-t border-border bg-card">
          <Pagination
            page={currentPage}
            totalPages={totalPages}
            total={totalVouchers}
            limit={pageSize}
            onPageChange={(p) => setCurrentPage(p)}
            disabled={loading}
            pageSizeOptions={[50, 100, 200, 500, 1000]}
            onLimitChange={(v) => { setPageSize(v); setCurrentPage(1); }}
            alwaysVisible
          />
        </div>
      </div>

      {/* Edit Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen} modal={false}>
        <DialogContent className="max-w-md">
          <DialogHeader className="border-b pb-3">
            <DialogTitle className="text-base font-semibold flex items-center gap-2">
              <Pencil className="h-4 w-4 text-primary" />
              {editMode === 'batch' ? `Edit ${editTargetIds.length} Voucher` : 'Edit Voucher'}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {editMode === 'batch'
                ? `Ubah data untuk ${editTargetIds.length} voucher sekaligus. Field yang dikosongkan tidak akan diubah.`
                : 'Ubah assignment agen, router, atau profil voucher ini.'}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            {/* Profile */}
            <div>
              <Label className="text-xs font-medium">{t('hotspot.profile')}{editMode === 'batch' && <span className="text-muted-foreground ml-1">(kosong = tidak berubah)</span>}</Label>
              <Select
                value={editForm.profileId || 'keep'}
                onValueChange={(v) => setEditForm({ ...editForm, profileId: v === 'keep' ? '' : v })}
              >
                <SelectTrigger className="h-9 text-sm mt-1">
                  <SelectValue placeholder={editMode === 'batch' ? 'Tidak diubah' : t('common.select')} />
                </SelectTrigger>
                <SelectContent>
                  {editMode === 'batch' && <SelectItem value="keep">- Tidak diubah -</SelectItem>}
                  {profiles.map(p => (
                    <SelectItem key={p.id} value={p.id}>{p.name} ({formatCurrency(p.sellingPrice)})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {/* Router */}
            <div>
              <Label className="text-xs font-medium">{t('nav.router')}{editMode === 'batch' && <span className="text-muted-foreground ml-1">(kosong = tidak berubah)</span>}</Label>
              <Select
                value={editForm.clearRouter ? 'clear' : editForm.routerId || 'keep'}
                onValueChange={(v) => setEditForm({ ...editForm, routerId: v === 'keep' || v === 'clear' ? '' : v, clearRouter: v === 'clear' })}
              >
                <SelectTrigger className="h-9 text-sm mt-1">
                  <SelectValue placeholder={editMode === 'batch' ? 'Tidak diubah' : t('common.all')} />
                </SelectTrigger>
                <SelectContent>
                  {editMode === 'batch' && <SelectItem value="keep">- Tidak diubah -</SelectItem>}
                  <SelectItem value="clear">Global (hapus router)</SelectItem>
                  {routers.map(r => (
                    <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {/* Agent */}
            <div>
              <Label className="text-xs font-medium">{t('nav.agent')}{editMode === 'batch' && <span className="text-muted-foreground ml-1">(kosong = tidak berubah)</span>}</Label>
              <Select
                value={editForm.clearAgent ? 'clear' : editForm.agentId || 'keep'}
                onValueChange={(v) => setEditForm({ ...editForm, agentId: v === 'keep' || v === 'clear' ? '' : v, clearAgent: v === 'clear' })}
              >
                <SelectTrigger className="h-9 text-sm mt-1">
                  <SelectValue placeholder={editMode === 'batch' ? 'Tidak diubah' : t('hotspot.noAgent')} />
                </SelectTrigger>
                <SelectContent>
                  {editMode === 'batch' && <SelectItem value="keep">- Tidak diubah -</SelectItem>}
                  <SelectItem value="clear">{t('hotspot.noAgent')} (hapus agen)</SelectItem>
                  {agents.map(a => (
                    <SelectItem key={a.id} value={a.id}>{a.name} ({a.phone})</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter className="gap-2 pt-4 border-t">
            <Button variant="outline" size="sm" onClick={() => setIsEditDialogOpen(false)} className="h-9 text-sm">{t('common.cancel')}</Button>
            <Button size="sm" onClick={handleEditSave} disabled={editSaving} className="h-9 text-sm px-6">
              {editSaving ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />{t('common.loading')}</> : <><Check className="h-4 w-4 mr-2" />Simpan</>}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* WhatsApp Dialog */}
      <Dialog open={isWhatsAppDialogOpen} onOpenChange={setIsWhatsAppDialogOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">{t('whatsapp.send')}</DialogTitle><DialogDescription className="text-xs">{t('whatsapp.send')} {selectedVouchers.length} voucher(s)</DialogDescription></DialogHeader>
          <div><Label className="text-[11px]">{t('whatsapp.phoneNumber')}</Label><Input type="tel" placeholder="628123456789" value={whatsappPhone} onChange={(e) => setWhatsappPhone(e.target.value)} className="h-8 text-xs" /></div>
          <DialogFooter className="gap-2"><Button variant="outline" size="sm" onClick={() => { setIsWhatsAppDialogOpen(false); setWhatsappPhone(''); }} className="h-7 text-xs">{t('common.cancel')}</Button><Button size="sm" onClick={handleWhatsAppSubmit} disabled={sendingWhatsApp || !whatsappPhone} className="h-7 text-xs">{sendingWhatsApp ? <><Loader2 className="h-3 w-3 mr-1 animate-spin" />{t('common.loading')}</> : <><MessageCircle className="h-3 w-3 mr-1" />{t('whatsapp.send')}</>}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Print Dialog */}
      <Dialog open={isPrintDialogOpen} onOpenChange={setIsPrintDialogOpen} modal={false}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">{t('hotspot.printVoucher')}</DialogTitle><DialogDescription className="text-xs">{t('common.select')} {t('nav.template')} ({selectedVouchers.length} voucher)</DialogDescription></DialogHeader>
          <div><Label className="text-[11px]">{t('nav.template')}</Label><Select value={selectedTemplate} onValueChange={setSelectedTemplate}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder={t('common.select')} /></SelectTrigger><SelectContent>{templates.map(t => <SelectItem key={t.id} value={t.id}>{t.name} {t.isDefault && '(Default)'}</SelectItem>)}</SelectContent></Select></div>
          {templates.length === 0 && <p className="text-xs text-warning">{t('common.noData')}</p>}
          <DialogFooter className="gap-2"><Button variant="outline" size="sm" onClick={() => setIsPrintDialogOpen(false)} className="h-7 text-xs">{t('common.cancel')}</Button><Button size="sm" onClick={handlePrint} disabled={!selectedTemplate} className="h-7 text-xs"><Printer className="h-3 w-3 mr-1" />{t('common.print')}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Tambah User Manual */}
      <Dialog open={isManualDialogOpen} onOpenChange={setIsManualDialogOpen} modal={false}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">Tambah User Hotspot</DialogTitle><DialogDescription className="text-xs">Buat satu user dengan username dan password sendiri. Otomatis masuk ke RADIUS, dan ke MikroTik bila router memakai mode lokal.</DialogDescription></DialogHeader>
          <form onSubmit={handleManualCreate} className="space-y-3">
            <div><Label className="text-[11px]">Username *</Label><Input value={manualForm.username} onChange={(e) => setManualForm({ ...manualForm, username: e.target.value })} className="h-8 text-xs" autoComplete="off" required /></div>
            <div><Label className="text-[11px]">Password</Label><Input value={manualForm.password} onChange={(e) => setManualForm({ ...manualForm, password: e.target.value })} className="h-8 text-xs" autoComplete="off" placeholder="Kosongkan bila sama dengan username" /></div>
            <div><Label className="text-[11px]">{t('hotspot.profile')} *</Label><Select value={manualForm.profileId} onValueChange={(v) => setManualForm({ ...manualForm, profileId: v })}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder={t('common.select')} /></SelectTrigger><SelectContent>{profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.name} - {formatCurrency(p.sellingPrice)}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-[11px]">Router</Label><Select value={manualForm.routerId || 'none'} onValueChange={(v) => setManualForm({ ...manualForm, routerId: v })}><SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Semua router</SelectItem>{routers.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select></div>
            <DialogFooter className="gap-2"><Button type="button" variant="outline" size="sm" onClick={() => setIsManualDialogOpen(false)} className="h-7 text-xs">{t('common.cancel')}</Button><Button type="submit" size="sm" disabled={manualSaving || !manualForm.username || !manualForm.profileId} className="h-7 text-xs">{manualSaving ? <><Loader2 className="h-3 w-3 mr-1 animate-spin" />{t('common.loading')}</> : t('common.save')}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Import Dialog */}
      <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen} modal={false}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle className="text-sm">{t('common.import')} CSV</DialogTitle><DialogDescription className="text-xs">{t('common.upload')} {t('hotspot.code')}</DialogDescription></DialogHeader>
          <div className="space-y-3">
            <div><Label className="text-[11px]">{t('hotspot.csvFile')} *</Label><div className="flex items-center gap-2"><Input type="file" accept=".csv" onChange={(e) => setImportFile(e.target.files?.[0] || null)} className="flex-1 h-8 text-xs" />{importFile && <FileSpreadsheet className="h-4 w-4 text-success" />}</div></div>
            <div><Label className="text-[11px]">{t('hotspot.profile')} *</Label><Select value={importProfileId} onValueChange={setImportProfileId}><SelectTrigger className="h-8 text-xs"><SelectValue placeholder={t('common.select')} /></SelectTrigger><SelectContent>{profiles.map(p => <SelectItem key={p.id} value={p.id}>{p.name} - {formatCurrency(p.sellingPrice)}</SelectItem>)}</SelectContent></Select></div>
            <div><Label className="text-[11px]">{t('hotspot.batchCode')}</Label><Input value={importBatchCode} onChange={(e) => setImportBatchCode(e.target.value)} className="h-8 text-xs" placeholder={t('hotspot.autoGenerate')} /></div>
            {importResult && <div className="p-2 border border-border rounded bg-muted text-xs"><div className="flex items-center gap-1 text-success"><Check className="h-3 w-3" />{importResult.success} {t('notifications.success')}</div>{(importResult.failed ?? 0) > 0 && <div className="text-destructive">{importResult.failed} {t('notifications.failed')}</div>}</div>}
          </div>
          <DialogFooter className="gap-2"><Button variant="outline" size="sm" onClick={() => { setIsImportDialogOpen(false); setImportFile(null); setImportProfileId(''); setImportBatchCode(''); setImportResult(null); }} className="h-7 text-xs">{t('common.cancel')}</Button><Button size="sm" onClick={handleImport} disabled={!importFile || !importProfileId || importing} className="h-7 text-xs">{importing ? <><Loader2 className="h-3 w-3 mr-1 animate-spin" />{t('common.loading')}</> : <><Upload className="h-3 w-3 mr-1" />{t('common.import')}</>}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Batch Confirmation */}
      <AlertDialog open={!!deleteBatchCode} onOpenChange={() => setDeleteBatchCode(null)}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader><AlertDialogTitle className="text-sm">{t('common.delete')} Batch</AlertDialogTitle><AlertDialogDescription className="text-xs">{t('common.delete')} {t('hotspot.unused')}: <strong>{deleteBatchCode}</strong></AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel className="h-7 text-xs">{t('common.cancel')}</AlertDialogCancel><AlertDialogAction onClick={handleDeleteBatch} className="h-7 text-xs bg-destructive hover:bg-destructive/90">{t('common.delete')}</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      </div>
    </div>
  )
}
