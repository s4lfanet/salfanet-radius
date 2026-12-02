'use client';

import { useState } from 'react';
import { showSuccess, showError, showConfirm } from '@/lib/sweetalert';
import { useTranslation } from '@/hooks/useTranslation';
import { Plus, Pencil, Trash2, Server, MapPin, Map, RefreshCcw, Activity, Box, Users, HardDrive, Link as LinkIcon, PencilLine, Unlink } from 'lucide-react';
import MapPicker from '@/components/MapPicker';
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
} from '@/components/cyberpunk';
import { useApiQuery, useApiMutation, buildQueryKey } from '@/lib/api/hooks';
import { apiAdmin } from '@/lib/api';
import AssignCustomerDialog from '@/components/network/AssignCustomerDialog';
import EditAssignmentDialog from '@/components/network/EditAssignmentDialog';
import SplicePointsSection from '@/components/network/SplicePointsSection';
import SplitterSection, { SplitterConfig } from '@/components/network/SplitterSection';

interface ODP {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  status: string;
  followRoad: boolean;
  odcId: string | null;
  oltId: string;
  ponPort: number;
  portCount: number;
  splitterRatio?: string | null;
  splitterType?: string | null;
  splitterDiagram?: SplitterConfig | null;
  parentOdpId: string | null;
  createdAt: string;
  olt: {
    name: string;
    ipAddress: string;
  };
  odc: {
    name: string;
  } | null;
  parentOdp: {
    name: string;
  } | null;
  _count: {
    childOdps: number;
    customers?: number;
  };
}

interface OLT {
  id: string;
  name: string;
  ipAddress: string;
}

interface ODC {
  id: string;
  name: string;
  oltId: string;
}

interface AssignmentRow {
  id: string;
  customerId: string;
  odpId: string;
  portNumber: number;
  notes?: string;
  customer: { id: string; name: string; username: string };
  odp: { id: string; name: string; portCount: number };
}

export default function ODPsPage() {
  const { t } = useTranslation();
  const odpsQuery = useApiQuery<{ odps?: ODP[] }>('/api/network/odps');
  const oltsQuery = useApiQuery<{ olts?: OLT[] }>('/api/network/olts');
  const odcsQuery = useApiQuery<{ odcs?: ODC[] }>('/api/network/odcs');
  const odps = odpsQuery.data?.odps || [];
  const olts = oltsQuery.data?.olts || [];
  const odcs = odcsQuery.data?.odcs || [];
  const loading = odpsQuery.isLoading || oltsQuery.isLoading || odcsQuery.isLoading;
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOdp, setEditingOdp] = useState<ODP | null>(null);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [assignmentsOdp, setAssignmentsOdp] = useState<ODP | null>(null);
  const [assignments, setAssignments] = useState<AssignmentRow[]>([]);
  const [loadingAssignments, setLoadingAssignments] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<AssignmentRow | null>(null);
  const [fiberDetailOdp, setFiberDetailOdp] = useState<ODP | null>(null);
  const [filterOlt, setFilterOlt] = useState('');
  const [filterOdc, setFilterOdc] = useState('');
  const [connectionType, setConnectionType] = useState<'odc' | 'odp'>('odc');

  const [formData, setFormData] = useState({
    name: '',
    latitude: '',
    longitude: '',
    oltId: '',
    ponPort: '',
    portCount: '8',
    odcId: '',
    parentOdpId: '',
    status: 'active',
    followRoad: false,
  });

  // Mutations: create / update / delete
  const createMutation = useApiMutation<{ success?: boolean; error?: string }>('/api/network/odps', {
    method: 'POST',
    invalidateQueries: [buildQueryKey('/api/network/odps')],
  });
  const updateMutation = useApiMutation<{ success?: boolean; error?: string }>('/api/network/odps', {
    method: 'PUT',
    invalidateQueries: [buildQueryKey('/api/network/odps')],
  });
  const deleteMutation = useApiMutation<{ success?: boolean; error?: string }>('/api/network/odps', {
    method: 'DELETE',
    invalidateQueries: [buildQueryKey('/api/network/odps')],
  });

  const resetForm = () => {
    setFormData({
      name: '',
      latitude: '',
      longitude: '',
      oltId: '',
      ponPort: '',
      portCount: '8',
      odcId: '',
      parentOdpId: '',
      status: 'active',
      followRoad: false,
    });
    setConnectionType('odc');
  };

  const handleEdit = (odp: ODP) => {
    setEditingOdp(odp);
    setFormData({
      name: odp.name,
      latitude: odp.latitude.toString(),
      longitude: odp.longitude.toString(),
      oltId: odp.oltId,
      ponPort: odp.ponPort.toString(),
      portCount: odp.portCount.toString(),
      odcId: odp.odcId || '',
      parentOdpId: odp.parentOdpId || '',
      status: odp.status,
      followRoad: odp.followRoad,
    });
    setConnectionType(odp.parentOdpId ? 'odp' : 'odc');
    setIsDialogOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        odcId: connectionType === 'odc' ? formData.odcId : null,
        parentOdpId: connectionType === 'odp' ? formData.parentOdpId : null,
        ...(editingOdp && { id: editingOdp.id }),
      };

      const mutation = editingOdp ? updateMutation : createMutation;
      const result = await mutation.mutateAsync(payload);

      if (result.success) {
        await showSuccess(editingOdp ? 'ODP updated!' : 'ODP created!');
        setIsDialogOpen(false);
        setEditingOdp(null);
        resetForm();
      } else {
        await showError(result.error || t('common.failedSaveOdp'));
      }
    } catch (error: unknown) {
      console.error('Submit error:', error);
      await showError((error instanceof Error ? error.message : String(error)) || t('common.failedSaveOdp'));
    }
  };

  const handleDelete = async (odp: ODP) => {
    const confirmed = await showConfirm(
      'Delete ODP',
      `Hapus "${odp.name}"? ODP yang masih punya ODP anak atau pelanggan terpasang tidak bisa dihapus.`
    );
    if (!confirmed) return;

    try {
      const result = await deleteMutation.mutateAsync({ id: odp.id });

      if (result.success) {
        await showSuccess(t('common.odpDeleted'));
      } else {
        await showError(result.error || t('common.failedDeleteOdp'));
      }
    } catch (error: unknown) {
      await showError((error instanceof Error ? error.message : String(error)) || t('common.failedDeleteOdp'));
    }
  };

  const openAssignments = async (odp: ODP) => {
    setAssignmentsOdp(odp);
    setLoadingAssignments(true);
    try {
      const all = await apiAdmin<AssignmentRow[]>('/api/network/customers/assign');
      setAssignments(all.filter(a => a.odpId === odp.id));
    } catch (error: unknown) {
      showError((error instanceof Error ? error.message : String(error)) || 'Gagal memuat penempatan pelanggan');
      setAssignments([]);
    } finally {
      setLoadingAssignments(false);
    }
  };

  const removeAssignment = async (row: AssignmentRow) => {
    const ok = await showConfirm(`Lepas ${row.customer.name} dari ${row.odp.name} (port ${row.portNumber})?`);
    if (!ok) return;
    try {
      await apiAdmin(`/api/network/customers/assign?id=${row.id}`, { method: 'DELETE' });
      showSuccess('Penempatan dilepas');
      if (assignmentsOdp) openAssignments(assignmentsOdp);
    } catch (error: unknown) {
      showError((error instanceof Error ? error.message : String(error)) || 'Gagal melepas penempatan');
    }
  };

  const filteredOdps = odps.filter(odp => {
    if (filterOlt && odp.oltId !== filterOlt) return false;
    if (filterOdc && odp.odcId !== filterOdc) return false;
    return true;
  });

  // Filter ODCs by selected OLT
  const filteredOdcs = formData.oltId
    ? odcs.filter(odc => odc.oltId === formData.oltId)
    : odcs;

  // Filter parent ODPs by selected OLT
  const filteredParentOdps = formData.oltId
    ? odps.filter(odp => odp.oltId === formData.oltId && odp.id !== editingOdp?.id)
    : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/4 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-primary/10 rounded-full blur-3xl animate-pulse"></div>
          <div className="absolute bottom-1/4 right-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-brand-500/20 rounded-full blur-3xl animate-pulse delay-1000"></div>
        </div>
        <RefreshCcw className="h-12 w-12 animate-spin text-brand-500 dark:text-brand-500 dark:drop- relative z-10" />
      </div>
    );
  }

  return (
    <div className="bg-background relative">
      {/* Neon Cyberpunk Background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 left-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-primary/10 rounded-full blur-3xl"></div>
        <div className="absolute top-1/3 right-1/4 w-48 h-48 sm:w-96 sm:h-96 bg-brand-500/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 left-1/2 w-48 h-48 sm:w-96 sm:h-96 bg-pink-500/20 rounded-full blur-3xl"></div>
        <div className="hidden dark:block absolute inset-0 bg-[linear-gradient(rgba(139,92,246,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(139,92,246,0.03)_1px,transparent_1px)] bg-[size:50px_50px]"></div>
      </div>
      <div className="relative z-10 space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-foreground dark:text-transparent dark:bg-clip-text dark:bg-gradient-to-r dark:from-brand-500 dark:via-white dark:to-pink-500 dark:drop- flex items-center gap-3">
              <Box className="h-6 w-6 text-brand-500 drop-" />
              ODP Management
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground mt-2">
              Manage Optical Distribution Points (ODP) for FTTH network
            </p>
          </div>
          <button
            onClick={() => setShowAssignDialog(true)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors"
          >
            <Users className="h-4 w-4" />
            Tempatkan Pelanggan
          </button>
          <button
            onClick={() => { resetForm(); setEditingOdp(null); setIsDialogOpen(true); }}
            className="inline-flex items-center px-4 py-2.5 text-sm font-bold bg-brand-500 text-black rounded-lg hover:bg-brand-500/90 transition  uppercase tracking-wide"
          >
            <Plus className="h-4 w-4 mr-2" />
            {t('network.addOdp')}
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3">
          <div className="bg-card rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground uppercase">{t('network.totalOdps')}</p>
                <p className="text-base font-bold text-primary">{odps.length}</p>
              </div>
              <Box className="h-5 w-5 text-primary" />
            </div>
          </div>
          <div className="bg-card rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground uppercase">{t('network.active')}</p>
                <p className="text-base font-bold text-success">
                  {odps.filter(o => o.status === 'active').length}
                </p>
              </div>
              <Activity className="h-5 w-5 text-success" />
            </div>
          </div>
          <div className="bg-card rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground uppercase">{t('network.totalPorts')}</p>
                <p className="text-base font-bold text-accent">
                  {odps.reduce((sum, o) => sum + o.portCount, 0)}
                </p>
              </div>
              <LinkIcon className="h-5 w-5 text-accent" />
            </div>
          </div>
          <div className="bg-card rounded-lg border border-border p-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[11px] text-muted-foreground uppercase">{t('network.withChildren')}</p>
                <p className="text-base font-bold text-orange-600">
                  {odps.filter(o => (o._count?.childOdps || 0) > 0).length}
                </p>
              </div>
              <Users className="h-5 w-5 text-orange-600" />
            </div>
          </div>
        </div>

        {/* Filter */}
        <div className="bg-card rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-medium text-muted-foreground">OLT:</label>
              <select
                value={filterOlt}
                onChange={(e) => { setFilterOlt(e.target.value); setFilterOdc(''); }}
                className="px-2 py-1 text-xs border dark:border-gray-700 rounded dark:bg-input"
              >
                <option value="">{t('network.allOlts')}</option>
                {olts.map(olt => (
                  <option key={olt.id} value={olt.id}>{olt.name}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-[11px] font-medium text-muted-foreground">ODC:</label>
              <select
                value={filterOdc}
                onChange={(e) => setFilterOdc(e.target.value)}
                className="px-2 py-1 text-xs border dark:border-gray-700 rounded dark:bg-input"
              >
                <option value="">{t('network.allOdcs')}</option>
                {(filterOlt ? odcs.filter(o => o.oltId === filterOlt) : odcs).map(odc => (
                  <option key={odc.id} value={odc.id}>{odc.name}</option>
                ))}
              </select>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Showing {filteredOdps.length} of {odps.length} ODPs
            </span>
            {(filterOlt || filterOdc) && (
              <button
                onClick={() => { setFilterOlt(''); setFilterOdc(''); }}
                className="text-[11px] text-primary hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="block md:hidden space-y-3">
          {filteredOdps.length === 0 ? (
            <div className="bg-card rounded-xl border border-border p-4 text-center text-muted-foreground text-xs">
              No ODPs found. Click &quot;Add ODP&quot; to create one.
            </div>
          ) : (
            filteredOdps.map((odp) => (
              <div key={odp.id} className="bg-card rounded-xl border border-border p-3">
                <div className="flex items-center justify-between mb-2 min-w-0">
                  <div className="flex items-center gap-2">
                    <Box className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">{odp.name}</span>
                    {(odp._count?.childOdps || 0) > 0 && (
                      <span className="px-1 py-0.5 text-[11px] bg-orange-100 text-orange-700 rounded">
                        {odp._count.childOdps} anak
                      </span>
                    )}
                    {(odp._count?.customers || 0) > 0 && (
                      <span className="px-1 py-0.5 text-[11px] bg-blue-100 text-blue-700 rounded">
                        {odp._count.customers} pelanggan
                      </span>
                    )}
                  </div>
                  <span
                    className={`px-1.5 py-0.5 text-[11px] rounded font-medium ${odp.status === 'active'
                      ? 'bg-success/10 text-success'
                      : 'bg-destructive/10 text-destructive'
                    }`}
                  >
                    {odp.status}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs mb-2">
                  <div>
                    <span className="text-muted-foreground text-[11px]">Connection</span>
                    <div className="space-y-0.5 mt-0.5">
                      <div className="flex items-center gap-1">
                        <Server className="h-3 w-3 text-primary" />
                        <span className="text-[11px]">{odp.olt?.name}</span>
                      </div>
                      {odp.odc && (
                        <div className="flex items-center gap-1">
                          <HardDrive className="h-3 w-3 text-orange-600" />
                          <span className="text-[11px] text-muted-foreground">{odp.odc.name}</span>
                        </div>
                      )}
                      {odp.parentOdp && (
                        <div className="flex items-center gap-1">
                          <Box className="h-3 w-3 text-primary" />
                          <span className="text-[11px] text-muted-foreground">{odp.parentOdp.name}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-[11px]">PON Port</span>
                    <p className="mt-0.5">
                      <span className="px-1.5 py-0.5 bg-muted rounded text-[11px] font-mono">
                        PON {odp.ponPort}
                      </span>
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-[11px]">Ports</span>
                    <p className="mt-0.5">
                      <span className="px-1.5 py-0.5 text-[11px] bg-primary/20 text-primary rounded">
                        {odp.portCount} ports
                      </span>
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground text-[11px]">Location</span>
                    <a
                      href={`https://www.google.com/maps?q=${odp.latitude},${odp.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-primary hover:underline text-[11px] mt-0.5"
                    >
                      <MapPin className="h-3 w-3" />
                      View
                    </a>
                  </div>
                </div>
                <div className="flex justify-end gap-1 border-t border-border pt-2">
                  <button
                    onClick={() => setFiberDetailOdp(odp)}
                    className="p-2 text-muted-foreground hover:bg-muted rounded"
                    title="Splice & splitter ODP ini"
                  >
                    <Activity className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => openAssignments(odp)}
                    className="p-2 text-muted-foreground hover:bg-muted rounded"
                    title="Pelanggan pada ODP ini"
                  >
                    <Users className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleEdit(odp)}
                    className="p-2 text-muted-foreground hover:bg-muted rounded"
                    title="Edit ODP"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(odp)}
                    className="p-2 text-destructive hover:bg-destructive/10 rounded"
                    title="Hapus ODP"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Table */}
        <div className="hidden md:block bg-card rounded-lg border border-border overflow-hidden">
          <div className="px-3 py-2 border-b border-border">
            <span className="text-xs font-medium">ODP List</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted">
                <tr>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">Name</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">Connection</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase hidden sm:table-cell">PON</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase hidden md:table-cell">Location</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">Ports</th>
                  <th className="px-3 py-2 text-left text-[11px] font-medium text-muted-foreground uppercase">Status</th>
                  <th className="px-3 py-2 text-right text-[11px] font-medium text-muted-foreground uppercase"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredOdps.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-8 text-center text-muted-foreground text-xs">
                      No ODPs found. Click "Add ODP" to create one.
                    </td>
                  </tr>
                ) : (
                  filteredOdps.map((odp) => (
                    <tr key={odp.id} className="hover:bg-muted">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-2">
                          <Box className="h-4 w-4 text-primary" />
                          <div>
                            <span className="text-xs font-medium">{odp.name}</span>
                            {(odp._count?.childOdps || 0) > 0 && (
                              <span className="ml-1 px-1 py-0.5 text-[11px] bg-orange-100 text-orange-700 rounded">
                                {odp._count.childOdps} anak
                              </span>
                            )}
                            {(odp._count?.customers || 0) > 0 && (
                              <span className="ml-1 px-1 py-0.5 text-[11px] bg-blue-100 text-blue-700 rounded">
                                {odp._count.customers} pelanggan
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1">
                            <Server className="h-3 w-3 text-primary" />
                            <span className="text-[11px]">{odp.olt?.name}</span>
                          </div>
                          {odp.odc && (
                            <div className="flex items-center gap-1">
                              <HardDrive className="h-3 w-3 text-orange-600" />
                              <span className="text-[11px] text-muted-foreground">{odp.odc.name}</span>
                            </div>
                          )}
                          {odp.parentOdp && (
                            <div className="flex items-center gap-1">
                              <Box className="h-3 w-3 text-primary" />
                              <span className="text-[11px] text-muted-foreground">{odp.parentOdp.name}</span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-xs hidden sm:table-cell">
                        <span className="px-1.5 py-0.5 bg-muted rounded text-[11px] font-mono">
                          PON {odp.ponPort}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-xs text-muted-foreground hidden md:table-cell">
                        <a
                          href={`https://www.google.com/maps?q=${odp.latitude},${odp.longitude}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-primary hover:underline"
                        >
                          <MapPin className="h-3 w-3" />
                          View
                        </a>
                      </td>
                      <td className="px-3 py-2">
                        <span className="px-1.5 py-0.5 text-[11px] bg-primary/20 text-primary rounded">
                          {odp.portCount} ports
                        </span>
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`px-1.5 py-0.5 text-[11px] rounded font-medium ${odp.status === 'active'
                              ? 'bg-success/10 text-success'
                              : 'bg-destructive/10 text-destructive'
                            }`}
                        >
                          {odp.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="flex justify-end gap-1">
                          <button
                            onClick={() => setFiberDetailOdp(odp)}
                            className="p-1 text-muted-foreground hover:bg-muted rounded"
                            title="Splice & splitter ODP ini"
                          >
                            <Activity className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => openAssignments(odp)}
                            className="p-1 text-muted-foreground hover:bg-muted rounded"
                            title="Pelanggan pada ODP ini"
                          >
                            <Users className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => handleEdit(odp)}
                            className="p-1 text-muted-foreground hover:bg-muted rounded"
                            title="Edit ODP"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                          <button
                            onClick={() => handleDelete(odp)}
                            className="p-1 text-destructive hover:bg-destructive/10 rounded"
                            title="Hapus ODP"
                          >
                            <Trash2 className="h-3 w-3" />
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
        <SimpleModal isOpen={isDialogOpen} onClose={() => { setIsDialogOpen(false); setEditingOdp(null); resetForm(); }} size="lg">
          <ModalHeader>
            <ModalTitle>{editingOdp ? t('network.editOdp') : t('network.addOdp')}</ModalTitle>
            <ModalDescription>{t('network.configureOdp')}</ModalDescription>
          </ModalHeader>
          <form onSubmit={handleSubmit}>
            <ModalBody className="space-y-4">
              <div>
                <ModalLabel required>{t('common.name')}</ModalLabel>
                <ModalInput type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required placeholder={t('network.odpNamePlaceholder')} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <ModalLabel required>{t('olt.title')}</ModalLabel>
                  <ModalSelect value={formData.oltId} onChange={(e) => setFormData({ ...formData, oltId: e.target.value, odcId: '', parentOdpId: '' })} required>
                    <option value="" className="dark:bg-card">{t('network.selectOlt')}</option>
                    {olts.map(olt => (<option key={olt.id} value={olt.id} className="dark:bg-card">{olt.name}</option>))}
                  </ModalSelect>
                </div>
                <div>
                  <ModalLabel required>{t('network.ponPort')}</ModalLabel>
                  <ModalInput type="number" value={formData.ponPort} onChange={(e) => setFormData({ ...formData, ponPort: e.target.value })} required min={1} placeholder={t('network.ponPortPlaceholder')} />
                </div>
              </div>
              <div>
                <ModalLabel required>{t('network.connectTo')}</ModalLabel>
                <div className="flex gap-2 mb-2">
                  <button type="button" onClick={() => setConnectionType('odc')} className={`flex-1 px-2 py-1.5 text-xs rounded-lg border transition ${connectionType === 'odc' ? 'bg-warn-orange/20 border-warn-orange text-warn-orange ' : 'border-border hover:border-border'}`}>
                    <HardDrive className="h-3 w-3 inline mr-1" /> {t('network.odcCabinet')}
                  </button>
                  <button type="button" onClick={() => setConnectionType('odp')} className={`flex-1 px-2 py-1.5 text-xs rounded-lg border transition ${connectionType === 'odp' ? 'bg-brand-500/20 border-brand-500 text-brand-500 ' : 'border-border hover:border-border'}`}>
                    <Box className="h-3 w-3 inline mr-1" /> {t('network.parentOdp')}
                  </button>
                </div>
                {connectionType === 'odc' ? (
                  <ModalSelect value={formData.odcId} onChange={(e) => setFormData({ ...formData, odcId: e.target.value })} required={connectionType === 'odc'}>
                    <option value="" className="dark:bg-card">{t('network.selectOdc')}</option>
                    {filteredOdcs.map(odc => (<option key={odc.id} value={odc.id} className="dark:bg-card">{odc.name}</option>))}
                  </ModalSelect>
                ) : (
                  <ModalSelect value={formData.parentOdpId} onChange={(e) => setFormData({ ...formData, parentOdpId: e.target.value })} required={connectionType === 'odp'}>
                    <option value="" className="dark:bg-card">{t('network.selectParentOdp')}</option>
                    {filteredParentOdps.map(odp => (<option key={odp.id} value={odp.id} className="dark:bg-card">{odp.name}</option>))}
                  </ModalSelect>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <ModalLabel>{t('network.portCount')}</ModalLabel>
                  <ModalInput type="number" value={formData.portCount} onChange={(e) => setFormData({ ...formData, portCount: e.target.value })} min={1} placeholder={t('network.portCountPlaceholder')} />
                </div>
                <div>
                  <ModalLabel>{t('common.status')}</ModalLabel>
                  <ModalSelect value={formData.status} onChange={(e) => setFormData({ ...formData, status: e.target.value })}>
                    <option value="active" className="dark:bg-card">{t('network.active')}</option>
                    <option value="inactive" className="dark:bg-card">{t('network.inactive')}</option>
                    <option value="maintenance" className="dark:bg-card">{t('network.maintenance')}</option>
                  </ModalSelect>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <ModalLabel required>{t('network.gpsLocation')}</ModalLabel>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => setShowMapPicker(true)} className="inline-flex items-center px-2 py-0.5 text-[11px] bg-brand-500 text-black font-bold rounded ">
                      <Map className="h-2.5 w-2.5 mr-1" /> {t('network.openMap')}
                    </button>
                    <button type="button" onClick={() => { if (!navigator.geolocation) { showError(t('common.gpsNotAvailableInBrowser')); return; } navigator.geolocation.getCurrentPosition((p) => { setFormData({ ...formData, latitude: p.coords.latitude.toFixed(6), longitude: p.coords.longitude.toFixed(6) }); showSuccess(t('common.gpsSuccess')); }, (err) => { console.error('GPS Error:', err); if (err.code === 1) { showError(t('common.gpsPermissionDenied')); } else if (err.code === 2) { showError(t('common.gpsNotAvailable')); } else if (err.code === 3) { showError(t('common.gpsTimeout')); } else { showError(t('common.gpsFailedGet')); } }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }); }} className="inline-flex items-center px-2 py-0.5 text-[11px] bg-green-500 text-black font-bold rounded ">
                      <MapPin className="h-2.5 w-2.5 mr-1" /> {t('network.autoGps')}
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <ModalInput type="number" step="any" value={formData.latitude} onChange={(e) => setFormData({ ...formData, latitude: e.target.value })} required placeholder={t('network.latitude')} />
                  <ModalInput type="number" step="any" value={formData.longitude} onChange={(e) => setFormData({ ...formData, longitude: e.target.value })} required placeholder={t('network.longitude')} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" id="followRoad" checked={formData.followRoad} onChange={(e) => setFormData({ ...formData, followRoad: e.target.checked })} className="w-3 h-3 rounded border-border bg-background dark:bg-card accent-brand-500 dark:accent-brand-500" />
                <label htmlFor="followRoad" className="text-xs text-foreground">{t('network.followRoadPath')}</label>
              </div>
            </ModalBody>
            <ModalFooter>
              <ModalButton type="button" variant="secondary" onClick={() => { setIsDialogOpen(false); setEditingOdp(null); resetForm(); }}>{t('common.cancel')}</ModalButton>
              <ModalButton type="submit" variant="primary">{editingOdp ? t('network.update') : t('network.create')}</ModalButton>
            </ModalFooter>
          </form>
        </SimpleModal>

        {/* Assign customer to ODP */}
        <AssignCustomerDialog
          isOpen={showAssignDialog}
          onClose={() => setShowAssignDialog(false)}
          onSuccess={() => {
            setShowAssignDialog(false);
            odpsQuery.refetch();
          }}
        />

        {/* Per-ODP assignments */}
        {assignmentsOdp && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
              <div className="flex items-center justify-between p-4 border-b border-border">
                <div>
                  <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                    <Users className="h-4 w-4 text-blue-600" />
                    Pelanggan pada {assignmentsOdp.name}
                  </h2>
                  <p className="text-[11px] text-muted-foreground">
                    {assignments.length} penempatan · port {assignmentsOdp.portCount}
                  </p>
                </div>
                <button onClick={() => setAssignmentsOdp(null)} className="p-1 hover:bg-muted rounded">
                  <Plus className="h-4 w-4 rotate-45" />
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-2">
                {loadingAssignments ? (
                  <p className="text-sm text-muted-foreground text-center py-6">Memuat...</p>
                ) : assignments.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-6">
                    Belum ada pelanggan pada ODP ini. Gunakan Tempatkan Pelanggan.
                  </p>
                ) : (
                  assignments.map(row => (
                    <div key={row.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-border">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{row.customer.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {row.customer.username} · port {row.portNumber}{row.notes ? ' · ' + row.notes : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setEditingAssignment(row)}
                          className="p-1.5 text-muted-foreground hover:bg-muted rounded"
                          title="Ubah port / ODP"
                        >
                          <PencilLine className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => removeAssignment(row)}
                          className="p-1.5 text-destructive hover:bg-destructive/10 rounded"
                          title="Lepas penempatan"
                        >
                          <Unlink className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        <EditAssignmentDialog
          isOpen={!!editingAssignment}
          onClose={() => setEditingAssignment(null)}
          onSuccess={() => {
            setEditingAssignment(null);
            if (assignmentsOdp) openAssignments(assignmentsOdp);
          }}
          assignment={editingAssignment}
        />
        {/* Fiber detail: splices + splitter per ODP */}
        {fiberDetailOdp && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-xl shadow-2xl w-full max-w-3xl max-h-[85vh] overflow-y-auto">
              <div className="flex items-center justify-between p-4 border-b border-border sticky top-0 bg-card z-10">
                <h2 className="text-base font-bold text-foreground flex items-center gap-2">
                  <Activity className="h-4 w-4 text-cyan-600" />
                  Fiber ODP {fiberDetailOdp.name}
                </h2>
                <button onClick={() => setFiberDetailOdp(null)} className="p-1 hover:bg-muted rounded">
                  <Plus className="h-4 w-4 rotate-45" />
                </button>
              </div>
              <div className="p-4 space-y-6">
                <SplicePointsSection
                  deviceType="ODP"
                  deviceId={fiberDetailOdp.id}
                  deviceName={fiberDetailOdp.name}
                />
                <SplitterSection
                  deviceType="ODP"
                  deviceId={fiberDetailOdp.id}
                  deviceName={fiberDetailOdp.name}
                  currentConfig={fiberDetailOdp.splitterDiagram}
                  splitterRatio={fiberDetailOdp.splitterRatio ?? undefined}
                  splitterType={fiberDetailOdp.splitterType ?? undefined}
                />
              </div>
            </div>
          </div>
        )}

        {/* Map Picker */}
        <MapPicker
          isOpen={showMapPicker}
          onClose={() => setShowMapPicker(false)}
          onSelect={(lat, lng) => {
            setFormData({
              ...formData,
              latitude: lat.toFixed(6),
              longitude: lng.toFixed(6),
            });
          }}
          initialLat={formData.latitude ? parseFloat(formData.latitude) : undefined}
          initialLng={formData.longitude ? parseFloat(formData.longitude) : undefined}
        />
      </div>
    </div>
  );
}
