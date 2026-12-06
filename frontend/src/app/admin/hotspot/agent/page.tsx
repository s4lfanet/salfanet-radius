'use client';

import { useState } from 'react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { Plus, Pencil, Trash2, Eye, Wallet, DollarSign, RefreshCw, Search } from 'lucide-react';
import { PageHeader, Panel, StatStrip, StatusPill, Segmented, EmptyState, LoadingBlock, inputCls, btnPrimary, btnSecondary, btnGhost, btnDanger, btnIcon } from '@/components/kepegawaian/ui';
import { useTranslation } from '@/hooks/useTranslation';
import {
  SimpleModal,
  ModalHeader,
  ModalTitle,
  ModalDescription,
  ModalBody,
  ModalFooter,
  ModalInput,
  ModalSelect,
  ModalTextarea,
  ModalLabel,
  ModalButton,
} from '@/components/cyberpunk';
import { apiAdmin } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';
import { formatWIB } from '@/lib/timezone';

interface Router {
  id: string;
  name: string;
  nasname: string;
  shortname: string;
}

interface Agent {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  address: string | null;
  isActive: boolean;
  balance: number;
  minBalance: number;
  routerId: string | null;
  router: Router | null;
  createdAt: string;
  updatedAt: string;
  lastLogin: string | null;
  voucherStock: number;
  stats: {
    currentMonth: { total: number; count: number };
    allTime: { total: number; count: number };
  };
}

interface MonthlyHistory {
  year: number;
  month: number;
  monthName: string;
  total: number;
  count: number;
}

interface MonthDetail {
  month: number;
  year: number;
  total: number;
  count: number;
  sales: {
    id: string;
    voucherCode: string;
    profileName: string;
    amount: number;
    createdAt: string;
  }[];
}

export default function AgentPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const agentsQueryKey = buildQueryKey('/api/hotspot/agents');

  // ─── React Query: Agents list ────────────────────────────────────────────────
  const { data: agentsData, isLoading: loading, refetch: refetchAgents } = useApiQuery<{ agents: Agent[] }>('/api/hotspot/agents');
  const agents = agentsData?.agents || [];

  // ─── React Query: Routers (reference data - 5min stale) ─────────────────────
  const { data: routersData } = useApiQuery<{ routers: Router[] }>('/api/network/routers', { staleTime: 5 * 60 * 1000 });
  const routers = routersData?.routers || [];

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingAgent, setEditingAgent] = useState<Agent | null>(null);
  const [deleteAgentId, setDeleteAgentId] = useState<string | null>(null);
  const [selectedAgents, setSelectedAgents] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkStatusOpen, setBulkStatusOpen] = useState(false);
  const [bulkStatusValue, setBulkStatusValue] = useState<boolean>(true);
  const [balanceModalOpen, setBalanceModalOpen] = useState(false);
  const [selectedAgentForBalance, setSelectedAgentForBalance] = useState<Agent | null>(null);
  const [balanceAmount, setBalanceAmount] = useState('');
  const [balanceType, setBalanceType] = useState<'add' | 'subtract'>('add');
  const [balanceNote, setBalanceNote] = useState('');
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [monthlyHistory, setMonthlyHistory] = useState<MonthlyHistory[]>([]);
  const [selectedMonthDetail, setSelectedMonthDetail] = useState<MonthDetail | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const currentMonthName = formatWIB(new Date(), 'MMMM yyyy');

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: '',
    address: '',
    routerId: '',
    isActive: true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const url = '/api/hotspot/agents';
      const method = editingAgent ? 'PUT' : 'POST';
      const payload = { ...formData, ...(editingAgent && { id: editingAgent.id }) };
      await apiAdmin(url, {
        method,
        body: JSON.stringify(payload),
      });
      setIsDialogOpen(false);
      setEditingAgent(null);
      resetForm();
      queryClient.invalidateQueries({ queryKey: agentsQueryKey });
      await showSuccess(editingAgent ? t('common.updated') : t('common.created'));
    } catch (error: unknown) {
      await showError((error instanceof Error ? error.message : String(error)) || t('agent.failedSaveAgent'));
    }
  };

  const handleEdit = (agent: Agent) => {
    setEditingAgent(agent);
    setFormData({
      name: agent.name,
      phone: agent.phone,
      email: agent.email || '',
      address: agent.address || '',
      routerId: agent.routerId || '',
      isActive: agent.isActive,
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteAgentId) return;
    const confirmed = await showConfirm(t('hotspot.deleteAgentConfirm'));
    if (!confirmed) { setDeleteAgentId(null); return; }
    try {
      await apiAdmin(`/api/hotspot/agents?id=${deleteAgentId}`, { method: 'DELETE' });
      await showSuccess(t('agent.agentDeleted'));
      queryClient.invalidateQueries({ queryKey: agentsQueryKey });
    } catch (error: unknown) {
      await showError((error instanceof Error ? error.message : String(error)) || t('agent.failedDeleteAgent'));
    } finally {
      setDeleteAgentId(null);
    }
  };

  const resetForm = () => {
    setFormData({ name: '', phone: '', email: '', address: '', routerId: '', isActive: true });
  };

  const toggleSelectAgent = (agentId: string) => {
    if (selectedAgents.includes(agentId)) {
      setSelectedAgents(selectedAgents.filter(id => id !== agentId));
    } else {
      setSelectedAgents([...selectedAgents, agentId]);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedAgents.length === 0) return;
    const confirmed = await showConfirm(t('hotspot.deleteAgentsConfirm', { count: selectedAgents.length }));
    if (!confirmed) return;
    try {
      await Promise.all(
        selectedAgents.map(id =>
          apiAdmin(`/api/hotspot/agents?id=${id}`, { method: 'DELETE' })
        )
      );
      await showSuccess(t('agent.agentsDeleted'));
      setSelectedAgents([]);
      setBulkDeleteOpen(false);
      queryClient.invalidateQueries({ queryKey: agentsQueryKey });
    } catch (error: unknown) {
      await showError((error instanceof Error ? error.message : String(error)) || t('agent.someDeletionsFailed'));
    }
  };

  const handleBulkStatusChange = async () => {
    if (selectedAgents.length === 0) return;
    const confirmed = await showConfirm(
      `Set ${selectedAgents.length} agent(s) to ${bulkStatusValue ? 'Active' : 'Inactive'}?`
    );
    if (!confirmed) return;
    try {
      await Promise.all(
        selectedAgents.map(id =>
          apiAdmin('/api/hotspot/agents', {
            method: 'PUT',
            body: JSON.stringify({ id, isActive: bulkStatusValue }),
          })
        )
      );
      await showSuccess(t('agent.statusUpdated'));
      setSelectedAgents([]);
      setBulkStatusOpen(false);
      queryClient.invalidateQueries({ queryKey: agentsQueryKey });
    } catch (error: unknown) {
      await showError((error instanceof Error ? error.message : String(error)) || t('agent.someUpdatesFailed'));
    }
  };

  const handleBalanceAdjust = async () => {
    if (!selectedAgentForBalance || !balanceAmount) {
      await showError(t('agent.enterAmount'));
      return;
    }
    const amount = parseInt(balanceAmount);
    if (isNaN(amount) || amount <= 0) {
      await showError(t('common.invalidAmount'));
      return;
    }
    const confirmed = await showConfirm(t('hotspot.agentBalanceConfirm', { action: balanceType === 'add' ? t('common.add') : t('common.subtract'), amount: formatCurrency(amount), name: selectedAgentForBalance.name }));
    if (!confirmed) return;
    try {
      await apiAdmin('/api/hotspot/agents/balance', {
        method: 'POST',
        body: JSON.stringify({
          agentId: selectedAgentForBalance.id,
          amount,
          type: balanceType,
          note: balanceNote || null,
        }),
      });
      await showSuccess(t('agent.balanceUpdated'));
      setBalanceModalOpen(false);
      setSelectedAgentForBalance(null);
      setBalanceAmount('');
      setBalanceNote('');
      queryClient.invalidateQueries({ queryKey: agentsQueryKey });
    } catch (error: unknown) {
      await showError((error instanceof Error ? error.message : String(error)) || t('common.failed'));
    }
  };

  const openBalanceModal = (agent: Agent) => {
    setSelectedAgentForBalance(agent);
    setBalanceModalOpen(true);
    setBalanceAmount('');
    setBalanceType('add');
    setBalanceNote('');
  };

  const handleViewHistory = async (agent: Agent) => {
    setSelectedAgent(agent);
    setHistoryModalOpen(true);
    setLoadingHistory(true);
    try {
      const data = await apiAdmin<{ history: MonthlyHistory[] }>(`/api/hotspot/agents/${agent.id}/history`);
      setMonthlyHistory(data.history || []);
    } catch (error: unknown) {
      console.error('Load history error:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const handleViewMonthDetail = async (year: number, month: number) => {
    if (!selectedAgent) return;
    setLoadingHistory(true);
    try {
      const data = await apiAdmin<MonthDetail>(`/api/hotspot/agents/${selectedAgent.id}/history?year=${year}&month=${month}`);
      setSelectedMonthDetail(data);
    } catch (error: unknown) {
      console.error('Load month detail error:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(amount);

  const formatDate = (date: string) => formatWIB(date, 'dd MMM yyyy HH:mm');

  const q = query.trim().toLowerCase();
  const filtered = agents.filter((a) => {
    if (statusFilter === 'active' && !a.isActive) return false;
    if (statusFilter === 'inactive' && a.isActive) return false;
    if (!q) return true;
    return [a.name, a.phone, a.email, a.router?.name].some((v) => (v || '').toLowerCase().includes(q));
  });
  const activeCount = agents.filter((a) => a.isActive).length;
  const monthTotal = agents.reduce((sum, a) => sum + a.stats.currentMonth.total, 0);
  const allTimeTotal = agents.reduce((sum, a) => sum + a.stats.allTime.total, 0);
  const allVisibleSelected = filtered.length > 0 && filtered.every((a) => selectedAgents.includes(a.id));
  const toggleSelectVisible = () => {
    if (allVisibleSelected) setSelectedAgents(selectedAgents.filter((id) => !filtered.some((a) => a.id === id)));
    else setSelectedAgents(Array.from(new Set([...selectedAgents, ...filtered.map((a) => a.id)])));
  };
  const statusPill = (agent: Agent) => (
    <StatusPill tone={agent.isActive ? 'good' : 'neutral'}>{agent.isActive ? t('common.active') : t('common.inactive')}</StatusPill>
  );
  const routerLabel = (agent: Agent) => (agent.router ? agent.router.name : t('agent.notAssigned'));

  if (loading) return <LoadingBlock />;

  return (
    <div className="bg-background relative">
      <div className="relative z-10 space-y-5">
        <PageHeader
          title={t('agent.title')}
          description={t('agent.subtitle')}
          actions={
            <>
              <button type="button" onClick={() => refetchAgents()} className={btnIcon + ' border border-border bg-card'} aria-label="Perbarui data" title="Perbarui data">
                <RefreshCw className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => { resetForm(); setEditingAgent(null); setIsDialogOpen(true); }} className={btnPrimary}>
                <Plus className="h-4 w-4" />
                {t('agent.addAgent')}
              </button>
            </>
          }
        />

        <StatStrip
          className="sm:grid-cols-2 lg:grid-cols-4"
          items={[
            { label: t('common.total'), value: agents.length },
            { label: t('common.active'), value: activeCount, tone: 'good' },
            { label: currentMonthName, value: <span className="text-lg">{formatCurrency(monthTotal)}</span> },
            { label: t('agent.allTime'), value: <span className="text-lg">{formatCurrency(allTimeTotal)}</span> },
          ]}
        />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative sm:max-w-sm sm:flex-1">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, telepon, atau router"
              aria-label="Cari agen"
              className={inputCls + ' pl-9'}
            />
          </div>
          <Segmented
            label="Filter status"
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: 'all', label: 'Semua' },
              { value: 'active', label: t('common.active') },
              { value: 'inactive', label: t('common.inactive') },
            ]}
          />
        </div>

        {selectedAgents.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2" role="status">
            <span className="mr-auto text-sm font-medium text-foreground">{selectedAgents.length} agen dipilih</span>
            <button type="button" onClick={() => setBulkStatusOpen(true)} className={btnSecondary}>Ubah status</button>
            <button type="button" onClick={() => setBulkDeleteOpen(true)} className={btnDanger}>
              <Trash2 className="h-4 w-4" />
              Hapus
            </button>
            <button type="button" onClick={() => setSelectedAgents([])} className={btnGhost}>Batal</button>
          </div>
        )}

        {filtered.length === 0 ? (
          <Panel>
            <EmptyState
              title={agents.length === 0 ? t('agent.noAgentsFound') : 'Tidak ada agen yang cocok'}
              hint={agents.length === 0 ? 'Klik Tambah Agen untuk membuat agen pertama.' : 'Ubah kata kunci atau filter status.'}
            />
          </Panel>
        ) : (
          <>
            {/* Mobile */}
            <ul className="space-y-3 md:hidden">
              {filtered.map((agent) => (
                <li key={agent.id} className="rounded-xl border border-border bg-card">
                  <div className="flex items-start gap-3 p-4 pb-3">
                    <input
                      type="checkbox"
                      checked={selectedAgents.includes(agent.id)}
                      onChange={() => toggleSelectAgent(agent.id)}
                      aria-label={`Pilih ${agent.name}`}
                      className="mt-1 h-4 w-4 shrink-0 rounded border-border"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="truncate text-base font-semibold text-foreground">{agent.name}</h3>
                        {statusPill(agent)}
                      </div>
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">{agent.phone}{agent.email ? `, ${agent.email}` : ''}</p>
                      <p className="truncate text-sm text-muted-foreground">Router: {routerLabel(agent)}</p>
                    </div>
                  </div>
                  <dl className="grid grid-cols-3 gap-px border-y border-border bg-border text-sm">
                    <div className="bg-card px-3 py-2.5">
                      <dt className="text-xs text-muted-foreground">{t('hotspot.stockLabel')}</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums text-foreground">{agent.voucherStock || 0}</dd>
                    </div>
                    <div className="bg-card px-3 py-2.5">
                      <dt className="text-xs text-muted-foreground">{t('agent.balance')}</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums text-foreground">{formatCurrency(agent.balance)}</dd>
                    </div>
                    <div className="bg-card px-3 py-2.5">
                      <dt className="text-xs text-muted-foreground">{currentMonthName}</dt>
                      <dd className="mt-0.5 font-semibold tabular-nums text-foreground">{formatCurrency(agent.stats.currentMonth.total)}</dd>
                      <dd className="text-xs tabular-nums text-muted-foreground">{agent.stats.currentMonth.count} vcr</dd>
                    </div>
                  </dl>
                  <p className="px-4 py-2 text-xs text-muted-foreground">
                    {t('agent.allTime')}: <span className="font-medium tabular-nums text-foreground">{formatCurrency(agent.stats.allTime.total)}</span> ({agent.stats.allTime.count} vcr)
                    {agent.minBalance > 0 && <> &middot; Saldo minimum {formatCurrency(agent.minBalance)}</>}
                  </p>
                  <div className="grid grid-cols-4 gap-1 border-t border-border p-1.5">
                    <button type="button" onClick={() => openBalanceModal(agent)} className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs text-foreground hover:bg-muted">
                      <Wallet className="h-4 w-4" />Saldo
                    </button>
                    <button type="button" onClick={() => handleViewHistory(agent)} className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs text-foreground hover:bg-muted">
                      <Eye className="h-4 w-4" />Riwayat
                    </button>
                    <button type="button" onClick={() => handleEdit(agent)} className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs text-foreground hover:bg-muted">
                      <Pencil className="h-4 w-4" />Edit
                    </button>
                    <button type="button" onClick={() => setDeleteAgentId(agent.id)} className="flex h-12 flex-col items-center justify-center gap-0.5 rounded-lg text-xs text-red-600 hover:bg-red-500/10 dark:text-red-400">
                      <Trash2 className="h-4 w-4" />Hapus
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop */}
            <Panel className="hidden overflow-hidden md:block">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                      <th className="w-10 px-4 py-3">
                        <input type="checkbox" checked={allVisibleSelected} onChange={toggleSelectVisible} aria-label="Pilih semua agen yang tampil" className="h-4 w-4 rounded border-border" />
                      </th>
                      <th className="px-3 py-3">Agen</th>
                      <th className="px-3 py-3">{t('agent.router')}</th>
                      <th className="px-3 py-3 text-right">{t('hotspot.stockLabel')}</th>
                      <th className="px-3 py-3 text-right">{t('agent.balance')}</th>
                      <th className="px-3 py-3 text-right">{currentMonthName}</th>
                      <th className="hidden px-3 py-3 text-right xl:table-cell">{t('agent.allTime')}</th>
                      <th className="hidden px-3 py-3 lg:table-cell">{t('hotspot.lastLoginLabel')}</th>
                      <th className="px-3 py-3">{t('common.status')}</th>
                      <th className="px-3 py-3 text-right"><span className="sr-only">{t('common.actions')}</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filtered.map((agent) => (
                      <tr key={agent.id} className="hover:bg-muted/40">
                        <td className="px-4 py-3">
                          <input type="checkbox" checked={selectedAgents.includes(agent.id)} onChange={() => toggleSelectAgent(agent.id)} aria-label={`Pilih ${agent.name}`} className="h-4 w-4 rounded border-border" />
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-foreground">{agent.name}</div>
                          <div className="text-xs text-muted-foreground">{agent.phone}{agent.email ? `, ${agent.email}` : ''}</div>
                        </td>
                        <td className="px-3 py-3">
                          {agent.router ? (
                            <>
                              <div className="text-foreground">{agent.router.name}</div>
                              <div className="text-xs text-muted-foreground">{agent.router.nasname}</div>
                            </>
                          ) : (
                            <span className="text-muted-foreground">{t('agent.notAssigned')}</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">{agent.voucherStock || 0}</td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          <div className="font-medium text-foreground">{formatCurrency(agent.balance)}</div>
                          {agent.minBalance > 0 && <div className="text-xs text-muted-foreground">Min {formatCurrency(agent.minBalance)}</div>}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums">
                          <div className="text-foreground">{formatCurrency(agent.stats.currentMonth.total)}</div>
                          <div className="text-xs text-muted-foreground">{agent.stats.currentMonth.count} vcr</div>
                        </td>
                        <td className="hidden px-3 py-3 text-right tabular-nums xl:table-cell">
                          <div className="text-foreground">{formatCurrency(agent.stats.allTime.total)}</div>
                          <div className="text-xs text-muted-foreground">{agent.stats.allTime.count} vcr</div>
                        </td>
                        <td className="hidden px-3 py-3 text-muted-foreground lg:table-cell">
                          {agent.lastLogin ? formatDate(agent.lastLogin) : t('hotspot.notLoggedIn')}
                        </td>
                        <td className="px-3 py-3">{statusPill(agent)}</td>
                        <td className="px-3 py-3">
                          <div className="flex justify-end">
                            <button type="button" onClick={() => openBalanceModal(agent)} className={btnIcon} aria-label={`Sesuaikan saldo ${agent.name}`} title="Sesuaikan saldo"><Wallet className="h-4 w-4" /></button>
                            <button type="button" onClick={() => handleViewHistory(agent)} className={btnIcon} aria-label={`Riwayat ${agent.name}`} title="Riwayat"><Eye className="h-4 w-4" /></button>
                            <button type="button" onClick={() => handleEdit(agent)} className={btnIcon} aria-label={`Edit ${agent.name}`} title="Edit"><Pencil className="h-4 w-4" /></button>
                            <button type="button" onClick={() => setDeleteAgentId(agent.id)} className={btnIcon + ' hover:text-red-600!'} aria-label={`Hapus ${agent.name}`} title="Hapus"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}

        {/* Add/Edit Dialog */}
        <SimpleModal isOpen={isDialogOpen} onClose={() => { setIsDialogOpen(false); setEditingAgent(null); resetForm(); }} size="sm">
          <ModalHeader>
            <ModalTitle>{editingAgent ? t('agent.editAgent') : t('agent.addAgent')}</ModalTitle>
          </ModalHeader>
          <form onSubmit={handleSubmit}>
            <ModalBody className="space-y-4">
              <div>
                <ModalLabel required>{t('common.name')}</ModalLabel>
                <ModalInput type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder={t('agent.agentName')} required />
              </div>
              <div>
                <ModalLabel required>{t('common.phone')}</ModalLabel>
                <ModalInput type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="08123456789" required />
              </div>
              <div>
                <ModalLabel>{t('common.email')}</ModalLabel>
                <ModalInput type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="agent@example.com" />
              </div>
              <div>
                <ModalLabel>{t('common.address')}</ModalLabel>
                <ModalTextarea value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} placeholder={t('common.address')} rows={2} />
              </div>
              <div>
                <ModalLabel>{t('agent.router')}/NAS</ModalLabel>
                <ModalSelect value={formData.routerId} onChange={(e) => setFormData({ ...formData, routerId: e.target.value })}>
                  <option value="" className="dark:bg-card">{t('agent.noRouter')}</option>
                  {routers.map((router) => (<option key={router.id} value={router.id} className="dark:bg-card">{router.name} ({router.nasname})</option>))}
                </ModalSelect>
              </div>
              {editingAgent && (
                <div>
                  <ModalLabel>{t('common.status')}</ModalLabel>
                  <ModalSelect value={formData.isActive ? 'active' : 'inactive'} onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'active' })}>
                    <option value="active" className="dark:bg-card">{t('common.active')}</option>
                    <option value="inactive" className="dark:bg-card">{t('common.inactive')}</option>
                  </ModalSelect>
                </div>
              )}
            </ModalBody>
            <ModalFooter>
              <ModalButton type="button" variant="secondary" onClick={() => { setIsDialogOpen(false); setEditingAgent(null); resetForm(); }}>{t('common.cancel')}</ModalButton>
              <ModalButton type="submit" variant="primary">{editingAgent ? t('common.update') : t('common.create')}</ModalButton>
            </ModalFooter>
          </form>
        </SimpleModal>

        {/* Delete Confirmation */}
        <SimpleModal isOpen={!!deleteAgentId} onClose={() => setDeleteAgentId(null)} size="sm">
          <ModalBody className="text-center py-6">
            <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/50">
              <Trash2 className="w-7 h-7 text-cyber-pink" />
            </div>
            <h2 className="text-base font-bold text-foreground mb-2">{t('agent.deleteAgent')}</h2>
            <p className="text-xs text-muted-foreground">{t('agent.deleteConfirm')}</p>
          </ModalBody>
          <ModalFooter className="justify-center">
            <ModalButton variant="secondary" onClick={() => setDeleteAgentId(null)}>{t('common.cancel')}</ModalButton>
            <ModalButton variant="danger" onClick={handleDelete}>{t('common.delete')}</ModalButton>
          </ModalFooter>
        </SimpleModal>

        {/* Balance Modal */}
        <SimpleModal isOpen={balanceModalOpen && !!selectedAgentForBalance} onClose={() => { setBalanceModalOpen(false); setSelectedAgentForBalance(null); }} size="sm">
          <ModalHeader>
            <ModalTitle>{t('agent.adjustBalance')}</ModalTitle>
            <ModalDescription>{selectedAgentForBalance?.name}</ModalDescription>
          </ModalHeader>
          <ModalBody className="space-y-4">
            <div className="bg-primary/10 rounded-lg p-3 border border-border">
              <p className="text-[11px] text-muted-foreground">{t('agent.currentBalance')}</p>
              <p className="text-lg font-bold text-brand-500">{selectedAgentForBalance && formatCurrency(selectedAgentForBalance.balance)}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="button" onClick={() => setBalanceType('add')} className={`px-3 py-2 rounded-lg border-2 text-xs font-medium transition ${balanceType === 'add' ? 'border-green-500 bg-green-500/10 text-green-500 ' : 'border-border hover:border-green-500/50'}`}>
                <DollarSign className="w-3.5 h-3.5 mx-auto mb-0.5" /> {t('agent.addBalance')}
              </button>
              <button type="button" onClick={() => setBalanceType('subtract')} className={`px-3 py-2 rounded-lg border-2 text-xs font-medium transition ${balanceType === 'subtract' ? 'border-red-500 bg-red-500/10 text-cyber-pink ' : 'border-border hover:border-red-500/50'}`}>
                <DollarSign className="w-3.5 h-3.5 mx-auto mb-0.5" /> {t('agent.subtractBalance')}
              </button>
            </div>
            <div>
              <ModalLabel required>{t('common.amount')}</ModalLabel>
              <ModalInput type="number" value={balanceAmount} onChange={(e) => setBalanceAmount(e.target.value)} placeholder="0" min={0} step={1000} />
            </div>
            <div>
              <ModalLabel>{t('common.note')}</ModalLabel>
              <ModalTextarea value={balanceNote} onChange={(e) => setBalanceNote(e.target.value)} placeholder={t('common.optional')} rows={2} />
            </div>
            {balanceAmount && selectedAgentForBalance && !isNaN(parseInt(balanceAmount)) && (
              <div className="bg-muted/50 dark:bg-card rounded-lg p-2 text-xs border border-border">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t('agent.newBalance')}:</span>
                  <span className="font-bold text-brand-500">{formatCurrency(balanceType === 'add' ? selectedAgentForBalance.balance + parseInt(balanceAmount) : selectedAgentForBalance.balance - parseInt(balanceAmount))}</span>
                </div>
              </div>
            )}
          </ModalBody>
          <ModalFooter>
            <ModalButton variant="secondary" onClick={() => { setBalanceModalOpen(false); setSelectedAgentForBalance(null); }}>{t('common.cancel')}</ModalButton>
            <ModalButton variant={balanceType === 'add' ? 'success' : 'danger'} onClick={handleBalanceAdjust}>{balanceType === 'add' ? t('agent.addBalance') : t('agent.subtractBalance')}</ModalButton>
          </ModalFooter>
        </SimpleModal>

        {/* History Modal */}
        <SimpleModal isOpen={historyModalOpen && !!selectedAgent} onClose={() => { setHistoryModalOpen(false); setSelectedAgent(null); setSelectedMonthDetail(null); setMonthlyHistory([]); }} size="lg">
          <ModalHeader>
            <ModalTitle>{selectedAgent?.name}</ModalTitle>
            <ModalDescription>{t('agent.salesHistory')}</ModalDescription>
          </ModalHeader>
          <ModalBody className="max-h-[60vh] overflow-y-auto">
            {loadingHistory ? (
              <div className="flex items-center justify-center h-24">
                <RefreshCw className="w-4 h-4 animate-spin text-brand-500" />
              </div>
            ) : selectedMonthDetail ? (
              <div className="space-y-3">
                <button onClick={() => setSelectedMonthDetail(null)} className="text-xs text-brand-500 hover:underline">
                  ← {t('common.back')}
                </button>
                <div className="bg-brand-500/10 rounded-lg p-3 border border-brand-500/30">
                  <p className="text-xs font-semibold text-foreground">
                    {formatWIB(new Date(selectedMonthDetail.year, selectedMonthDetail.month), 'MMMM yyyy')}
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                    <div>
                      <p className="text-[11px] text-muted-foreground">{t('agent.totalSales')}</p>
                      <p className="text-sm font-bold text-green-500">{formatCurrency(selectedMonthDetail.total)}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-muted-foreground">{t('agent.vouchers')}</p>
                      <p className="text-sm font-bold text-foreground">{selectedMonthDetail.count}</p>
                    </div>
                  </div>
                </div>
                <div className="space-y-2">
                  {selectedMonthDetail.sales.map((sale) => (
                    <div key={sale.id} className="border border-border rounded-lg p-2 hover:bg-primary/10 transition-colors">
                      <div className="flex justify-between items-start">
                        <div>
                          <p className="font-medium text-xs text-foreground">{sale.voucherCode}</p>
                          <p className="text-[11px] text-muted-foreground">{sale.profileName}</p>
                          <p className="text-[11px] text-muted-foreground/40 mt-0.5">{formatDate(sale.createdAt)}</p>
                        </div>
                        <p className="font-semibold text-xs text-green-500">{formatCurrency(sale.amount)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {monthlyHistory.length === 0 ? (
                  <p className="text-center text-muted-foreground text-xs py-6">{t('agent.noHistory')}</p>
                ) : (
                  monthlyHistory.map((month) => (
                    <button
                      key={`${month.year}-${month.month}`}
                      onClick={() => handleViewMonthDetail(month.year, month.month - 1)}
                      className="w-full border border-border rounded-lg p-3 hover:bg-primary/10 text-left transition-colors"
                    >
                      <div className="flex justify-between items-center">
                        <div>
                          <p className="font-medium text-xs text-foreground">{month.monthName}</p>
                          <p className="text-[11px] text-muted-foreground">{month.count} vouchers</p>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-xs text-green-500">{formatCurrency(month.total)}</p>
                          <Eye className="w-3 h-3 text-muted-foreground/40 ml-auto mt-0.5" />
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            )}
          </ModalBody>
          <ModalFooter>
            <ModalButton type="button" variant="secondary" onClick={() => { setHistoryModalOpen(false); setSelectedAgent(null); setSelectedMonthDetail(null); setMonthlyHistory([]); }}>{t('common.close')}</ModalButton>
          </ModalFooter>
        </SimpleModal>

        {/* Bulk Delete Modal */}
        <SimpleModal isOpen={bulkDeleteOpen} onClose={() => setBulkDeleteOpen(false)} size="sm">
          <ModalBody className="text-center py-6">
            <div className="w-14 h-14 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/50">
              <Trash2 className="w-7 h-7 text-cyber-pink" />
            </div>
            <h2 className="text-base font-bold text-foreground mb-2">{t('hotspot.deleteMultipleAgents')}</h2>
            <p className="text-xs text-muted-foreground">{t('hotspot.deleteAgentsBtn', { count: selectedAgents.length })}</p>
          </ModalBody>
          <ModalFooter className="justify-center">
            <ModalButton variant="secondary" onClick={() => setBulkDeleteOpen(false)}>{t('common.cancel')}</ModalButton>
            <ModalButton variant="danger" onClick={handleBulkDelete}>{t('hotspot.deleteAgentsBtn', { count: selectedAgents.length })}</ModalButton>
          </ModalFooter>
        </SimpleModal>

        {/* Bulk Status Change Modal */}
        <SimpleModal isOpen={bulkStatusOpen} onClose={() => setBulkStatusOpen(false)} size="sm">
          <ModalHeader>
            <ModalTitle>{t('hotspot.changeAgentStatus')}</ModalTitle>
            <ModalDescription>{t('hotspot.setStatusForAgents', { count: selectedAgents.length })}</ModalDescription>
          </ModalHeader>
          <ModalBody>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button type="button" onClick={() => setBulkStatusValue(true)} className={`px-3 py-3 rounded-lg border-2 text-xs font-medium transition ${bulkStatusValue ? 'border-green-500 bg-green-500/10 text-green-500 ' : 'border-border hover:border-green-500/50 text-foreground'}`}>
                ✓ {t('common.active')}
              </button>
              <button type="button" onClick={() => setBulkStatusValue(false)} className={`px-3 py-3 rounded-lg border-2 text-xs font-medium transition ${!bulkStatusValue ? 'border-red-500 bg-red-500/10 text-cyber-pink ' : 'border-border hover:border-red-500/50 text-foreground'}`}>
                ✗ {t('common.inactive')}
              </button>
            </div>
          </ModalBody>
          <ModalFooter>
            <ModalButton variant="secondary" onClick={() => setBulkStatusOpen(false)}>{t('common.cancel')}</ModalButton>
            <ModalButton variant={bulkStatusValue ? 'success' : 'danger'} onClick={handleBulkStatusChange}>{t('hotspot.updateStatus')}</ModalButton>
          </ModalFooter>
        </SimpleModal>
      </div>
    </div>
  );
}
