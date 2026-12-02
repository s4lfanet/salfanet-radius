'use client';

import { useState } from 'react';
import { useTranslation } from '@/hooks/useTranslation';
import { formatWIB } from '@/lib/timezone';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { PauseCircle, CheckCircle2, XCircle, Clock, RefreshCw, Loader2, AlertCircle } from 'lucide-react';
import { showSuccess, showError } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';

interface SuspendUser {
  id: string;
  name: string;
  username: string;
  customerId: string | null;
  phone: string;
  status: string;
}

interface SuspendRequest {
  id: string;
  status: string;
  reason: string | null;
  startDate: string;
  endDate: string;
  adminNotes: string | null;
  requestedAt: string;
  approvedAt: string | null;
  approvedBy: string | null;
  user: SuspendUser;
}

const STATUS_CONFIG: Record<string, { label: string; className: string }> = {
  PENDING:   { label: 'Pending',    className: 'bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-500/15 dark:text-yellow-300 dark:border-yellow-500/30' },
  APPROVED:  { label: 'Approved',   className: 'bg-green-100 text-green-800 border-green-300 dark:bg-green-500/15 dark:text-green-300 dark:border-green-500/30'  },
  REJECTED:  { label: 'Rejected',   className: 'bg-red-100 text-red-800 border-red-300 dark:bg-red-500/15 dark:text-red-300 dark:border-red-500/30'    },
  CANCELLED: { label: 'Cancelled',  className: 'bg-gray-100 text-gray-600 border-gray-300 dark:bg-gray-500/15 dark:text-gray-300 dark:border-gray-500/30'   },
  COMPLETED: { label: 'Completed',  className: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'   },
};

const fmt = (d: string) => formatWIB(d, 'dd MMM yyyy');

interface SuspendRequestsListResponse {
  rows?: SuspendRequest[];
  total?: number;
}

export default function AdminSuspendRequestsPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState('PENDING');
  const [selected, setSelected] = useState<SuspendRequest | null>(null);
  const [action, setAction] = useState<'APPROVE' | 'REJECT' | null>(null);
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  // ─── React Query: Suspend requests (status filter) ───────────────────────────
  const { data: suspendData, isLoading: loading, refetch: refetchSuspend } = useApiQuery<SuspendRequestsListResponse>(
    '/api/admin/suspend-requests',
    { params: { status: filter, limit: 200 }, staleTime: 30000 }
  );
  const rows = suspendData?.rows || [];
  const total = suspendData?.total || 0;

  const invalidateSuspend = () => {
    queryClient.invalidateQueries({ queryKey: buildQueryKey('/api/admin/suspend-requests') });
  };

  const openAction = (row: SuspendRequest, act: 'APPROVE' | 'REJECT') => {
    setSelected(row);
    setAction(act);
    setAdminNotes('');
  };

  const handleProcess = async () => {
    if (!selected || !action) return;
    setProcessing(true);
    try {
      await apiAdmin(`/api/admin/suspend-requests/${selected.id}`, {
        method: 'PUT',
        body: JSON.stringify({ action, adminNotes }),
      });

      showSuccess(
        action === 'APPROVE'
          ? `Permintaan suspend ${selected.user.name} disetujui`
          : `Permintaan suspend ${selected.user.name} ditolak`
      );
      setSelected(null);
      setAction(null);
      invalidateSuspend();
    } catch (error: unknown) {
      showError((error instanceof Error ? error.message : String(error)) || 'Terjadi kesalahan jaringan');
    } finally {
      setProcessing(false);
    }
  };

  const STATUS_TABS = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED', 'all'];

  const STATUS_LABELS: Record<string, string> = {
    PENDING: t('suspendRequests.statusPending'),
    APPROVED: t('suspendRequests.statusApproved'),
    REJECTED: t('suspendRequests.statusRejected'),
    CANCELLED: t('suspendRequests.statusCancelled'),
    COMPLETED: t('suspendRequests.statusCompleted'),
  };

  return (
    <div className="p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <PauseCircle className="w-7 h-7 text-primary" />
          <div>
            <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground tracking-tight">{t('suspendRequests.title')}</h1>
            <p className="text-sm text-gray-500">{t('suspendRequests.subtitle')}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetchSuspend()} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex gap-2 flex-wrap mb-4">
        {STATUS_TABS.map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-3 py-1.5 text-sm rounded-full border transition-colors ${
              filter === s
                ? 'bg-primary text-primary-foreground border-primary'
                : 'border-border text-muted-foreground hover:bg-muted'
            }`}
          >
            {s === 'all' ? t('common.all') : STATUS_LABELS[s] || s}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-card rounded-xl border shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-gray-400">
            <AlertCircle className="w-10 h-10 mb-2" />
            <p>{t('suspendRequests.noRequests')}</p>
          </div>
        ) : (
          <>
          {/* Mobile Card View */}
          <div className="block md:hidden divide-y divide-border">
            {rows.map((row) => {
              const sc = STATUS_CONFIG[row.status];
              return (
                <div key={row.id} className="p-3 space-y-2">
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{row.user.name}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{row.user.username}</p>
                      <p className="text-[11px] text-muted-foreground">{row.user.phone}</p>
                    </div>
                    <Badge className={`${sc?.className || ''} text-xs flex-shrink-0`}>
                      {STATUS_LABELS[row.status] || sc?.label || row.status}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                    <div>
                      <span className="text-muted-foreground">Periode:</span>
                      <p className="font-medium">{fmt(row.startDate)} → {fmt(row.endDate)}</p>
                      <p className="text-[11px] text-muted-foreground">({Math.ceil((new Date(row.endDate).getTime() - new Date(row.startDate).getTime()) / 86400000)} {t('suspendRequests.days')})</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Submitted:</span>
                      <p>{fmt(row.requestedAt)}</p>
                    </div>
                    {row.reason && (
                      <div className="col-span-2">
                        <span className="text-muted-foreground">Alasan:</span>
                        <p className="text-gray-600 truncate">{row.reason}</p>
                      </div>
                    )}
                  </div>
                  {row.status === 'PENDING' && (
                    <div className="flex gap-2 pt-1">
                      <Button
                        size="sm"
                        className="h-8 text-xs bg-success text-success-foreground hover:bg-success/90 flex-1"
                        onClick={() => openAction(row, 'APPROVE')}
                      >
                        <CheckCircle2 className="w-3 h-3 mr-1" />{t('suspendRequests.approve')}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-8 text-xs flex-1"
                        onClick={() => openAction(row, 'REJECT')}
                      >
                        <XCircle className="w-3 h-3 mr-1" />{t('suspendRequests.reject')}
                      </Button>
                    </div>
                  )}
                  {row.status !== 'PENDING' && row.adminNotes && (
                    <p className="text-xs text-muted-foreground italic truncate">{row.adminNotes}</p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('suspendRequests.colCustomer')}</TableHead>
                <TableHead>{t('suspendRequests.colUsername')}</TableHead>
                <TableHead>{t('suspendRequests.colPeriod')}</TableHead>
                <TableHead>{t('suspendRequests.colReason')}</TableHead>
                <TableHead>{t('suspendRequests.colStatus')}</TableHead>
                <TableHead>{t('suspendRequests.colSubmitted')}</TableHead>
                <TableHead className="text-right">{t('suspendRequests.colAction')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const sc = STATUS_CONFIG[row.status];
                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{row.user.name}</p>
                        <p className="text-xs text-muted-foreground">{row.user.phone}</p>
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-sm">{row.user.username}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <p>{fmt(row.startDate)}</p>
                        <p className="text-gray-400">→ {fmt(row.endDate)}</p>
                        <p className="text-xs text-muted-foreground">({Math.ceil((new Date(row.endDate).getTime() - new Date(row.startDate).getTime()) / 86400000)} {t('suspendRequests.days')})</p>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[160px]">
                      <p className="text-sm text-gray-600 truncate">{row.reason || '-'}</p>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${sc?.className || ''} text-xs`}>
                        {STATUS_LABELS[row.status] || sc?.label || row.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-gray-500">{fmt(row.requestedAt)}</TableCell>
                    <TableCell className="text-right">
                      {row.status === 'PENDING' && (
                        <div className="flex gap-1 justify-end">
                          <Button
                            size="sm"
                            className="h-7 text-xs bg-success text-success-foreground hover:bg-success/90"
                            onClick={() => openAction(row, 'APPROVE')}
                          >
                            <CheckCircle2 className="w-3 h-3 mr-1" />{t('suspendRequests.approve')}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            className="h-7 text-xs"
                            onClick={() => openAction(row, 'REJECT')}
                          >
                            <XCircle className="w-3 h-3 mr-1" />{t('suspendRequests.reject')}
                          </Button>
                        </div>
                      )}
                      {row.status !== 'PENDING' && row.adminNotes && (
                        <p className="text-xs text-muted-foreground italic max-w-[120px] truncate">{row.adminNotes}</p>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
          </div>
          </>
        )}
        <div className="px-4 py-2 border-t text-sm text-gray-400">
          {t('suspendRequests.total', { count: String(total) })}
        </div>
      </div>

      {/* Approve/Reject Dialog */}
      <Dialog open={!!selected && !!action} onOpenChange={() => { setSelected(null); setAction(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {action === 'APPROVE'
                ? <><CheckCircle2 className="w-5 h-5 text-green-600" /> {t('suspendRequests.approveTitle')}</>
                : <><XCircle className="w-5 h-5 text-red-600" /> {t('suspendRequests.rejectTitle')}</>}
            </DialogTitle>
          </DialogHeader>

          {selected && (
            <div className="space-y-4">
              <div className="bg-gray-50 rounded-lg p-3 text-sm">
                <p><strong>Pelanggan:</strong> {selected.user.name} ({selected.user.username})</p>
                <p><strong>Periode:</strong> {fmt(selected.startDate)} - {fmt(selected.endDate)}</p>
                {selected.reason && <p><strong>Alasan:</strong> {selected.reason}</p>}
              </div>

              {action === 'APPROVE' && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 text-sm text-yellow-800 flex gap-2">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t('suspendRequests.approveWarning')}</span>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-gray-700 mb-1 block">
                  {action === 'REJECT' ? t('suspendRequests.adminNotesRequired') : t('suspendRequests.adminNotesOptional')}
                </label>
                <textarea
                  value={adminNotes}
                  onChange={e => setAdminNotes(e.target.value)}
                  placeholder={action === 'APPROVE' ? 'Contoh: Disetujui, selamat menikmati masa libur.' : 'Contoh: Tidak dapat diproses karena ada tagihan belum lunas.'}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 resize-none"
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => { setSelected(null); setAction(null); }}>{t('common.cancel')}</Button>
            <Button
              onClick={handleProcess}
              disabled={processing || (action === 'REJECT' && !adminNotes.trim())}
              className={action === 'APPROVE' ? 'bg-success text-success-foreground hover:bg-success/90' : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'}
            >
              {processing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
              {action === 'APPROVE' ? t('suspendRequests.approve') : t('suspendRequests.reject')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
