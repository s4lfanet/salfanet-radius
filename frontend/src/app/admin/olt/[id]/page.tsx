'use client';

import { useState, useEffect, useCallback, use, useMemo, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { ToggleRow } from '@/components/ui/toggle-row';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Server, RefreshCw, AlertCircle, Wifi, WifiOff, Clock, Activity, ArrowLeft, Save, TestTube, Power, Download, Signal, Plus, X, Zap, Eye, UserPlus, Trash2, Settings, Network, HardDrive } from 'lucide-react';
import { formatWIB } from '@/lib/timezone';
import { showError, showSuccess, showInfo, showWarning, showConfirm } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import { StandaloneRack } from './StandaloneRack';
import { PonOptical } from './PonOptical';

interface ONU {
  id: string;
  frame: number;
  slot: number;
  port: number;
  onuId: number;
  onuType?: string | null;
  serialNumber: string | null;
  macAddress: string | null;
  status: string;
  description: string | null;
  rxPower: number | null;
  txPower: number | null;
  temperature: number | null;
  distance: number | null;
  lastSeenAt: string | null;
  customer: { id: string; username: string; name: string; phone: string } | null;
}

interface OltAlert {
  id: string;
  alertType: string;
  severity: string;
  message: string;
  createdAt: string;
}

interface OltMonitoringLog {
  id: string;
  severity: string;
  logType: string;
  message: string;
  createdAt: string;
}

interface OLTDetail {
  id: string;
  name: string;
  ipAddress: string;
  vendor: string | null;
  model: string | null;
  firmwareVersion: string | null;
  isOnline: boolean;
  temperature: number | null;
  uptime: number | null;
  totalOnu: number;
  onlineOnu: number;
  offlineOnu: number;
  lastPollAt: string | null;
  monitoringEnabled: boolean;
  snmpEnabled: boolean;
  snmpCommunity: string;
  hasSnmpWriteCommunity?: boolean;
  snmpPort: number;
  sshEnabled: boolean;
  sshPort: number;
  telnetEnabled: boolean;
  telnetPort: number;
  webPort?: number;
  username: string | null;
  pollingInterval: number;
  onuStatuses: ONU[];
  alerts: OltAlert[];
  performanceMetrics: Record<string, unknown>[];
  monitoringLogs: OltMonitoringLog[];
  routers: { id: string; routerId: string; router: { id: string; name: string; ipAddress: string } }[];
}

// ─────────────────────────────────────────────────────────────────────────────
// ZTE C320 Realistic Chassis Diagram
// ─────────────────────────────────────────────────────────────────────────────

/** Card type visual metadata */
const _CARD_META: Record<string, { label: string; color: string; portRows: number; portCols: number }> = {
  MCUD1:   { label: 'MCUD1',   color: '#2563eb', portRows: 0, portCols: 0 },
  MCUD:    { label: 'MCUD',    color: '#2563eb', portRows: 0, portCols: 0 },
  GTGQ:    { label: 'GTGQ',    color: '#15803d', portRows: 4, portCols: 4 },  // 16-port GPON
  GTGH:    { label: 'GTGH',    color: '#15803d', portRows: 2, portCols: 4 },  // 8-port GPON
  GTGO:    { label: 'GTGO',    color: '#15803d', portRows: 1, portCols: 4 },  // 4-port GPON
  GTGHG:   { label: 'GTGHG',   color: '#16a34a', portRows: 4, portCols: 4 },  // 16-port GPON (ZTE C320)
  'SMXA-B':{ label: 'SMXA-B',  color: '#1d4ed8', portRows: 2, portCols: 3 },  // 5-port uplink (3 GE + 2 10GE)
  'SMXA-A':{ label: 'SMXA-A',  color: '#1d4ed8', portRows: 1, portCols: 2 },  // 2x 10GE uplink
  SMXA:    { label: 'SMXA',    color: '#1d4ed8', portRows: 1, portCols: 4 },  // generic SMXA uplink
  GICF:    { label: 'GICF',    color: '#1e40af', portRows: 2, portCols: 2 },  // 4-port uplink
  GISF:    { label: 'GISF',    color: '#1e40af', portRows: 1, portCols: 4 },
  empty:   { label: 'EMPTY',   color: '#374151', portRows: 0, portCols: 0 },
};

interface ApiChassisSlot {
  index: number;
  label: string;
  type: string;
  present: boolean;
  cardType: string;
  hardVer?: string;
  softVer?: string;
  cardStatus?: string;
  portCount: number;
  ports: Array<{
    port: number;
    iface?: string;
    onuCount: number;
    onlineCount: number;
    hasOnus: boolean;
    adminStatus?: string;
    linkStatus?: string;
    speed?: string;
    physicalType?: string;
    description?: string;
    isEnabled?: boolean;
    isLinked?: boolean;
  }>;
  uplinkIfaces?: string[];
  description?: string;
  /** Set on a standby uplink slot once its ports were merged into the active
   *  slot at this index — lets the two render side by side as one row
   *  instead of two stacked rows, matching the physical adjacent-slot pair. */
  pairedWithIndex?: number;
}

// ── Uplink Port Detail Modal ─────────────────────────────────────────────────
function UplinkPortModal({ oltId, port, onClose }: { oltId: string; port: string; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<'status' | 'vlan' | 'config' | 'optical'>('status');
  const [tabData, setTabData] = useState<{ raw: string; parsed: Record<string, string> } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newVlanId, setNewVlanId] = useState('');
  const [vlanMode, setVlanMode] = useState<'tag' | 'access'>('tag');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const fetchTab = useCallback(async (tab: string) => {
    setLoading(true); setError(null); setTabData(null);
    try {
      const json = await apiAdmin<{ success?: boolean; data?: { raw: string; parsed: Record<string, string> }; error?: string }>(`/api/olt/${oltId}/uplink?port=${encodeURIComponent(port)}&tab=${tab}`);
      if (json.success) setTabData(json.data ?? null);
      else setError(json.error ?? 'Failed to load');
    } catch (e: unknown) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setLoading(false); }
  }, [oltId, port]);

  useEffect(() => { fetchTab(activeTab); }, [activeTab, fetchTab]);

  const doAction = async (action: string, extra: Record<string, unknown> = {}) => {
    setActionLoading(true); setActionMsg(null);
    try {
      const json = await apiAdmin<{ success?: boolean; error?: string }>(`/api/olt/${oltId}/uplink`, {
        method: 'POST',
        body: JSON.stringify({ port, action, ...extra }),
      });
      setActionMsg(json.success ? '✓ Success' : `Error: ${json.error}`);
      if (json.success) fetchTab(activeTab);
    } catch (e: unknown) { setActionMsg(`Error: ${e instanceof Error ? e.message : String(e)}`); }
    finally { setActionLoading(false); }
  };

  const parsed = tabData?.parsed ?? {};
  const raw = tabData?.raw ?? '';

  const renderStatus = () => {
    const linkStatus = parsed['Link Status'] ?? 'Unknown';
    const adminStatus = parsed['Admin Status'] ?? 'Unknown';
    const isEnabled = /up|enable|activate/i.test(adminStatus);
    const isUp = /up|online/i.test(linkStatus);
    const statusTone = !isEnabled
      ? { bg: '#111827', border: '#475569', dot: 'bg-slate-500', text: 'text-slate-300', label: 'Disabled' }
      : isUp
        ? { bg: '#052e16', border: '#16a34a', dot: 'bg-green-400 animate-pulse', text: 'text-green-400', label: 'Online' }
        : { bg: '#451a03', border: '#f59e0b', dot: 'bg-amber-400', text: 'text-amber-300', label: 'Admin UP / Link DOWN' };

    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3 p-3 rounded-lg" style={{ background: statusTone.bg, border: `1px solid ${statusTone.border}` }}>
          <div className={`w-3 h-3 rounded-full ${statusTone.dot}`} />
          <div>
            <div className={`text-sm font-bold ${statusTone.text}`}>{statusTone.label}</div>
            <div className="text-xs text-muted-foreground">Admin: {adminStatus} · Port: {linkStatus} · {parsed['Speed'] ?? '-'}</div>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {(['Speed','Duplex','Flow Control','Physical Type','MTU','MAC'] as const).map(k => parsed[k] ? (
            <div key={k} className="p-2 rounded-lg bg-input border border-border">
              <div className="text-[11px] text-muted-foreground">{k}</div>
              <div className="text-xs font-mono text-foreground mt-0.5 break-all">{parsed[k]}</div>
            </div>
          ) : null)}
        </div>
        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-border">
          <button onClick={() => doAction('enable')} disabled={actionLoading} className="px-3 py-1.5 text-xs rounded bg-green-800 hover:bg-green-700 text-white disabled:opacity-50">Enable</button>
          <button onClick={() => doAction('disable')} disabled={actionLoading} className="px-3 py-1.5 text-xs rounded bg-red-900 hover:bg-red-800 text-white disabled:opacity-50">Disable</button>
        </div>
      </div>
    );
  };

  const renderVlan = () => {
    const taggedVlans = (parsed['Tagged Vlan'] ?? '').split(/[\s,]+/).filter(Boolean);
    const pvid = parsed['Pvid'] ?? '';
    const mode = parsed['Mode'] ?? '-';
    return (
      <div className="space-y-4">
        {/* Info row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {([['Mode', mode], ['TLS', parsed['TLS'] ?? '-']] as [string,string][]).map(([label, val]) => (
            <div key={label} className="p-2 rounded-lg bg-input border border-border text-center">
              <div className="text-[11px] text-muted-foreground">{label}</div>
              <div className="text-sm font-bold text-foreground mt-0.5 break-all">{val}</div>
            </div>
          ))}
          {/* PVID with inline edit/remove */}
          <div className="p-2 rounded-lg bg-input border border-border">
            <div className="text-[11px] text-muted-foreground mb-1">PVID (Access)</div>
            {pvid && pvid !== '-' ? (
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold font-mono text-amber-400">{pvid}</span>
                <button onClick={() => doAction('removePvid')} disabled={actionLoading}
                  title="Remove PVID"
                  className="ml-auto px-1.5 py-0.5 text-[11px] rounded bg-red-900/60 hover:bg-red-800 text-red-300 border border-red-700 disabled:opacity-50">remove</button>
              </div>
            ) : (
              <span className="text-xs text-slate-500 italic">None</span>
            )}
          </div>
        </div>
        {/* Tagged VLANs */}
        <div>
          <div className="text-xs text-muted-foreground mb-2">Tagged VLANs</div>
          <div className="flex flex-wrap gap-1.5 min-h-8">
            {taggedVlans.length > 0 ? taggedVlans.map(v => (
              <div key={v} className="flex items-center gap-1 px-2 py-0.5 rounded bg-blue-950 border border-blue-700 text-xs font-mono text-blue-300">
                {v}
                <button onClick={() => doAction('removeVlan', { vlanId: v })} disabled={actionLoading}
                  title={`Remove VLAN ${v}`}
                  className="ml-1 w-4 h-4 flex items-center justify-center rounded-full bg-blue-900 hover:bg-red-800 text-slate-400 hover:text-red-200 leading-none font-bold text-[11px] border border-blue-700 hover:border-red-700 disabled:opacity-40 transition-colors">×</button>
              </div>
            )) : <span className="text-xs text-gray-600 italic">No tagged VLANs configured</span>}
          </div>
        </div>
        {/* Add VLAN / Set PVID */}
        <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center pt-3 border-t border-border">
          <input value={newVlanId} onChange={e => setNewVlanId(e.target.value.replace(/\D/g, ''))} placeholder="VLAN ID" maxLength={4}
            className="w-full sm:w-20 px-2 py-1 text-xs rounded bg-card border border-border text-foreground" />
          <select value={vlanMode} onChange={e => setVlanMode(e.target.value as 'tag' | 'access')}
            className="w-full sm:w-auto px-2 py-1 text-xs rounded bg-card border border-border text-foreground">
            <option value="tag">Tagged (Trunk)</option>
            <option value="access">Set as PVID</option>
          </select>
          <button onClick={() => {
              vlanMode === 'access'
                ? doAction('setPvid', { vlanId: newVlanId })
                : doAction('addVlan', { vlanId: newVlanId, mode: 'tag' });
              setNewVlanId('');
            }}
            disabled={!newVlanId || actionLoading}
            className="px-3 py-1 text-xs rounded bg-brand-600 hover:bg-brand-500 text-white disabled:opacity-50">
            {vlanMode === 'access' ? 'Set PVID' : 'Add VLAN'}
          </button>
        </div>
      </div>
    );
  };

  const renderConfig = () => (
    <pre className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-slate-50 dark:bg-slate-950 rounded-lg p-3 overflow-auto max-h-64 whitespace-pre-wrap border border-border">
      {raw || '(No configuration data)'}
    </pre>
  );

  const renderOptical = () => {
    const metrics: [string, string, string][] = [
      ['TX Power', parsed['TX Power'] ?? '-', '#22c55e'],
      ['RX Power', parsed['RX Power'] ?? '-', '#3b82f6'],
      ['Temperature', parsed['Temperature'] ?? '-', '#f59e0b'],
      ['Supply Voltage', parsed['Supply Voltage'] ?? '-', '#a855f7'],
      ['TX Bias Current', parsed['TX Bias Current'] ?? '-', '#06b6d4'],
    ];
    const specs: [string, string][] = [
      ['Vendor', parsed['Vendor'] ?? parsed['Manufacturer Name'] ?? '-'],
      ['Part No.', parsed['Part Number'] ?? '-'],
      ['Serial No.', parsed['Serial Number'] ?? '-'],
      ['Wavelength (nm)', parsed['Wavelength'] ?? '-'],
      ['Fiber Type', parsed['Fiber Type'] ?? '-'],
      ['Connector', parsed['Connector Type'] ?? '-'],
    ];
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {metrics.map(([label, val, accent]) => (
            <div key={label} className="p-2.5 rounded-lg bg-input border border-border" style={{ borderLeft: `3px solid ${accent}` }}>
              <div className="text-[11px] text-muted-foreground">{label}</div>
              <div className="text-base font-bold font-mono text-foreground mt-0.5 break-all">{val}</div>
            </div>
          ))}
        </div>
        <div className="border-t border-border pt-3">
          <div className="text-xs text-muted-foreground mb-2">Module Specifications</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {specs.map(([label, val]) => (
              <div key={label} className="p-1.5 rounded bg-slate-100 dark:bg-slate-950 border border-border">
                <div className="text-[11px] text-slate-500">{label}</div>
                <div className="text-xs font-mono text-foreground mt-0.5 break-all">{val}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const TABS = ['status', 'vlan', 'config', 'optical'] as const;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4" style={{ background: 'rgba(2,6,23,0.72)' }}>
      <div className="w-full max-w-2xl rounded-xl shadow-2xl bg-white dark:bg-slate-950 border border-border max-h-[92vh] overflow-hidden">
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
            <span className="text-sm font-bold text-foreground font-mono break-all">{port}</span>
            <span className="text-xs text-slate-500">Uplink Port</span>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-900 dark:hover:text-white text-xl leading-none">×</button>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-border">
          {TABS.map(t => (
            <button key={t} onClick={() => setActiveTab(t)}
              className={`py-2.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wide transition-colors ${activeTab === t ? 'text-blue-500 border-b-2 border-blue-500 bg-blue-50 dark:bg-blue-950/20' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
              {t}
            </button>
          ))}
        </div>
        <div className="p-4 sm:p-5 overflow-y-auto max-h-[calc(92vh-7rem)]">
          {loading && <div className="text-center py-8 text-slate-500 text-sm">Loading...</div>}
          {error && <div className="text-red-500 dark:text-red-400 text-sm p-3 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-900">{error}</div>}
          {!loading && !error && tabData && (
            <>
              {activeTab === 'status'  && renderStatus()}
              {activeTab === 'vlan'    && renderVlan()}
              {activeTab === 'config'  && renderConfig()}
              {activeTab === 'optical' && renderOptical()}
            </>
          )}
          {actionMsg && (
            <div className={`mt-3 text-xs p-2 rounded ${actionMsg.startsWith('✓') ? 'bg-green-950/40 text-green-400 border border-green-900' : 'bg-red-950/40 text-red-400 border border-red-900'}`}>
              {actionMsg}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ── ZTE Chassis View ─────────────────────────────────────────────────────────
function ZTEChassisView({ olt }: { olt: OLTDetail }) {
  const [chassisSlots, setChassisSlots] = useState<ApiChassisSlot[]>([]);
  const [selectedUplinkPort, setSelectedUplinkPort] = useState<string | null>(null);
  const [selectedPon, setSelectedPon] = useState<{ slot: number; port: number } | null>(null);
  const [fans, setFans] = useState<{ number: number; rpm: number; active: boolean }[]>([]);
  const [loadingChassis, setLoadingChassis] = useState(false);

  const fetchChassis = useCallback(() => {
    setLoadingChassis(true);
    apiAdmin<{ success?: boolean; chassis?: ApiChassisSlot[]; fans?: { number: number; rpm: number; active: boolean }[] }>(`/api/olt/${olt.id}/chassis`)
      .then(j => {
        if (j.success && j.chassis) setChassisSlots(j.chassis);
        if (j.success) setFans(j.fans ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingChassis(false));
  }, [olt.id]);

  useEffect(() => {
    fetchChassis();
  }, [fetchChassis]);

  // ── Port stats from ONU list ──────────────────────────────────────────────
  const portStats: Record<string, { total: number; online: number; offline: number; los: number; dyingGasp: number; unregistered: number; rxPowers: number[] }> = {};
  for (const onu of olt.onuStatuses) {
    const key = `${onu.slot}/${onu.port}`;
    if (!portStats[key]) portStats[key] = { total: 0, online: 0, offline: 0, los: 0, dyingGasp: 0, unregistered: 0, rxPowers: [] };
    portStats[key].total++;
    if (onu.status === 'online') portStats[key].online++;
    else portStats[key].offline++;
    if (onu.status === 'auth_failed') portStats[key].unregistered++;
    if (onu.status === 'los') portStats[key].los++;
    if (onu.status === 'dying_gasp') portStats[key].dyingGasp++;
    if (onu.rxPower !== null) portStats[key].rxPowers.push(onu.rxPower);
  }

  // ── Build visible slot list ───────────────────────────────────────────────
  let visibleSlots: ApiChassisSlot[];
  if (chassisSlots.length > 0) {
    visibleSlots = chassisSlots;
  } else {
    // Fallback: derive service slots from ONU statuses
    const maxPortPerSlot: Record<number, number> = {};
    for (const onu of olt.onuStatuses) {
      if (maxPortPerSlot[onu.slot] === undefined || onu.port > maxPortPerSlot[onu.slot])
        maxPortPerSlot[onu.slot] = onu.port;
    }
    const serviceSlots: ApiChassisSlot[] = Object.keys(maxPortPerSlot).map(sk => {
      const slotIdx = parseInt(sk);
      const portCount = Math.max(maxPortPerSlot[slotIdx] + 1, 16);
      const cardType = portCount <= 4 ? 'GTGO' : portCount <= 8 ? 'GTGH' : 'GTGQ';
      return {
        index: slotIdx, label: `${slotIdx}`, type: 'service', present: true, cardType, portCount,
        ports: Array.from({ length: portCount }, (_, i) => ({ port: i, onuCount: 0, onlineCount: 0, hasOnus: false })),
      };
    });
    visibleSlots = [
      ...serviceSlots,
      { index: 15, label: 'UPL-A', type: 'uplink', present: true,          cardType: 'GICF',  portCount: 4, ports: Array.from({ length: 4 }, (_, i) => ({ port: i, iface: `xgei_1/15/${i + 1}`, onuCount: 0, onlineCount: 0, hasOnus: false })) },
    ].sort((a, b) => a.index - b.index);
  }

  // ZTE C320 SMXA/SMXA-B uplink cards are installed as a redundant pair
  // (e.g. slot 3 + slot 4): only one is INSERVICE at a time and its ports
  // cover both physical slots. Merge the standby slot's ports into the
  // active slot — instead of showing two separate half-populated uplink
  // rows — and tag the standby placeholder with pairedWithIndex so the two
  // physically-adjacent slots render side by side as one row, not stacked.
  {
    const nonUplink = visibleSlots.filter((slot) => slot.type !== 'uplink');
    const uplinks = visibleSlots.filter((slot) => slot.type === 'uplink');
    const active = uplinks.filter((slot) => (slot.cardStatus || '').toUpperCase() === 'INSERVICE');
    const standby = uplinks.filter((slot) => (slot.cardStatus || '').toUpperCase() !== 'INSERVICE');
    const merged: ApiChassisSlot[] = active.map((slot) => ({ ...slot }));
    for (const standbySlot of standby) {
      const target = standbySlot.cardType ? merged.find((slot) => slot.cardType === standbySlot.cardType) : undefined;
      if (target) {
        target.ports = [...target.ports, ...standbySlot.ports].sort((a, b) => a.port - b.port);
        target.portCount = target.ports.length;
        merged.push({ ...standbySlot, present: false, cardType: '', cardStatus: '', ports: [], portCount: 0, pairedWithIndex: target.index });
      } else {
        merged.push({ ...standbySlot });
      }
    }
    visibleSlots = [...nonUplink, ...merged].sort((a, b) => a.index - b.index);
  }

  // Every physical PON port belongs in "Detail Per Port PON", not just the
  // ones that already have an ONU — otherwise an empty port silently
  // disappears from the grid instead of showing "0 ONU" like the rack
  // diagram above it does.
  for (const slot of visibleSlots) {
    if (slot.type !== 'service') continue;
    for (const port of slot.ports) {
      const key = `${slot.index}/${port.port}`;
      if (!portStats[key]) portStats[key] = { total: 0, online: 0, offline: 0, los: 0, dyingGasp: 0, unregistered: 0, rxPowers: [] };
    }
  }

  const diagramSlots = useMemo(() => {
    const nonMcuSlots = visibleSlots.filter((slot) => slot.type !== 'mcud');
    if (nonMcuSlots.length === 0) return [] as ApiChassisSlot[];

    const slotMap = new Map(nonMcuSlots.map((slot) => [slot.index, slot]));
    const minSlot = Math.min(...nonMcuSlots.map((slot) => slot.index));
    const maxSlot = Math.max(...nonMcuSlots.map((slot) => slot.index));

    const rows: ApiChassisSlot[] = [];
    for (let slotIndex = minSlot; slotIndex <= maxSlot; slotIndex++) {
      const existing = slotMap.get(slotIndex);
      rows.push(existing ?? {
        index: slotIndex,
        label: `S${slotIndex}`,
        type: 'empty',
        present: false,
        cardType: 'empty',
        portCount: 0,
        ports: [],
      });
    }

    return rows;
  }, [visibleSlots]);

  const _activeCardsCount = diagramSlots.filter((slot) => slot.present && slot.type !== 'empty').length;

  const _formatUptime = (secs: number | null) => {
    if (!secs) return 'N/A';
    const d = Math.floor(secs / 86400), h = Math.floor((secs % 86400) / 3600), m = Math.floor((secs % 3600) / 60);
    return `${d}d ${h}h ${m}m`;
  };

  const portColor = (slotIdx: number, portIdx: number) => {
    const s = portStats[`${slotIdx}/${portIdx}`];
    if (!s || s.total === 0) return { bg: '#1e293b', border: '#334155', dot: '#475569' };
    if (s.online === s.total)  return { bg: '#14532d', border: '#16a34a', dot: '#4ade80' };
    if (s.los > 0)             return { bg: '#450a0a', border: '#dc2626', dot: '#f87171' };
    if (s.dyingGasp > 0)       return { bg: '#7c2d12', border: '#f97316', dot: '#fb923c' };
    if (s.unregistered > 0 && s.online === 0) return { bg: '#713f12', border: '#ca8a04', dot: '#facc15' };
    if (s.online === 0)        return { bg: '#450a0a', border: '#dc2626', dot: '#f87171' };
    return { bg: '#431407', border: '#ea580c', dot: '#fb923c' };
  };

  const portTooltip = (slotIdx: number, portIdx: number) => {
    const s = portStats[`${slotIdx}/${portIdx}`];
    const avgRx = s?.rxPowers.length ? (s.rxPowers.reduce((a, b) => a + b) / s.rxPowers.length).toFixed(1) : null;
    return s
      ? [
          `PON ${slotIdx}/${portIdx + 1}`,
          `Total ONU: ${s.total}`,
          `Online: ${s.online}`,
          `Offline: ${s.offline}`,
          `LOS: ${s.los}`,
          `Dying Gasp: ${s.dyingGasp}`,
          `Unconfig: ${s.unregistered}`,
          ...(avgRx ? [`Avg RX: ${avgRx} dBm`] : []),
        ].join('\n')
      : `PON ${slotIdx}/${portIdx + 1}\n(No ONU)`;
  };

  const getUplinkPortVisual = (port: ApiChassisSlot['ports'][number]) => {
    if (port.isEnabled === false) {
      return { bg: '#111827', border: '#475569', dot: '#64748b', text: '#cbd5e1', state: 'DIS' };
    }
    if (port.isEnabled && port.isLinked) {
      return { bg: '#14532d', border: '#16a34a', dot: '#4ade80', text: '#dcfce7', state: 'UP' };
    }
    if (port.isEnabled) {
      return { bg: '#451a03', border: '#f59e0b', dot: '#fbbf24', text: '#fde68a', state: 'DOWN' };
    }
    return { bg: '#0f172a', border: '#334155', dot: '#475569', text: '#94a3b8', state: 'UNK' };
  };

  const uplinkTooltip = (slot: ApiChassisSlot, port: ApiChassisSlot['ports'][number], portNumber: number) => {
    return [
      `${slot.cardType}`,
      `Port ${portNumber}: ${port.linkStatus ?? 'Unknown'}`,
      `Admin: ${port.adminStatus ?? 'Unknown'}`,
      ...(port.speed ? [`Speed: ${port.speed}`] : []),
      ...(port.physicalType ? [`Type: ${port.physicalType}`] : []),
      ...(port.iface ? [`Iface: ${port.iface}`] : []),
      ...(port.description ? [`Desc: ${port.description}`] : []),
    ].join('\n');
  };

  const renderSlotRow = (slot: ApiChassisSlot) => {
    const isUplink = slot.type === 'uplink';
    const isActive = slot.present;
    const isSmxa = isUplink && slot.cardType.toUpperCase().startsWith('SMXA');
    const rowBg = !isActive ? '#0d1117' : isUplink ? '#0c1a2e' : '#0a1a0a';
    const rowBorder = !isActive ? '#1e293b' : isUplink ? '#1d4ed8' : '#15803d';
    const labelColor = isUplink ? '#60a5fa' : '#4ade80';
    const servicePortCount = Math.max(slot.portCount || 0, 16);

    return (
      <div key={slot.index} className="flex items-center gap-0 rounded overflow-hidden select-none"
        style={{ background: rowBg, border: `1px solid ${rowBorder}`, minHeight: 48 }}>
        <div style={{ width: 4, alignSelf: 'stretch', background: isActive ? rowBorder : '#1e293b' }} />
        <div className="flex items-center justify-start gap-1.5 px-3" style={{ minWidth: 88 }}>
          {isActive ? (
            <>
              {isUplink
                ? <Network className="h-3 w-3 shrink-0" style={{ color: labelColor }} />
                : <HardDrive className="h-3 w-3 shrink-0" style={{ color: labelColor }} />}
              <div className="flex flex-col">
                <span className="text-xs font-bold font-mono tracking-wider" style={{ color: labelColor }}>{slot.cardType}</span>
                {isSmxa && <span className="text-[8px] font-mono leading-none text-blue-400">CTRL</span>}
              </div>
              {isSmxa && (
                <div className="flex items-center justify-center shrink-0 ml-0.5 rounded"
                  title="DC -48V PSU"
                  style={{ width: 16, height: 16, background: '#0d1117', border: '1px solid #1d4ed8' }}>
                  <Zap className="h-2.5 w-2.5 text-blue-400" />
                </div>
              )}
            </>
          ) : (
            <span className="text-xs text-gray-600 font-mono">-</span>
          )}
        </div>
        <div className="flex-1 py-2 pr-3 overflow-x-auto">
          {!isActive ? (
            <div className="flex items-center h-full text-xs text-gray-700 tracking-[0.3em] justify-center">EMPTY</div>
          ) : isSmxa ? (
            <div className="flex items-center gap-1.5 flex-nowrap min-w-max">
              {(slot.ports.length > 0 ? slot.ports : (slot.uplinkIfaces ?? []).map((iface, index) => ({ port: index, iface, onuCount: 0, onlineCount: 0, hasOnus: false })) ).map((port, index) => {
                const iface = port.iface ?? (index === 0 ? `gei_1/${slot.index}` : `xgei_1/${slot.index}/${index}`);
                const isXGE = iface.startsWith('xgei');
                // Keep the slot number in the label (e.g. "B 3", "X/4") — after
                // merging the redundant SMXA pair into one row, ports from both
                // physical slots sit side by side, so dropping the slot number
                // (as a bare "X/" prefix strip used to do) makes two different
                // ports from slot 3 and slot 4 look identical.
                const ifaceRest = iface.replace(/^x?gei_1\//, '');
                const shortLabel = isXGE ? `X/${ifaceRest}` : `B ${ifaceRest}`;
                const visual = getUplinkPortVisual(port);

                return (
                  <button key={iface}
                    onClick={() => setSelectedUplinkPort(iface)}
                    title={uplinkTooltip(slot, port, index + 1)}
                    className="flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded border transition hover:brightness-125 hover:scale-105 cursor-pointer"
                    style={{ background: visual.bg, borderColor: visual.border, minWidth: 48, minHeight: 40 }}>
                    <div className="w-1.5 h-1.5 rounded-full" style={{ background: visual.dot }} />
                    <span className="text-[8px] font-mono leading-none whitespace-nowrap" style={{ color: visual.text }}>{shortLabel}</span>
                    <span className="text-[7px] font-mono leading-none" style={{ color: visual.text }}>{visual.state}</span>
                  </button>
                );
              })}
              <span className="ml-1 text-[11px] text-blue-400 font-mono">{slot.cardType}</span>
            </div>
          ) : isUplink ? (
            <div className="flex items-center gap-1.5 flex-nowrap min-w-max">
              {slot.ports.map((port, index) => {
                const iface = port.iface ?? `xgei_1/${slot.index}/${index + 1}`;
                const visual = getUplinkPortVisual(port);

                return (
                  <button key={iface}
                    onClick={() => setSelectedUplinkPort(iface)}
                    title={uplinkTooltip(slot, port, index + 1)}
                    className="w-10 h-10 rounded-sm border flex flex-col items-center justify-center transition hover:brightness-125 hover:scale-105"
                    style={{ background: visual.bg, borderColor: visual.border }}>
                    <div className="w-1.5 h-1.5 rounded-full mb-1" style={{ background: visual.dot }} />
                    <span className="text-[7px] font-mono" style={{ color: visual.text }}>{visual.state}</span>
                  </button>
                );
              })}
              <span className="ml-2 text-[11px] text-blue-400 font-mono">{slot.cardType}</span>
            </div>
          ) : (
            <div className="flex items-start gap-1.5 flex-nowrap min-w-max">
              {Array.from({ length: servicePortCount }, (_, i) => {
                const c = portColor(slot.index, i);
                const s = portStats[`${slot.index}/${i}`];
                const losCount = s?.los ?? 0;
                const dgCount = s?.dyingGasp ?? 0;
                const uncfgCount = s?.unregistered ?? 0;

                return (
                  <div key={i} className="flex flex-col items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedPon({ slot: slot.index, port: i })}
                      className="w-[26px] h-[26px] rounded-[5px] border flex items-center justify-center transition hover:brightness-150 hover:scale-110 hover:z-10 relative"
                      style={{ background: c.bg, borderColor: c.border }}
                      title={portTooltip(slot.index, i)}>
                      <div className="w-3.5 h-3.5 rounded-full" style={{ background: c.dot }} />
                      {losCount > 0 && (
                        <span className="absolute -top-1.5 -left-1.5 min-w-[14px] h-3.5 px-1 rounded-full bg-red-600 border border-gray-950 text-white text-[8px] font-bold flex items-center justify-center z-10">{losCount}</span>
                      )}
                      {dgCount > 0 && (
                        <span className="absolute -top-1.5 -right-1.5 min-w-[14px] h-3.5 px-1 rounded-full bg-violet-600 border border-gray-950 text-white text-[8px] font-bold flex items-center justify-center z-10">{dgCount}</span>
                      )}
                      {uncfgCount > 0 && losCount === 0 && dgCount === 0 && (
                        <span className="absolute -bottom-1 -right-1 w-2 h-2 rounded-full bg-yellow-400 border border-yellow-600 z-10" title="Unregistered ONU" />
                      )}
                    </button>
                    <span className="text-[11px] text-gray-500 font-mono leading-none">{i + 1}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
        <div className="px-3 text-right" style={{ minWidth: 36 }}>
          <span className="text-xs text-gray-500 font-mono">{slot.index}</span>
        </div>
        </div>
      );
    };

    return (
      <div className="space-y-4">
        {selectedUplinkPort && (
          <UplinkPortModal oltId={olt.id} port={selectedUplinkPort} onClose={() => setSelectedUplinkPort(null)} />
        )}

        {/* ── Main rack panel ── */}
        <div className="rounded-xl overflow-hidden shadow-xl bg-white dark:bg-slate-950 border border-border">

          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 sm:px-5 py-3 border-b border-border">
            <div>
              <div className="flex items-center gap-2">
                <Server className="h-4 w-4 text-green-400" />
                <span className="font-semibold text-sm text-foreground">ZTE {olt.model || 'C320'} Rack Diagram</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-1">Updated: {olt.lastPollAt ? formatWIB(olt.lastPollAt, 'HH:mm') : '-'}</div>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3">
              <span className="text-xs text-slate-500 font-mono">{olt.ipAddress}</span>
              <button
                onClick={fetchChassis}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1 text-xs rounded border border-border text-muted-foreground hover:bg-accent"
                disabled={loadingChassis}
              >
                <RefreshCw className={`h-3 w-3 ${loadingChassis ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* Rack diagram body */}
          <div className="p-3 sm:p-4 flex flex-col lg:flex-row gap-3 overflow-x-auto">
            {/* FAN column */}
            <div className="flex flex-col items-center justify-between py-3 px-2 rounded select-none"
              style={{ minWidth: 56, background: '#161b22', border: '1px solid #21262d' }}>
              <div className="flex items-center gap-1">
                <Zap className="h-3 w-3 text-cyan-400" />
                <span className="text-[11px] text-gray-400 font-mono font-bold">FAN</span>
              </div>
              <div className="flex flex-col items-center gap-4 my-2">
                {fans.length === 0 && <span className="text-[11px] text-gray-500 text-center">Tidak terbaca</span>}
                {fans.map(fan => (
                  <div key={fan.number} className="flex flex-col items-center gap-1" title={`Kipas ${fan.number}: ${fan.rpm} RPM`}>
                    <div className="relative w-9 h-9 flex items-center justify-center">
                      <div className="absolute inset-0 rounded-full" style={{ border: `2px solid ${fan.active ? '#16a34a' : '#dc2626'}` }} />
                      <div className={fan.active ? 'animate-spin' : ''} style={{ animationDuration: '2.5s' }}>
                        <svg width="20" height="20" viewBox="0 0 20 20">
                          <path d="M10 4 Q14 8 10 10 Q14 12 10 16 Q6 12 10 10 Q6 8 10 4Z" fill="#22c55e" opacity="0.8" />
                          <path d="M4 10 Q8 6 10 10 Q8 14 4 10 Q8 14 10 10 Q8 6 4 10 Q8 14 16 10 Q12 14 10 10 Q12 6 16 10Z" fill="#16a34a" opacity="0.5" />
                        </svg>
                      </div>
                    </div>
                    <span className={`text-[8px] font-mono ${fan.active ? 'text-green-400' : 'text-red-400'}`}>{fan.rpm}</span>
                  </div>
                ))}
              </div>
              <div className="text-center">
                <div className="text-[11px] font-bold text-green-400 font-mono">{fans.length > 0 ? `${fans.filter(f => f.active).length}/${fans.length}` : '-'}</div>
                <div className="text-[8px] text-gray-500">Active</div>
              </div>
            </div>

            {/* Slot rows — a standby uplink slot renders beside its active
                pair (physically adjacent in the chassis) instead of below it */}
            <div className="flex-1 flex flex-col gap-1.5">
              {(() => {
                const rows: ReactNode[] = [];
                const rendered = new Set<number>();
                for (const slot of diagramSlots) {
                  if (rendered.has(slot.index)) continue;
                  const pairSlot = slot.type === 'uplink' && slot.present
                    ? diagramSlots.find((s) => s.pairedWithIndex === slot.index)
                    : undefined;
                  rendered.add(slot.index);
                  if (pairSlot) {
                    rendered.add(pairSlot.index);
                    rows.push(
                      <div key={slot.index} className="flex items-stretch gap-1.5">
                        <div className="flex-1">{renderSlotRow(slot)}</div>
                        <div className="flex-1">{renderSlotRow(pairSlot)}</div>
                      </div>
                    );
                  } else {
                    rows.push(renderSlotRow(slot));
                  }
                }
                return rows;
              })()}
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-5 px-4 py-2.5 flex-wrap bg-slate-50 dark:bg-slate-950 border-t border-border">
            {[
              { bg: '#14532d', border: '#16a34a', dot: '#4ade80', label: 'Online' },
              { bg: '#111827', border: '#475569', dot: '#64748b', label: 'Disabled' },
              { bg: '#451a03', border: '#f59e0b', dot: '#fbbf24', label: 'Admin UP / Port DOWN' },
              { bg: '#7c2d12', border: '#f97316', dot: '#fb923c', label: 'Dying Gasp' },
              { bg: '#450a0a', border: '#dc2626', dot: '#f87171', label: 'LOS' },
              { bg: '#713f12', border: '#ca8a04', dot: '#facc15', label: 'Unconfigured' },
            ].map(item => (
              <div key={item.label} className="flex items-center gap-1.5">
                <div className="w-4 h-4 rounded-sm border flex items-center justify-center"
                  style={{ background: item.bg, borderColor: item.border }}>
                  <div className="w-1.5 h-1.5 rounded-full" style={{ background: item.dot }} />
                </div>
                <span className="text-[11px] text-gray-400">{item.label}</span>
              </div>
            ))}
          </div>
        </div>

        {selectedPon && (
          <div className="ao-card p-4">
            <h3 className="text-sm font-semibold text-foreground">PON {selectedPon.slot}/{selectedPon.port + 1}</h3>
            <PonOptical oltId={olt.id} slot={selectedPon.slot} port={selectedPon.port} />
          </div>
        )}

        {/* ── Per-port detail table ── */}
        {Object.keys(portStats).length > 0 && (
          <div className="ao-card p-4">
            <h3 className="text-sm font-semibold mb-3 text-foreground">Detail Per Port PON</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2">
              {Object.entries(portStats)
                .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
                .map(([portKey, s]) => {
                  const [slotPart, portPart] = portKey.split('/');
                  const displayLabel = `${slotPart}/${parseInt(portPart, 10) + 1}`;
                  const isEmpty = s.total === 0;
                  const pct = s.total > 0 ? (s.online / s.total) * 100 : 0;
                  const avgRx = s.rxPowers.length > 0 ? (s.rxPowers.reduce((a, b) => a + b, 0) / s.rxPowers.length).toFixed(1) : null;
                  return (
                    <div key={portKey} className={`border border-border rounded-lg p-2.5 ${isEmpty ? 'opacity-60' : ''}`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-xs font-semibold text-muted-foreground">PON {displayLabel}</span>
                        {!isEmpty && (
                          <span className={`text-[11px] font-bold ${pct === 100 ? 'text-green-600' : pct === 0 ? 'text-red-600' : 'text-orange-500'}`}>
                            {s.online}/{s.total}
                          </span>
                        )}
                      </div>
                      {isEmpty ? (
                        <div className="text-[11px] text-gray-400 text-center py-1.5">No ONU</div>
                      ) : (
                        <>
                          <div className="w-full bg-muted rounded-full h-1.5 mb-1">
                            <div
                              className={`h-1.5 rounded-full ${pct === 100 ? 'bg-green-500' : pct === 0 ? 'bg-red-500' : 'bg-orange-400'}`}
                              style={{ width: `${Math.max(pct, 5)}%` }}
                            />
                          </div>
                          <div className="flex justify-between text-[11px] text-gray-400 gap-2">
                            <span>{s.total} ONU{s.unregistered > 0 ? ` · ${s.unregistered} unreg` : ''}</span>
                            {avgRx && <span>{avgRx} dBm</span>}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </div>
    );
}

type ZteServiceTemplate = 'basic' | 'zte_full' | 'huawei_full' | 'fiberhome_veip';

interface RegisterMetadata {
  onuTypes: string[];
  tcontProfiles: string[];
  trafficProfiles: string[];
  suggestedOnuId: number | null;
  detectedOnuType: string | null;
}

interface RegisterModalProps {
  oltId: string;
  onu: ONU;
  vendor: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

function ONURegisterModal({ oltId, onu, vendor, onClose, onSuccess }: RegisterModalProps) {
  const v = (vendor ?? 'zte').toLowerCase();
  const isHuawei     = v === 'huawei';
  const isFiberHome  = v === 'fiberhome';
  const isZTE        = !isHuawei && !isFiberHome;

  const [onuType,       setOnuType]       = useState(onu.onuType ?? '');
  const [vlan,          setVlan]          = useState(100);
  const [serviceTemplate, setServiceTemplate] = useState<ZteServiceTemplate>('basic');
  const [tcontProfile,  setTcontProfile]  = useState('1G');
  const [trafficProfile, setTrafficProfile] = useState('');
  const [description,   setDescription]   = useState('');
  const [onuId,         setOnuId]         = useState(onu.onuId ?? 1);
  const [primaryVlan, setPrimaryVlan] = useState(30);
  const [secondaryVlan, setSecondaryVlan] = useState(151);
  const [mgmtVlan, setMgmtVlan] = useState(1010);
  const [internetVlan, setInternetVlan] = useState(30);
  const [voipVlan, setVoipVlan] = useState(151);
  const [vlanProfile, setVlanProfile] = useState('genieacs');
  const [pppoeUsername, setPppoeUsername] = useState('');
  const [pppoePassword, setPppoePassword] = useState('');
  const [enableDualSsid, setEnableDualSsid] = useState(true);
  const [ssid1Name, setSsid1Name] = useState('');
  const [ssid1Password, setSsid1Password] = useState('12345678');
  const [ssid1Auth, setSsid1Auth] = useState('wpa2');
  const [ssid2Name, setSsid2Name] = useState('');
  const [ssid2Password, setSsid2Password] = useState('');
  const [ssid2Auth, setSsid2Auth] = useState('open');
  const [enableTr069, setEnableTr069] = useState(true);
  const [tr069Vlan, setTr069Vlan] = useState(100);
  const [acsUrl, setAcsUrl] = useState('http://192.168.54.254:7547');
  const [acsUsername, setAcsUsername] = useState('acs');
  const [acsPassword, setAcsPassword] = useState('acs');
  const [enableFirewall, setEnableFirewall] = useState(true);
  const [firewallLevel, setFirewallLevel] = useState('low');
  const [enableSecurityMgmt, setEnableSecurityMgmt] = useState(true);
  // Huawei-specific
  const [lineProfileId, setLineProfileId] = useState(1);
  const [srvProfileId,  setSrvProfileId]  = useState(1);
  // FiberHome-specific
  const [profileName,   setProfileName]   = useState('default');

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadata, setMetadata] = useState<RegisterMetadata>({
    onuTypes: [],
    tcontProfiles: [],
    trafficProfiles: [],
    suggestedOnuId: null,
    detectedOnuType: onu.onuType ?? null,
  });

  const ponPort = onu.port + 1;
  const effectiveOnuType = onuType || metadata.detectedOnuType || metadata.onuTypes[0] || (isZTE ? 'All' : isFiberHome ? 'default' : '');
  const effectiveTrafficProfile = trafficProfile || metadata.trafficProfiles[0] || '';

  useEffect(() => {
    let active = true;
    setMetadataLoading(true);

    apiAdmin<{ success?: boolean; error?: string; metadata?: { onuTypes?: string[]; tcontProfiles?: string[]; trafficProfiles?: string[]; suggestedOnuId?: number | null; detectedOnuType?: string | null } }>(`/api/olt/${oltId}/onus/register?frame=${onu.frame}&slot=${onu.slot}&port=${onu.port}&onuId=${onu.onuId}&serialNumber=${encodeURIComponent(onu.serialNumber ?? '')}`)
      .then(async json => {
        if (!json.success) throw new Error(json.error ?? 'Failed to load register metadata');
        if (!active) return;

        const nextMetadata: RegisterMetadata = {
          onuTypes: json.metadata?.onuTypes ?? [],
          tcontProfiles: json.metadata?.tcontProfiles ?? [],
          trafficProfiles: json.metadata?.trafficProfiles ?? [],
          suggestedOnuId: json.metadata?.suggestedOnuId ?? null,
          detectedOnuType: json.metadata?.detectedOnuType ?? null,
        };

        setMetadata(nextMetadata);
        if (nextMetadata.suggestedOnuId) setOnuId(nextMetadata.suggestedOnuId);
        if (!onuType) setOnuType(nextMetadata.detectedOnuType ?? nextMetadata.onuTypes[0] ?? '');
        if (isZTE && nextMetadata.tcontProfiles.length > 0) setTcontProfile(nextMetadata.tcontProfiles[0]);
        if (isZTE && nextMetadata.trafficProfiles.length > 0) setTrafficProfile(nextMetadata.trafficProfiles[0]);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setResult({ ok: false, msg: error instanceof Error ? error.message : String(error) });
      })
      .finally(() => {
        if (active) setMetadataLoading(false);
      });

    return () => {
      active = false;
    };
  }, [isZTE, oltId, onu.frame, onu.onuId, onu.port, onu.serialNumber, onu.slot]);

  const handleSubmit = async () => {
    setLoading(true);
    setResult(null);
    try {
      const data = await apiAdmin<{ success?: boolean; message?: string; error?: string }>(`/api/olt/${oltId}/onus/register`, {
        method: 'POST',
        body: JSON.stringify({
          frame: onu.frame,
          slot:  onu.slot,
          port:  onu.port,
          onuId,
          serialNumber: onu.serialNumber,
          onuType: effectiveOnuType,
          vlan,
          description: description || undefined,
          serviceTemplate,
          // ZTE
          tcontProfile,
          trafficProfile: effectiveTrafficProfile || undefined,
          primaryVlan,
          secondaryVlan,
          mgmtVlan,
          internetVlan,
          voipVlan,
          vlanProfile,
          pppoeUsername,
          pppoePassword,
          enableDualSsid,
          ssid1Name,
          ssid1Password,
          ssid1Auth,
          ssid2Name,
          ssid2Password,
          ssid2Auth,
          enableTr069,
          tr069Vlan,
          acsUrl,
          acsUsername,
          acsPassword,
          enableFirewall,
          firewallLevel,
          enableSecurityMgmt,
          // Huawei
          lineProfileId,
          srvProfileId,
          // FiberHome
          profileName,
        }),
      });
      if (data.success) {
        setResult({ ok: true, msg: data.message ?? 'Registration successful' });
        setTimeout(() => { onSuccess(); onClose(); }, 1500);
      } else {
        setResult({ ok: false, msg: data.error ?? 'Registration failed' });
      }
    } catch (e: unknown) {
      setResult({ ok: false, msg: e instanceof Error ? e.message : String(e) });
    } finally {
      setLoading(false);
    }
  };

  // Build command preview per vendor
  const zteTemplatePreview = serviceTemplate === 'zte_full' ? [
    `interface gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onuId}`,
    ...(description ? [`  name ${description}`, `  description ${description}`] : []),
    `  tcont 1 name VLAN${String(primaryVlan).padStart(4, '0')} profile ${tcontProfile}`,
    `  tcont 2 name VLAN${secondaryVlan} profile ${tcontProfile}`,
    '  gemport 1 tcont 1',
    ...(effectiveTrafficProfile ? [`  gemport 1 traffic-limit downstream ${effectiveTrafficProfile}`] : []),
    '  gemport 2 tcont 2',
    ...(effectiveTrafficProfile ? [`  gemport 2 traffic-limit downstream ${effectiveTrafficProfile}`] : []),
    `  service-port 1 vport 1 user-vlan ${primaryVlan} vlan ${primaryVlan}`,
    `  service-port 2 vport 2 user-vlan ${secondaryVlan} vlan ${secondaryVlan}`,
    'exit',
    `pon-onu-mng gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onuId}`,
    `  service VLAN${String(primaryVlan).padStart(4, '0')} gemport 1 iphost 1 vlan ${primaryVlan}`,
    `  service VLAN${secondaryVlan} gemport 2 vlan ${secondaryVlan}`,
    '  vlan port veip_1 mode hybrid',
    '  vlan port veip_1 vlan 1',
    ...(pppoeUsername && pppoePassword ? [`  pppoe 1 nat enable user ${pppoeUsername} password ${pppoePassword}`] : []),
    `  vlan port eth_0/1 mode tag vlan ${primaryVlan}`,
    `  vlan port eth_0/2 mode tag vlan ${primaryVlan}`,
    `  vlan port eth_0/3 mode tag vlan ${primaryVlan}`,
    `  vlan port eth_0/4 mode tag vlan ${primaryVlan}`,
    `  vlan port wifi_0/1 mode tag vlan ${primaryVlan}`,
    ...(enableDualSsid ? [`  vlan port wifi_0/2 mode tag vlan ${secondaryVlan}`] : []),
    ...(ssid1Name ? [`  wifi ssid 1 name ${ssid1Name}`, `  wifi ssid 1 auth ${ssid1Auth === 'wpa' ? 'wpa-psk' : 'wpa2-psk'}`, ...(ssid1Password ? [`  wifi ssid 1 wpakey ${ssid1Password}`] : []), `  wifi ssid 1 bindvlan ${primaryVlan}`, '  wifi ssid 1 enable'] : []),
    ...(enableDualSsid && ssid2Name ? [`  wifi ssid 2 name ${ssid2Name}`, ...(ssid2Auth === 'open' ? ['  wifi ssid 2 auth open'] : [`  wifi ssid 2 auth ${ssid2Auth === 'wpa' ? 'wpa-psk' : 'wpa2-psk'}`]), ...(ssid2Auth !== 'open' && ssid2Password ? [`  wifi ssid 2 wpakey ${ssid2Password}`] : []), `  wifi ssid 2 bindvlan ${secondaryVlan}`, '  wifi ssid 2 enable'] : []),
    ...(enableFirewall ? [`  firewall enable level ${firewallLevel} anti-hack disable`] : []),
    ...(enableTr069 ? ['  tr069-mgmt 1 state unlock', `  tr069-mgmt 1 acs ${acsUrl} validate basic username ${acsUsername} password ${acsPassword}`] : []),
    ...(enableSecurityMgmt ? ['  security-mgmt 1 state enable mode forward'] : []),
    '  wan 1 service internet host 1',
    'exit',
  ] : serviceTemplate === 'huawei_full' ? [
    `interface gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onuId}`,
    ...(description ? [`  name ${description}`, `  description ${description}`] : []),
    `  tcont 1 profile ${tcontProfile}`,
    '  gemport 1 tcont 1',
    ...(effectiveTrafficProfile ? [`  gemport 1 traffic-limit downstream ${effectiveTrafficProfile}`] : []),
    `  service-port 1 vport 1 user-vlan ${mgmtVlan} vlan ${mgmtVlan}`,
    `  service-port 2 vport 1 user-vlan ${internetVlan} vlan ${internetVlan}`,
    `  service-port 3 vport 1 user-vlan ${voipVlan} vlan ${voipVlan}`,
    'exit',
    `pon-onu-mng gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onuId}`,
    '  service ServiceONU1 gemport 1',
    `  wan-ip 1 mode dhcp vlan-profile ${vlanProfile} host 1`,
    'exit',
  ] : serviceTemplate === 'fiberhome_veip' ? [
    `interface gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onuId}`,
    ...(description ? [`  name ${description}`, `  description ${description}`] : []),
    `  tcont 1 profile ${tcontProfile}`,
    `  tcont 2 profile ${tcontProfile}`,
    `  tcont 3 profile ${tcontProfile}`,
    '  gemport 1 tcont 1',
    '  gemport 2 tcont 2',
    '  gemport 3 tcont 3',
    `  service-port 1 vport 1 user-vlan ${tr069Vlan} vlan ${tr069Vlan}`,
    `  service-port 2 vport 2 user-vlan ${internetVlan} vlan ${internetVlan}`,
    `  service-port 3 vport 3 user-vlan ${voipVlan} vlan ${voipVlan}`,
    'exit',
    `pon-onu-mng gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onuId}`,
    `  service 1 gemport 1 vlan ${tr069Vlan}`,
    `  service 2 gemport 2 vlan ${internetVlan}`,
    `  service 3 gemport 3 vlan ${voipVlan}`,
    '  vlan port veip_1 mode hybrid',
    '  tr069-mgmt 1 state unlock',
    `  tr069-mgmt 1 acs ${acsUrl} validate basic username ${acsUsername} password ${acsPassword}`,
    `  vlan port wifi_0/1 mode tag vlan ${internetVlan}`,
    `  vlan port eth_0/1 mode tag vlan ${internetVlan}`,
    `  vlan port eth_0/2 mode tag vlan ${internetVlan}`,
    `  vlan port eth_0/3 mode tag vlan ${internetVlan}`,
    `  vlan port eth_0/4 mode tag vlan ${internetVlan}`,
    'exit',
  ] : [
    `interface gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onuId}`,
    ...(description ? [`  name ${description}`, `  description ${description}`] : []),
    `  tcont 1 profile ${tcontProfile}`,
    '  gemport 1 tcont 1',
    `  service-port 1 vport 1 user-vlan ${vlan} vlan ${vlan}`,
    'exit',
  ];

  const cmdPreview = isHuawei ? [
    'enable',
    'config',
    `interface gpon ${onu.frame}/${onu.slot}`,
    `  ont add ${ponPort} ${onuId} sn-auth ${onu.serialNumber ?? '???'} omci ont-lineprofile-id ${lineProfileId} ont-srvprofile-id ${srvProfileId}${description ? ` desc ${description}` : ''}`,
    'quit',
    `service-port 1 vlan ${vlan} gpon ${onu.frame}/${onu.slot}/${ponPort} ont ${onuId} gemport 0 multi-service user-vlan ${vlan} tag-transform translate`,
    'quit',
  ] : isFiberHome ? [
    'enable',
    'config',
    `interface gpon-olt_${onu.frame}/${onu.slot}/${ponPort}`,
    `  onu add ${onuId} type ${effectiveOnuType || 'TYPE'} sn ${onu.serialNumber ?? '???'}`,
    `  onu ${onuId} profile ${profileName}`,
    `  onu ${onuId} vlan ${vlan} mode translate`,
    ...(description ? [`  onu ${onuId} description ${description}`] : []),
    '  commit',
    'exit',
  ] : [
    'configure terminal',
    `interface gpon-olt_${onu.frame}/${onu.slot}/${ponPort}`,
    `  onu ${onuId} type ${effectiveOnuType || 'All'} sn ${onu.serialNumber ?? '???'}`,
    'exit',
    ...zteTemplatePreview,
    'end',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm">
      <div className="bg-card rounded-[20px] shadow-[0_24px_60px_-20px_rgb(15_23_42/0.35)] w-full max-w-md mx-4 overflow-hidden max-h-[90dvh] flex flex-col border border-border">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b dark:border-border bg-green-50 dark:bg-green-950 flex-shrink-0">
          <div>
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <Plus className="h-4 w-4 text-green-600" /> Register ONU
              <span className="text-xs font-normal text-gray-500 ml-1">{v}</span>
            </h2>
            <p className="text-xs text-gray-500 mt-0.5 font-mono">
              PON {onu.frame}/{onu.slot}/{ponPort} · ONU ID {onuId}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body - scrollable */}
        <div className="min-h-0 flex-1 p-5 space-y-4 overflow-y-auto overscroll-contain">
          {/* Serial number (read-only) */}
          <div>
            <Label className="text-xs text-gray-500">Serial Number (OLT detected)</Label>
            <div className="mt-1 px-3 py-2 bg-muted rounded-md font-mono text-sm text-muted-foreground">
              {onu.serialNumber ?? <span className="text-yellow-600">Unknown - no serial via SNMP (enter manually)</span>}
            </div>
          </div>

          {/* ONU ID */}
          <div>
            <Label className="text-xs text-gray-500">ONU ID (1-128)</Label>
            <Input type="number" min={1} max={128} value={onuId}
              onChange={e => setOnuId(parseInt(e.target.value) || 1)}
              className="mt-1 font-mono caret-gray-900 dark:caret-white" />
            {metadata.suggestedOnuId && (
              <p className="text-xs text-gray-400 mt-1">Suggested from OLT: {metadata.suggestedOnuId}</p>
            )}
          </div>

          {/* ── ZTE-only fields ── */}
          {isZTE && (<>
            <div>
              <Label className="text-xs text-gray-500">Config Template</Label>
              <Select value={serviceTemplate} onValueChange={(value) => setServiceTemplate(value as ZteServiceTemplate)}>
                <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="basic">Basic register</SelectItem>
                  <SelectItem value="zte_full">ZTE Full</SelectItem>
                  <SelectItem value="huawei_full">Huawei Full</SelectItem>
                  <SelectItem value="fiberhome_veip">Fiberhome VEIP</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-gray-400 mt-1">Flow diambil dari onu_register_wizard.py pada OLT C320 V2.1.1.</p>
            </div>
            <div>
              <Label className="text-xs text-gray-500">ONU Type</Label>
              {metadata.onuTypes.length > 0 ? (
                <Select value={effectiveOnuType} onValueChange={setOnuType}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {metadata.onuTypes.map(type => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={onuType} onChange={e => setOnuType(e.target.value)} placeholder="ONU type from OLT" className="mt-1 font-mono" />
              )}
              <p className="text-xs text-gray-400 mt-1">Loaded live from OLT running-config.</p>
            </div>
            <div>
              <Label className="text-xs text-gray-500">TCONT Profile (bandwidth)</Label>
              {metadata.tcontProfiles.length > 0 ? (
                <Select value={tcontProfile} onValueChange={setTcontProfile}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {metadata.tcontProfiles.map(profile => (
                      <SelectItem key={profile} value={profile}>{profile}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={tcontProfile} onChange={e => setTcontProfile(e.target.value)} placeholder="TCONT profile" className="mt-1 font-mono" />
              )}
            </div>

            {serviceTemplate === 'basic' && (
              <div>
                <Label className="text-xs text-gray-500">Service VLAN</Label>
                <Input type="number" min={1} max={4094} value={vlan}
                  onChange={e => setVlan(parseInt(e.target.value) || 100)}
                  className="mt-1 font-mono caret-gray-900 dark:caret-white" />
              </div>
            )}

            {(serviceTemplate === 'zte_full' || serviceTemplate === 'huawei_full') && (
              <div>
                <Label className="text-xs text-gray-500">Traffic Profile</Label>
                {metadata.trafficProfiles.length > 0 ? (
                  <Select value={effectiveTrafficProfile} onValueChange={setTrafficProfile}>
                    <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {metadata.trafficProfiles.map(profile => (
                        <SelectItem key={profile} value={profile}>{profile}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input value={trafficProfile} onChange={e => setTrafficProfile(e.target.value)} placeholder="Traffic profile" className="mt-1 font-mono" />
                )}
              </div>
            )}

            {serviceTemplate === 'zte_full' && (
              <div className="rounded-lg border border-border p-4 space-y-4">
                <div className="text-xs font-semibold text-muted-foreground">ZTE Full Template</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">Primary VLAN</Label>
                    <Input type="number" min={1} max={4094} value={primaryVlan} onChange={e => setPrimaryVlan(parseInt(e.target.value) || 30)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Secondary VLAN</Label>
                    <Input type="number" min={1} max={4094} value={secondaryVlan} onChange={e => setSecondaryVlan(parseInt(e.target.value) || 151)} className="mt-1 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">PPPoE Username</Label>
                    <Input value={pppoeUsername} onChange={e => setPppoeUsername(e.target.value)} className="mt-1 font-mono" placeholder="optional" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">PPPoE Password</Label>
                    <Input value={pppoePassword} onChange={e => setPppoePassword(e.target.value)} className="mt-1 font-mono" placeholder="optional" />
                  </div>
                </div>
                <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2">
                  <div>
                    <div className="text-sm text-foreground">Dual SSID</div>
                    <div className="text-xs text-gray-500">Aktifkan SSID kedua di VLAN sekunder.</div>
                  </div>
                  <Switch checked={enableDualSsid} onCheckedChange={setEnableDualSsid} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">SSID 1 Name</Label>
                    <Input value={ssid1Name} onChange={e => setSsid1Name(e.target.value)} className="mt-1 font-mono" placeholder="optional" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">SSID 1 Password</Label>
                    <Input value={ssid1Password} onChange={e => setSsid1Password(e.target.value)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">SSID 1 Auth</Label>
                    <Select value={ssid1Auth} onValueChange={setSsid1Auth}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="wpa2">WPA2-PSK</SelectItem>
                        <SelectItem value="wpa">WPA-PSK</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                {enableDualSsid && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <Label className="text-xs text-gray-500">SSID 2 Name</Label>
                      <Input value={ssid2Name} onChange={e => setSsid2Name(e.target.value)} className="mt-1 font-mono" placeholder="optional" />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">SSID 2 Password</Label>
                      <Input value={ssid2Password} onChange={e => setSsid2Password(e.target.value)} className="mt-1 font-mono" placeholder="only for WPA/WPA2" />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">SSID 2 Auth</Label>
                      <Select value={ssid2Auth} onValueChange={setSsid2Auth}>
                        <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="wpa2">WPA2-PSK</SelectItem>
                          <SelectItem value="wpa">WPA-PSK</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2">
                  <div>
                    <div className="text-sm text-foreground">TR-069</div>
                    <div className="text-xs text-gray-500">Tambahkan ACS provisioning seperti wizard reference.</div>
                  </div>
                  <Switch checked={enableTr069} onCheckedChange={setEnableTr069} />
                </div>
                {enableTr069 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <Label className="text-xs text-gray-500">ACS URL</Label>
                      <Input value={acsUrl} onChange={e => setAcsUrl(e.target.value)} className="mt-1 font-mono" />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">ACS Username</Label>
                      <Input value={acsUsername} onChange={e => setAcsUsername(e.target.value)} className="mt-1 font-mono" />
                    </div>
                    <div>
                      <Label className="text-xs text-gray-500">ACS Password</Label>
                      <Input value={acsPassword} onChange={e => setAcsPassword(e.target.value)} className="mt-1 font-mono" />
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2">
                  <div>
                    <div className="text-sm text-foreground">Firewall</div>
                    <div className="text-xs text-gray-500">Tambahkan firewall enable level ... anti-hack disable.</div>
                  </div>
                  <Switch checked={enableFirewall} onCheckedChange={setEnableFirewall} />
                </div>
                {enableFirewall && (
                  <div>
                    <Label className="text-xs text-gray-500">Firewall Level</Label>
                    <Select value={firewallLevel} onValueChange={setFirewallLevel}>
                      <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="low">low</SelectItem>
                        <SelectItem value="medium">medium</SelectItem>
                        <SelectItem value="high">high</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
                <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2">
                  <div>
                    <div className="text-sm text-foreground">Security Management</div>
                    <div className="text-xs text-gray-500">Tambahkan security-mgmt forward mode.</div>
                  </div>
                  <Switch checked={enableSecurityMgmt} onCheckedChange={setEnableSecurityMgmt} />
                </div>
              </div>
            )}

            {serviceTemplate === 'huawei_full' && (
              <div className="rounded-lg border border-border p-4 space-y-4">
                <div className="text-xs font-semibold text-muted-foreground">Huawei Full Template</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">Mgmt VLAN</Label>
                    <Input type="number" min={1} max={4094} value={mgmtVlan} onChange={e => setMgmtVlan(parseInt(e.target.value) || 1010)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Internet VLAN</Label>
                    <Input type="number" min={1} max={4094} value={internetVlan} onChange={e => setInternetVlan(parseInt(e.target.value) || 30)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">VoIP VLAN</Label>
                    <Input type="number" min={1} max={4094} value={voipVlan} onChange={e => setVoipVlan(parseInt(e.target.value) || 151)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">VLAN Profile</Label>
                    <Input value={vlanProfile} onChange={e => setVlanProfile(e.target.value || 'genieacs')} className="mt-1 font-mono" />
                  </div>
                </div>
              </div>
            )}

            {serviceTemplate === 'fiberhome_veip' && (
              <div className="rounded-lg border border-border p-4 space-y-4">
                <div className="text-xs font-semibold text-muted-foreground">Fiberhome VEIP Template</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs text-gray-500">TR-069 VLAN</Label>
                    <Input type="number" min={1} max={4094} value={tr069Vlan} onChange={e => setTr069Vlan(parseInt(e.target.value) || 100)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Internet VLAN</Label>
                    <Input type="number" min={1} max={4094} value={internetVlan} onChange={e => setInternetVlan(parseInt(e.target.value) || 30)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">VoIP VLAN</Label>
                    <Input type="number" min={1} max={4094} value={voipVlan} onChange={e => setVoipVlan(parseInt(e.target.value) || 151)} className="mt-1 font-mono" />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <Label className="text-xs text-gray-500">ACS URL</Label>
                    <Input value={acsUrl} onChange={e => setAcsUrl(e.target.value)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">ACS Username</Label>
                    <Input value={acsUsername} onChange={e => setAcsUsername(e.target.value)} className="mt-1 font-mono" />
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">ACS Password</Label>
                    <Input value={acsPassword} onChange={e => setAcsPassword(e.target.value)} className="mt-1 font-mono" />
                  </div>
                </div>
              </div>
            )}
          </>)}

          {(!isZTE || serviceTemplate === 'basic') && (
            <div>
              <Label className="text-xs text-gray-500">Service VLAN</Label>
              <Input type="number" min={1} max={4094} value={vlan}
                onChange={e => setVlan(parseInt(e.target.value) || 100)}
                className="mt-1 font-mono caret-gray-900 dark:caret-white" />
            </div>
          )}

          {/* ── Huawei-only fields ── */}
          {isHuawei && (<>
            <div>
              <Label className="text-xs text-gray-500">ONT Line Profile ID</Label>
              <Input type="number" min={1} value={lineProfileId}
                onChange={e => setLineProfileId(parseInt(e.target.value) || 1)}
                className="mt-1 font-mono" />
              <p className="text-xs text-gray-400 mt-1">ont-lineprofile-id - defines GEM/TCONT mapping</p>
            </div>
            <div>
              <Label className="text-xs text-gray-500">ONT Service Profile ID</Label>
              <Input type="number" min={1} value={srvProfileId}
                onChange={e => setSrvProfileId(parseInt(e.target.value) || 1)}
                className="mt-1 font-mono" />
              <p className="text-xs text-gray-400 mt-1">ont-srvprofile-id - defines port/service config</p>
            </div>
          </>)}

          {/* ── FiberHome-only fields ── */}
          {isFiberHome && (<>
            <div>
              <Label className="text-xs text-gray-500">ONU Type</Label>
              {metadata.onuTypes.length > 0 ? (
                <Select value={effectiveOnuType} onValueChange={setOnuType}>
                  <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {metadata.onuTypes.map(type => (
                      <SelectItem key={type} value={type}>{type}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input value={onuType} onChange={e => setOnuType(e.target.value)} placeholder="ONU type from OLT" className="mt-1 font-mono" />
              )}
            </div>
            <div>
              <Label className="text-xs text-gray-500">Service Profile Name</Label>
              <Input value={profileName}
                onChange={e => setProfileName(e.target.value || 'default')}
                placeholder="default"
                className="mt-1 font-mono" />
              <p className="text-xs text-gray-400 mt-1">Must match a profile already configured on the OLT</p>
            </div>
          </>)}

          {/* Description */}
          <div>
            <Label className="text-xs text-gray-500">Description / Customer Name (optional)</Label>
            <Input value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="e.g. customer-name"
              className="mt-1" />
          </div>

          <div className="rounded-md border border-border bg-muted p-3 text-xs text-gray-500 space-y-1">
            <div>Detected ONU type: <span className="font-mono text-foreground">{metadata.detectedOnuType ?? onu.onuType ?? '-'}</span></div>
            {isZTE && <div>Template: <span className="font-mono text-foreground">{serviceTemplate}</span></div>}
            <div>Metadata source: <span className="font-mono text-foreground">{metadataLoading ? 'Loading from OLT...' : 'Live OLT query'}</span></div>
          </div>

          {/* Command preview */}
          <div className="bg-gray-950 dark:bg-black rounded-md border border-gray-800 p-3 text-xs font-mono text-green-400 space-y-0.5 select-text">
            <div className="text-gray-500 mb-1.5 text-[11px]">Telnet preview · {v}</div>
            {cmdPreview.map((line, i) => (
              <div key={i} className="leading-5">{line}</div>
            ))}
            <div className="flex items-center gap-0.5 mt-1">
              <span className="text-green-400 opacity-70">#</span>
              <span className="inline-block w-2 h-3.5 bg-green-400 opacity-70 ml-0.5 animate-pulse" />
            </div>
          </div>

          {/* Result */}
          {result && (
            <div className={`px-3 py-2 rounded-md text-sm ${result.ok
              ? 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-400'
              : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-400'}`}>
              {result.ok ? '✓ ' : '✗ '}{result.msg}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 px-5 py-4 border-t dark:border-border flex-shrink-0">
          <Button variant="outline" onClick={onClose} disabled={loading}>Cancel</Button>
          <Button
            onClick={handleSubmit}
            disabled={loading || metadataLoading || !onu.serialNumber || (isZTE || isFiberHome ? !effectiveOnuType : false)}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            {loading
              ? <><RefreshCw className="h-3 w-3 mr-2 animate-spin" /> Registering…</>
              : <><Plus className="h-3 w-3 mr-1" /> Register ONU</>}
          </Button>
        </div>
      </div>
    </div>
  );
}

interface ServicePort {
  servicePort: string | number;
  vport: string | number;
  userVlan: string | number;
  vlan: string | number;
}

interface OnuDetailResponse {
  success?: boolean;
  /** Kenapa detail langsung dari OLT tidak dibaca: 'vendor' (perintah khusus ZTE) atau 'telnet_off'. */
  liveDetail?: { skipped?: 'vendor' | 'telnet_off' | null; vendor?: string | null };
  telnet?: {
    interface?: string;
    detail?: { parsed?: Record<string, unknown>; summary?: Record<string, unknown>; raw?: string };
    config?: { summary?: Record<string, unknown> & { servicePorts?: ServicePort[] }; raw?: string };
    optical?: { raw?: string };
  };
  onu?: {
    customer?: {
      name?: string;
      username?: string;
      phone?: string | null;
      profile?: { name?: string } | null;
      area?: { name?: string } | null;
      odpAssignment?: { odp?: { name?: string }; portNumber?: number | string | null } | null;
      status?: string;
    } | null;
  };
}

/**
 * Rx power grading for GPON ONUs. Receivers saturate above about -8 dBm and
 * lose sync below about -28 dBm, so a reading above -8 is flagged rather than
 * praised (a +5 dBm value is a bad reading or an overloaded receiver).
 */
function gradeRxPower(rx: number | null): { label: string; tone: string } {
  if (rx === null || Number.isNaN(rx)) return { label: 'Tidak terbaca', tone: 'text-muted-foreground' };
  if (rx > -8) return { label: 'Terlalu kuat', tone: 'text-orange-700 dark:text-orange-400' };
  if (rx >= -20) return { label: 'Sangat baik', tone: 'text-green-700 dark:text-green-400' };
  if (rx >= -25) return { label: 'Baik', tone: 'text-blue-700 dark:text-blue-400' };
  if (rx >= -27) return { label: 'Lemah', tone: 'text-yellow-700 dark:text-yellow-400' };
  return { label: 'Kritis', tone: 'text-red-700 dark:text-red-400' };
}

/** A value worth showing: drops null, empty strings and the OLT's own placeholders. */
function present(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = Array.isArray(v) ? v.join(', ') : String(v).trim();
  return s && !/^(n\/a|-|none|null|undefined)$/i.test(s) ? s : null;
}

/**
 * Lokasi ONU seperti yang tertulis di CLI OLT. Untuk ZTE, database menyimpan
 * port PON mulai dari 0 (lihat backend lib/olt/vendors/zte.ts), sedangkan
 * CLI dan header detail ONU mulai dari 1.
 */
function onuLocation(onu: { frame: number; slot: number; port: number; onuId: number }, vendor?: string | null): string {
  const zte = !vendor || vendor.toLowerCase() === 'zte';
  return `${onu.frame}/${onu.slot}/${zte ? onu.port + 1 : onu.port}:${onu.onuId}`;
}

/**
 * SN dan MAC ONU dengan label. Di EPON (mis. Hioso) MAC adalah identitas ONU
 * dan disimpan juga sebagai SN; bila keduanya sama ditulis satu baris "SN / MAC".
 */
function OnuIdentity({ onu }: { onu: Pick<ONU, 'serialNumber' | 'macAddress'> }) {
  const sn = onu.serialNumber?.trim() || null;
  const mac = onu.macAddress?.trim() || null;
  const same = sn && mac && sn.toUpperCase() === mac.toUpperCase();
  const row = (label: string, value: string | null) => (
    <div className="flex min-w-0 items-baseline gap-1.5 text-xs">
      <span className="shrink-0 text-[11px] text-muted-foreground">{label}</span>
      {value
        ? <span className="break-all font-mono font-semibold text-foreground">{value}</span>
        : <span className="font-mono text-yellow-600 dark:text-yellow-400">N/A</span>}
    </div>
  );
  if (same) return row('SN / MAC', sn);
  return (
    <div className="space-y-0.5">
      {row('SN', sn)}
      {mac && row('MAC', mac)}
    </div>
  );
}

function DetailRows({ rows }: { rows: Array<[string, unknown, { mono?: boolean }?]> }) {
  const visible = rows.map(([label, value, opt]) => [label, present(value), opt] as const).filter(([, v]) => v !== null);
  if (visible.length === 0) return null;
  return (
    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6">
      {visible.map(([label, value, opt]) => (
        <div key={label} className="flex items-baseline justify-between gap-3 py-2 border-b border-border/60 min-w-0">
          <dt className="text-xs text-muted-foreground shrink-0">{label}</dt>
          <dd className={`text-sm text-foreground text-right break-all ${opt?.mono ? 'font-mono' : 'font-medium'}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DetailSection({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function ONUDetailModal({ oltId, onu, vendor, onClose }: { oltId: string; onu: ONU; vendor?: string | null; onClose: () => void }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<OnuDetailResponse | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/olt/${oltId}/onus/${onu.id}/detail`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error ?? 'Detail ONU gagal dimuat');
        if (!cancelled) setDetail(json as OnuDetailResponse);
      })
      .catch((e: unknown) => { if (!cancelled) setError(e instanceof Error ? e.message : String(e)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [oltId, onu.id, attempt]);

  // Escape closes, like every other dialog in the panel.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const parsed = detail?.telnet?.detail?.parsed ?? {};
  const summary = detail?.telnet?.detail?.summary ?? {};
  const config = detail?.telnet?.config?.summary ?? {};
  const customer = detail?.onu?.customer ?? null;
  const iface = detail?.telnet?.interface ?? onuLocation(onu, vendor);
  const serial = present(parsed['Serial number']) ?? onu.serialNumber;
  const unregistered = onu.status === 'auth_failed' || onu.status === 'unregistered';

  const state = present(parsed['Phase state']) ?? present(parsed.State) ?? (unregistered ? 'Belum terdaftar' : onu.status.replace(/_/g, ' '));
  const online = /working|online/i.test(state);
  const rx = gradeRxPower(onu.rxPower);
  const distance = present(parsed['ONU Distance']) ?? (onu.distance !== null ? `${onu.distance} m` : null);
  const uptime = present(parsed['Online Duration']);
  const title = customer?.name ?? present(parsed.Name) ?? onu.description ?? serial ?? 'ONU';

  const servicePorts = Array.isArray(config.servicePorts) ? (config.servicePorts as ServicePort[]) : [];
  const hasService = servicePorts.length > 0 || [config.serviceVlans, config.tcontProfiles, config.downstreamProfiles].some((v) => present(v));
  const detailRaw = detail?.telnet?.detail?.raw?.trim();
  const configRaw = (detail?.telnet?.config?.raw || detail?.telnet?.optical?.raw)?.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/45 dark:bg-black/60 p-0 sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="onu-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-card text-foreground w-full sm:max-w-3xl max-h-[92dvh] sm:max-h-[90vh] sm:rounded-xl rounded-t-xl border border-border shadow-xl flex flex-col overflow-hidden"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-4 pb-3 border-b border-border">
          <div className="min-w-0">
            <h2 id="onu-detail-title" className="text-base font-semibold truncate">{title}</h2>
            <p className="text-xs text-muted-foreground mt-0.5 font-mono break-all">
              {iface}{serial ? ` · ${serial}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail ONU"
            autoFocus
            className="shrink-0 -mr-1 p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        {/* min-h-0: tanpa ini isi flex tidak menyusut, terpotong oleh overflow-hidden, dan tidak bisa di-scroll */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] space-y-6">
          {/* Condition first: it's what the technician opens this for. Shown from
              stored poll data immediately; the OLT query below fills the rest. */}
          <section aria-label="Kondisi ONU" className="grid grid-cols-2 sm:grid-cols-4 gap-y-4 rounded-lg bg-muted/50 px-4 py-3">
            <div>
              <div className="text-xs text-muted-foreground">Status</div>
              <div className={`mt-1 text-sm font-semibold capitalize ${unregistered ? 'text-yellow-700 dark:text-yellow-400' : online ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400'}`}>
                {state}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Rx power</div>
              <div className="mt-1 flex items-baseline gap-1.5 flex-wrap">
                <span className="text-lg font-semibold font-mono leading-none">{onu.rxPower !== null ? onu.rxPower.toFixed(2) : '–'}</span>
                {onu.rxPower !== null && <span className="text-xs text-muted-foreground">dBm</span>}
              </div>
              <div className={`text-xs font-medium mt-0.5 ${rx.tone}`}>{rx.label}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">Jarak</div>
              <div className="mt-1 text-sm font-semibold font-mono">{distance ?? '–'}</div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground">{uptime ? 'Online selama' : 'Terakhir terlihat'}</div>
              <div className="mt-1 text-sm font-semibold">{uptime ?? (onu.lastSeenAt ? formatWIB(onu.lastSeenAt) : '–')}</div>
            </div>
          </section>

          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
              <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              Membaca detail langsung dari OLT lewat Telnet, biasanya beberapa detik…
            </div>
          )}

          {error && !loading && (
            <div className="rounded-lg border border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-3 text-sm" role="alert">
              <p className="font-medium text-red-800 dark:text-red-300">Detail dari OLT tidak bisa dibaca</p>
              <p className="text-red-700 dark:text-red-400 mt-0.5 break-words">{error}</p>
              <p className="text-red-700 dark:text-red-400 mt-1">Data di atas berasal dari polling terakhir. Periksa akses Telnet OLT, lalu coba lagi.</p>
              <Button size="sm" variant="outline" className="mt-2" onClick={() => setAttempt((n) => n + 1)}>
                <RefreshCw className="h-3.5 w-3.5 mr-1.5" aria-hidden="true" /> Coba lagi
              </Button>
            </div>
          )}

          {!loading && !error && detail?.liveDetail?.skipped && (
            <p className="rounded-lg border border-border bg-muted/50 px-4 py-3 text-xs text-muted-foreground">
              {detail.liveDetail.skipped === 'vendor'
                ? `Detail langsung dari OLT (layanan, VLAN, profil, output CLI) saat ini baru tersedia untuk OLT ZTE. Data di bawah berasal dari polling terakhir OLT ${detail.liveDetail.vendor ?? 'ini'}.`
                : 'Telnet OLT belum aktif di tab Settings, jadi detail langsung dari OLT tidak dibaca. Data di bawah berasal dari polling terakhir.'}
            </p>
          )}

          {!loading && !error && detail && (
            <>
              <DetailSection
                title="Pelanggan"
                aside={onu.customer?.id ? (
                  <Link href={`/admin/pppoe/users/${onu.customer.id}`} className="text-xs font-medium text-primary dark:text-blue-400 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded">
                    Buka data pelanggan
                  </Link>
                ) : undefined}
              >
                {customer ? (
                  <DetailRows rows={[
                    ['Nama', customer.name],
                    ['Username', customer.username, { mono: true }],
                    ['Telepon', customer.phone, { mono: true }],
                    ['Paket', customer.profile?.name],
                    ['Area', customer.area?.name],
                    ['ODP', customer.odpAssignment?.odp?.name
                      ? `${customer.odpAssignment.odp.name}${customer.odpAssignment.portNumber ? ` · port ${customer.odpAssignment.portNumber}` : ''}`
                      : null],
                    ['Status layanan', customer.status],
                  ]} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    {unregistered
                      ? 'ONU ini belum terdaftar di OLT. Daftarkan dulu, lalu hubungkan ke pelanggan.'
                      : 'Belum dihubungkan ke pelanggan. Pakai tombol Assign di daftar ONU untuk menghubungkannya.'}
                  </p>
                )}
              </DetailSection>

              {hasService && (
                <DetailSection title="Layanan">
                  <DetailRows rows={[
                    ['Service VLAN', config.serviceVlans, { mono: true }],
                    ['T-CONT profile', config.tcontProfiles],
                    ['Downstream profile', config.downstreamProfiles],
                  ]} />
                  {servicePorts.length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="ao-table w-full text-sm">
                        <caption className="sr-only">Service port</caption>
                        <thead>
                          <tr className="text-left text-xs text-muted-foreground border-b border-border">
                            <th scope="col" className="py-2 pr-4 font-medium">Service port</th>
                            <th scope="col" className="py-2 pr-4 font-medium">VPort</th>
                            <th scope="col" className="py-2 pr-4 font-medium">User VLAN</th>
                            <th scope="col" className="py-2 font-medium">VLAN</th>
                          </tr>
                        </thead>
                        <tbody className="font-mono">
                          {servicePorts.map((sp) => (
                            <tr key={`${sp.servicePort}-${sp.vport}`} className="border-b border-border/60">
                              <td className="py-2 pr-4">{sp.servicePort}</td>
                              <td className="py-2 pr-4">{sp.vport}</td>
                              <td className="py-2 pr-4">{sp.userVlan}</td>
                              <td className="py-2">{sp.vlan}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </DetailSection>
              )}

              <DetailSection title="Perangkat">
                <DetailRows rows={[
                  ['Serial number', serial, { mono: true }],
                  ['MAC', onu.macAddress && onu.macAddress !== serial ? onu.macAddress : null, { mono: true }],
                  ['Tipe', parsed.Type ?? onu.onuType],
                  ['Tx power', onu.txPower !== null ? `${onu.txPower.toFixed(2)} dBm` : null, { mono: true }],
                  ['Suhu', onu.temperature !== null ? `${onu.temperature} °C` : null],
                  ['Vendor', summary.vendor],
                  ['Nama di OLT', present(parsed.Name) ?? present(onu.description) ?? 'N/A'],
                  ['Deskripsi', present(parsed.Description) ?? present(summary.description) ?? present(onu.description) ?? 'N/A'],
                  ['Admin state', summary.adminState],
                  ['Config state', parsed['Config state']],
                  ['Mode autentikasi', summary.authenticationMode],
                  ['SN bind', summary.snBind],
                  ['Channel aktif', summary.currentChannel],
                  ['Channel diatur', summary.configuredChannel],
                  ['DBA mode', summary.dbaMode],
                  ['VPort mode', summary.vportMode],
                  ['Line profile', summary.lineProfile],
                  ['Service profile', summary.serviceProfile],
                  ['OMCI BW profile', summary.omciBwProfile],
                ]} />
              </DetailSection>

              {(detailRaw || configRaw) && (
                <details className="group rounded-lg border border-border">
                  <summary className="cursor-pointer select-none px-4 py-2.5 text-sm font-medium text-foreground hover:bg-muted/60 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                    Output CLI dari OLT
                  </summary>
                  <div className="px-4 pb-4 space-y-3">
                    {detailRaw && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Detail ONU</div>
                        <pre className="text-xs font-mono bg-muted text-foreground rounded-md p-3 overflow-auto max-h-64 whitespace-pre-wrap break-all">{detailRaw}</pre>
                      </div>
                    )}
                    {configRaw && (
                      <div>
                        <div className="text-xs text-muted-foreground mb-1">Konfigurasi / optik</div>
                        <pre className="text-xs font-mono bg-muted text-foreground rounded-md p-3 overflow-auto max-h-64 whitespace-pre-wrap break-all">{configRaw}</pre>
                      </div>
                    )}
                  </div>
                </details>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ONUAssignModal({ oltId, onu, onClose, onSuccess }: { oltId: string; onu: ONU; onClose: () => void; onSuccess: () => void }) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(onu.customer?.id ?? '');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadCustomers = useCallback(() => {
    setLoading(true);
    fetch(`/api/olt/${oltId}/onus/${onu.id}/assign${query ? `?q=${encodeURIComponent(query)}` : ''}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok || !json.success) throw new Error(json.error ?? 'Failed to load customers');
        setCustomers(json.customers ?? []);
        if (json.currentCustomer?.id) setSelectedCustomerId(json.currentCustomer.id);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [oltId, onu.id, query]);

  useEffect(() => {
    const t = setTimeout(loadCustomers, 250);
    return () => clearTimeout(t);
  }, [loadCustomers]);

  const save = async (customerId: string | null) => {
    setSaving(true); setError(null);
    try {
      const res = await fetch(`/api/olt/${oltId}/onus/${onu.id}/assign`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ customerId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error ?? 'Failed to assign customer');
      await onSuccess();
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 dark:bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-card rounded-[20px] shadow-[0_24px_60px_-20px_rgb(15_23_42/0.35)] w-full max-w-lg overflow-hidden border border-border">
        <div className="flex items-center justify-between px-5 py-4 border-b dark:border-border">
          <div>
            <h2 className="font-semibold text-foreground flex items-center gap-2"><UserPlus className="h-4 w-4 text-indigo-500" /> Assign Customer</h2>
            <p className="text-xs text-gray-500 font-mono mt-0.5">{onu.serialNumber ?? `${onu.frame}/${onu.slot}/${onu.port}:${onu.onuId}`}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"><X className="h-5 w-5" /></button>
        </div>
        <div className="p-5 space-y-4">
          <div>
            <Label className="text-xs text-gray-500">Search Customer</Label>
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="name, username, phone, customer ID" className="mt-1" />
          </div>
          <div>
            <Label className="text-xs text-gray-500">Customer</Label>
            <Select value={selectedCustomerId || 'none'} onValueChange={(v) => setSelectedCustomerId(v === 'none' ? '' : v)}>
              <SelectTrigger className="mt-1"><SelectValue placeholder={loading ? 'Loading...' : 'Select customer'} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Unassigned</SelectItem>
                {customers.map((customer) => (
                  <SelectItem key={customer.id} value={customer.id}>{customer.name} - {customer.username}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error && <div className="px-3 py-2 rounded bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300 text-sm">{error}</div>}
        </div>
        <div className="flex justify-between gap-2 px-5 py-4 border-t dark:border-border">
          <Button variant="outline" onClick={() => save(null)} disabled={saving}>Unassign</Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
            <Button onClick={() => save(selectedCustomerId || null)} disabled={saving || loading}>
              {saving ? <><RefreshCw className="h-3 w-3 mr-2 animate-spin" />Saving...</> : 'Save Assignment'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function OLTDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlFilter = searchParams.get('filter');
  const [olt, setOlt] = useState<OLTDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [polling, setPolling] = useState(false);
  const [deletingOnu, setDeletingOnu] = useState<string | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const [onuStatusFilter, setOnuStatusFilter] = useState(urlFilter ?? 'all');

  // Batch reboot
  const [selectedOnus, setSelectedOnus] = useState<Set<string>>(new Set());
  const [rebootingOnu, setRebootingOnu] = useState<string | null>(null);
  const [confirmReboot, setConfirmReboot] = useState<string | null>(null);
  const [batchRebooting, setBatchRebooting] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{
    current: number; total: number;
    results: { serialNumber: string; success: boolean; error?: string }[];
  } | null>(null);

  // ONU registration
  const [registeringOnu, setRegisteringOnu] = useState<ONU | null>(null);
  const [detailOnu, setDetailOnu] = useState<ONU | null>(null);
  const [assigningOnu, setAssigningOnu] = useState<ONU | null>(null);
  const [editingConfigOnu, setEditingConfigOnu] = useState<ONU | null>(null);

  // Settings state
  const [settings, setSettings] = useState({
    vendor: 'huawei',
    model: '',
    firmwareVersion: '',
    monitoringEnabled: false,
    snmpEnabled: true,
    snmpCommunity: 'public',
    snmpWriteCommunity: '',
    clearSnmpWriteCommunity: false,
    snmpPort: 161,
    sshEnabled: false,
    sshPort: 22,
    telnetEnabled: false,
    telnetPort: 23,
    webPort: 80,
    username: '',
    password: '',
    pollingInterval: 300,
    routerIds: [] as string[],
  });
  const [routerList, setRouterList] = useState<{ id: string; name: string; ipAddress: string }[]>([]);

  const fetchOLT = useCallback(async () => {
    try {
      const res = await fetch(`/api/olt/${id}`);
      if (res.ok) {
        const data = await res.json();
        const o = data.olt;
        setOlt(o);
        setSettings({
          vendor: o.vendor ?? 'huawei',
          model: o.model ?? '',
          firmwareVersion: o.firmwareVersion ?? '',
          monitoringEnabled: o.monitoringEnabled,
          snmpEnabled: o.snmpEnabled,
          snmpCommunity: o.snmpCommunity,
          snmpWriteCommunity: '',
          clearSnmpWriteCommunity: false,
          snmpPort: o.snmpPort,
          sshEnabled: o.sshEnabled,
          sshPort: o.sshPort,
          telnetEnabled: o.telnetEnabled,
          telnetPort: o.telnetPort,
          webPort: o.webPort ?? 80,
          username: o.username ?? '',
          password: o.password ?? '',
          pollingInterval: o.pollingInterval,
          routerIds: (o.routers ?? []).map((r: { id: string; routerId: string; router: { id: string; name: string; ipAddress: string } }) => r.routerId),
        });
        return o;
      } else {
        router.push('/admin/olt/monitoring');
      }
    } catch (e) {
      console.error('Failed to fetch OLT', e);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => { fetchOLT(); }, [fetchOLT]);

  useEffect(() => {
    if (urlFilter) setOnuStatusFilter(urlFilter);
  }, [urlFilter]);

  // Fetch available routers for assignment
  useEffect(() => {
    fetch('/api/network/routers')
      .then((r) => r.json())
      .then((data) => setRouterList(data.routers ?? []))
      .catch(() => {});
  }, []);

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/olt/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        // The saved write community is never sent to the browser: blank keeps it, null removes it.
        body: JSON.stringify({
          ...settings,
          clearSnmpWriteCommunity: undefined,
          snmpWriteCommunity: settings.clearSnmpWriteCommunity ? null : settings.snmpWriteCommunity,
        }),
      });
      if (res.ok) {
        await fetchOLT();
      }
    } catch (e) {
      console.error('Failed to save settings', e);
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnection = async (protocol: string) => {
    setTesting(protocol);
    try {
      const res = await fetch('/api/olt/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ oltId: id, protocol }),
      });
      const data = await res.json();
      if (data.success) {
        showSuccess(data.message || 'Connection successful');
      } else {
        showError(data.message || 'Connection failed');
      }
    } catch (_e) {
      showError('Test failed');
    } finally {
      setTesting(null);
    }
  };

  const handleSyncOLT = useCallback(async ({ silent = false }: { silent?: boolean } = {}) => {
    setPolling(true);
    try {
      const syncTriggeredAt = Date.now();
      const res = await fetch(`/api/olt/${id}/sync`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        if (!silent) showError(`Sync failed: ${data.error ?? 'Unknown error'}`);
        setPolling(false);
        return;
      }
      if (data.background) {
        if (!silent) showInfo(data.message ?? 'Sync started - data will refresh automatically');
        // Poll for completion instead of a fixed 30s timer — a Telnet-heavy
        // discovery (per-ONU distance lookups included) can take anywhere
        // from tens of seconds to a few minutes depending on how many ONUs
        // the OLT has. A fixed delay either shows stale/incomplete data (too
        // short) or feels unresponsive (padded long to be safe). Instead,
        // re-fetch every 5s and keep waiting until lastPollAt actually
        // advances past when this sync was triggered, capped at 5 minutes.
        const deadline = Date.now() + 5 * 60 * 1000;
        const checkDone = async () => {
          const fresh = await fetchOLT();
          const lastPollAtMs = fresh?.lastPollAt ? new Date(fresh.lastPollAt).getTime() : 0;
          if (lastPollAtMs >= syncTriggeredAt || Date.now() >= deadline) {
            setPolling(false);
            return;
          }
          setTimeout(checkDone, 5000);
        };
        setTimeout(checkDone, 5000);
        return; // keep `polling` true until checkDone finishes above
      }
      await fetchOLT();
      if (!silent) showSuccess(data.message ?? 'OLT sync completed');
      setPolling(false);
    } catch (e) {
      console.error('Sync failed', e);
      if (!silent) showError('Sync failed - check network connection');
      setPolling(false);
    }
  }, [fetchOLT, id]);

  const handleRebootOnu = async (onuId: string) => {
    setRebootingOnu(onuId);
    try {
      const res = await fetch(`/api/olt/${id}/onus/${onuId}/reboot`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        showError(data.error ?? 'Reboot failed');
      } else {
        setConfirmReboot(null);
        await handleSyncOLT({ silent: true });
      }
    } catch (_e) {
      showError('Reboot request failed');
    } finally {
      setRebootingOnu(null);
    }
  };

  const handleDeleteOnu = async (onu: ONU) => {
    const label = onu.serialNumber ?? onuLocation(onu, olt?.vendor);
    const confirmed = await showConfirm(
      onu.status === 'auth_failed'
        ? `Hapus entri ${label} dari daftar?\n\nTidak ada perintah ke OLT. Jika OLT masih melihatnya sebagai unconfigured, ONU ini muncul lagi di sinkron berikutnya.`
        : `Hapus ONU ${label} dari OLT?\n\nAksi ini akan clear config service dan unregister ONU.`
    );
    if (!confirmed) return;

    setDeletingOnu(onu.id);
    try {
      const data = await apiAdmin<{ error?: string; sync?: { success?: boolean }; message?: string }>(`/api/olt/${id}/onus/${onu.id}/delete`, { method: 'DELETE' });
      if (data.error) {
        showError(data.error ?? 'Delete ONU failed');
      } else {
        await fetchOLT();
        if (data.sync?.success === false) {
          showWarning(data.message ?? 'ONU deleted, but sync failed');
        }
      }
    } catch (_e) {
      showError('Delete ONU request failed');
    } finally {
      setDeletingOnu(null);
    }
  };

  const handleBatchReboot = async () => {
    if (selectedOnus.size === 0) return;
    setBatchRebooting(true);
    const ids = Array.from(selectedOnus);
    setBatchProgress({ current: 0, total: ids.length, results: [] });
    const results: { serialNumber: string; success: boolean; error?: string }[] = [];
    for (let i = 0; i < ids.length; i++) {
      const onuId = ids[i];
      const onu = olt?.onuStatuses.find((o) => o.id === onuId);
      try {
        const data = await apiAdmin<{ error?: string }>(`/api/olt/${id}/onus/${onuId}/reboot`, { method: 'POST' });
        results.push({ serialNumber: onu?.serialNumber ?? onuId, success: true, error: data.error });
      } catch (e: unknown) {
        results.push({ serialNumber: onu?.serialNumber ?? onuId, success: false, error: e instanceof Error ? e.message : String(e) });
      }
      setBatchProgress({ current: i + 1, total: ids.length, results: [...results] });
    }
    setBatchRebooting(false);
    setSelectedOnus(new Set());
  };

  const handleExportCSV = () => {
    if (!olt) return;
    const rows = [
      ['Location', 'Serial Number', 'MAC', 'Status', 'RX Power (dBm)', 'Distance (m)', 'Customer', 'Username', 'Last Seen'],
      ...olt.onuStatuses.map((o) => [
        onuLocation(o, olt.vendor),
        o.serialNumber ?? '',
        o.macAddress ?? '',
        o.status,
        o.rxPower?.toString() ?? '',
        o.distance?.toString() ?? '',
        o.customer?.name ?? '',
        o.customer?.username ?? '',
        o.lastSeenAt ? new Date(o.lastSeenAt).toLocaleString('id-ID') : '',
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `onu-list-${olt.name}-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSelectOnu = (onuId: string) => {
    setSelectedOnus((prev) => {
      const next = new Set(prev);
      if (next.has(onuId)) next.delete(onuId); else next.add(onuId);
      return next;
    });
  };

  const handleSelectAll = () => {
    const onus = filteredOnus;
    if (selectedOnus.size === onus.length) {
      setSelectedOnus(new Set());
    } else {
      setSelectedOnus(new Set(onus.map((o) => o.id)));
    }
  };

  const getSignalQuality = (rxPower: number | null) => {
    if (rxPower === null) return { label: 'N/A', color: 'text-muted-foreground' };
    const g = gradeRxPower(rxPower);
    return { label: g.label, color: g.tone };
  };

  const _formatBytes = (bytes: number) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const _formatTimestamp = (ts: string) => {
    const d = new Date(ts);
    return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}`;
  };

  const formatUptime = (seconds: number | null) => {
    if (!seconds) return 'N/A';
    const d = Math.floor(seconds / 86400);
    const h = Math.floor((seconds % 86400) / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${d}d ${h}h ${m}m`;
  };

  const _getStatusColor = (status: string) => {
    switch (status) {
      case 'online':       return 'text-green-600';
      case 'dying_gasp':   return 'text-red-600';
      case 'los':          return 'text-orange-600';
      case 'auth_failed':  return 'text-yellow-600';
      default:             return 'text-gray-500';
    }
  };

  const filteredOnus = (olt?.onuStatuses ?? []).filter((o) =>
    onuStatusFilter === 'all' || o.status === onuStatusFilter
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <RefreshCw className="h-8 w-8 animate-spin text-gray-400" />
      </div>
    );
  }

  if (!olt) return null;

  return (
    <div className="space-y-5 p-1">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link href="/admin/olt/monitoring" className="shrink-0">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div className="min-w-0">
            <h1 className="text-[1.375rem] sm:text-2xl font-bold flex items-center gap-2 min-w-0 text-foreground tracking-tight">
              {olt.isOnline
                ? <Wifi className="h-5 w-5 text-green-500 shrink-0" />
                : <WifiOff className="h-5 w-5 text-red-500 shrink-0" />}
              <span className="truncate">{olt.name}</span>
              {olt.vendor && (
                <span className="shrink-0 text-xs font-normal bg-muted text-muted-foreground px-2 py-0.5 rounded-full">
                  {olt.vendor}
                </span>
              )}
            </h1>
            <p className="text-muted-foreground font-mono text-xs mt-0.5 break-words">
              {olt.ipAddress}
              {olt.model && <span className="ml-2 text-gray-400">· {olt.model}</span>}
              {olt.firmwareVersion && <span className="ml-2 text-gray-400">· {olt.firmwareVersion}</span>}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:flex gap-2 shrink-0">
          <Button onClick={handleExportCSV} variant="outline" size="sm">
            <Download className="h-4 w-4 mr-1" />
            Export CSV
          </Button>
          <Button onClick={() => handleSyncOLT()} variant="outline" size="sm" disabled={polling}>
            <RefreshCw className={`h-4 w-4 mr-2 ${polling ? 'animate-spin' : ''}`} />
            {polling ? 'Syncing…' : 'Sync OLT'}
          </Button>
        </div>
      </div>

      {/* Status Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Card className={`border-l-4 ${olt.isOnline ? 'border-l-green-500' : 'border-l-red-500'}`}>
          <CardContent className="px-4 pt-4 pb-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
              <Wifi className="h-3 w-3" /> Status
            </div>
            <div className={`font-bold text-xl ${olt.isOnline ? 'text-green-600' : 'text-red-600'}`}>
              {olt.isOnline ? 'Online' : 'Offline'}
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              {olt.lastPollAt ? `Polled ${formatWIB(olt.lastPollAt, 'HH:mm')}` : 'Not polled yet'}
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-blue-500">
          <CardContent className="px-4 pt-4 pb-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
              <Clock className="h-3 w-3" /> Uptime
            </div>
            <div className="font-bold text-xl text-foreground">{formatUptime(olt.uptime)}</div>
            <div className="text-xs text-gray-400 mt-0.5">
              {olt.vendor ?? 'OLT'} {olt.model ?? ''}
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-brand-500 col-span-2 md:col-span-1">
          <CardContent className="px-4 pt-4 pb-4">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
              <Activity className="h-3 w-3" /> ONUs
            </div>
            <div className="font-bold text-xl">
              <span className="text-green-600">{olt.onlineOnu}</span>
              <span className="text-gray-400 text-base">/{olt.totalOnu}</span>
            </div>
            <div className="text-xs text-gray-400 mt-0.5">
              {olt.offlineOnu > 0 ? `${olt.offlineOnu} offline` : 'All online'}
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="onus">
        <div className="overflow-x-auto -mx-1 px-1 pb-1">
          <TabsList className="w-max min-w-full justify-start">
            <TabsTrigger value="onus" className="flex-none px-3 sm:px-4">ONU List ({olt.totalOnu})</TabsTrigger>
            <TabsTrigger value="portmap" className="flex-none px-3 sm:px-4">Port Map</TabsTrigger>
            <TabsTrigger value="alerts" className="flex-none px-3 sm:px-4">
              Alerts
              {olt.alerts.length > 0 && (
                <Badge variant="destructive" className="ml-1">{olt.alerts.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex-none px-3 sm:px-4">Settings</TabsTrigger>
            <TabsTrigger value="logs" className="flex-none px-3 sm:px-4">Logs</TabsTrigger>
          </TabsList>
        </div>

        {/* ONU List Tab */}
        <TabsContent value="onus" className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Select value={onuStatusFilter} onValueChange={setOnuStatusFilter}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder="Filter status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All ONUs</SelectItem>
                <SelectItem value="online">Online</SelectItem>
                <SelectItem value="offline">Offline</SelectItem>
                <SelectItem value="dying_gasp">Dying Gasp</SelectItem>
                <SelectItem value="los">LOS</SelectItem>
                <SelectItem value="auth_failed">Unregistered</SelectItem>
              </SelectContent>
            </Select>
            <span className="text-sm text-gray-500 self-center">{filteredOnus.length} ONUs</span>
            {selectedOnus.size > 0 && (
              <>
                <span className="text-sm font-medium text-blue-600">{selectedOnus.size} selected</span>
                <Button
                  onClick={handleBatchReboot}
                  disabled={batchRebooting}
                  size="sm"
                  className="bg-orange-600 hover:bg-orange-700 text-white"
                >
                  <Power className="w-3 h-3 mr-1" />
                  {batchRebooting ? 'Rebooting...' : `Reboot ${selectedOnus.size} ONUs`}
                </Button>
              </>
            )}
          </div>

          {/* Batch Progress */}
          {batchProgress && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center justify-between mb-2 min-w-0">
                <span className="text-sm font-medium text-blue-900">Processing batch reboot...</span>
                <span className="text-sm text-blue-700">{batchProgress.current} / {batchProgress.total}</span>
              </div>
              <div className="w-full bg-blue-200 rounded-full h-2">
                <div
                  className="bg-brand-500 h-2 rounded-full transition duration-300"
                  style={{ width: `${(batchProgress.current / batchProgress.total) * 100}%` }}
                />
              </div>
              {batchProgress.results.length > 0 && (
                <div className="mt-3 max-h-32 overflow-y-auto space-y-0.5">
                  {batchProgress.results.map((r, i) => (
                    <div key={i} className={`text-xs py-0.5 ${r.success ? 'text-green-700' : 'text-red-700'}`}>
                      {r.success ? '✓' : '✗'} {r.serialNumber}{r.error && `: ${r.error}`}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Mobile: kartu per ONU */}
          <div className="md:hidden space-y-2.5">
            {filteredOnus.length > 0 && (
              <label className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
                <input
                  type="checkbox"
                  checked={selectedOnus.size === filteredOnus.length}
                  onChange={handleSelectAll}
                  className="w-5 h-5 rounded accent-brand-500"
                />
                Pilih semua ({filteredOnus.length})
              </label>
            )}
            {filteredOnus.length === 0 && (
              <div className="rounded-lg border border-border bg-card py-8 text-center text-sm text-gray-400">No ONUs found</div>
            )}
            {filteredOnus.map((onu) => {
              const signalQuality = getSignalQuality(onu.rxPower);
              const unregistered = onu.status === 'auth_failed';
              const busy = deletingOnu === onu.id || rebootingOnu !== null || batchRebooting;
              const btn = 'inline-flex items-center justify-center gap-1.5 min-h-9 px-2 py-1.5 text-xs font-medium rounded-md disabled:opacity-50 transition-colors';
              return (
                <div key={onu.id} className="rounded-lg border border-border bg-card p-3">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={selectedOnus.has(onu.id)}
                      onChange={() => handleSelectOnu(onu.id)}
                      className="mt-0.5 w-5 h-5 shrink-0 rounded accent-brand-500"
                      aria-label="Pilih ONU"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <OnuIdentity onu={onu} />
                          <div className="font-mono text-[11px] text-muted-foreground">
                            {onuLocation(onu, olt.vendor)}{onu.onuType ? ` · ${onu.onuType}` : ''}
                          </div>
                        </div>
                        <span className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium ${
                          onu.status === 'online' ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400' :
                          unregistered ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400' :
                          onu.status === 'dying_gasp' ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400' :
                          onu.status === 'los' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-400' :
                          'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                        }`}>
                          {unregistered ? 'Unregistered' : onu.status.replace(/_/g, ' ')}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-2 text-xs">
                        <div>
                          <div className="text-[11px] text-muted-foreground">RX</div>
                          {onu.rxPower !== null ? (
                            <div className={`font-mono font-medium ${onu.rxPower < -27 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                              {onu.rxPower.toFixed(1)} dBm
                            </div>
                          ) : <div className="text-gray-400">-</div>}
                        </div>
                        <div>
                          <div className="text-[11px] text-muted-foreground">Sinyal</div>
                          <div className={`font-medium ${signalQuality.color}`}>{signalQuality.label}</div>
                        </div>
                        <div>
                          <div className="text-[11px] text-muted-foreground">Jarak</div>
                          <div className="font-mono text-muted-foreground">{onu.distance !== null ? `${onu.distance} m` : '-'}</div>
                        </div>
                      </div>

                      <div className="mt-2 text-xs min-w-0">
                        {onu.customer ? (
                          <span className="font-medium text-foreground">{onu.customer.name}
                            <span className="ml-1 font-normal text-muted-foreground">({onu.customer.username})</span>
                          </span>
                        ) : (
                          <span className="text-gray-400">Unassigned</span>
                        )}
                        <div className="text-muted-foreground truncate">Nama: {onu.description ?? <span className="text-yellow-600 dark:text-yellow-400">N/A</span>}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {onu.lastSeenAt ? new Date(onu.lastSeenAt).toLocaleString('id-ID') : '-'}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-border">
                    {confirmReboot === onu.id && !unregistered ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={() => handleRebootOnu(onu.id)}
                          disabled={rebootingOnu === onu.id}
                          className={`${btn} bg-red-600 hover:bg-red-700 text-white border border-red-600`}
                        >
                          {rebootingOnu === onu.id ? 'Rebooting...' : 'Konfirmasi reboot'}
                        </button>
                        <button
                          onClick={() => setConfirmReboot(null)}
                          className="inline-flex items-center justify-center min-h-9 px-2 py-1.5 text-xs font-medium bg-gray-200 dark:bg-gray-700 text-muted-foreground rounded-md"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        <button onClick={() => setDetailOnu(onu)} className={`${btn} bg-brand-500 hover:brightness-110 text-white`}>
                          <Eye className="w-3.5 h-3.5" />Detail
                        </button>
                        {unregistered ? (
                          <button onClick={() => setRegisteringOnu(onu)} className={`${btn} bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30 dark:hover:bg-emerald-500/20`}>
                            <Plus className="w-3.5 h-3.5" />Register
                          </button>
                        ) : (
                          <button onClick={() => setAssigningOnu(onu)} disabled={deletingOnu === onu.id} className={`${btn} bg-brand-50 text-brand-600 border border-brand-200 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:border-brand-500/30 dark:hover:bg-brand-500/20`}>
                            <UserPlus className="w-3.5 h-3.5" />Assign
                          </button>
                        )}
                        {unregistered ? (
                          <button onClick={() => handleDeleteOnu(onu)} disabled={deletingOnu === onu.id} className={`${btn} bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/30 dark:hover:bg-red-500/20`}>
                            {deletingOnu === onu.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}Hapus
                          </button>
                        ) : (
                          <button onClick={() => setEditingConfigOnu(onu)} disabled={busy} className={`${btn} bg-card text-foreground border border-border hover:bg-accent/10`}>
                            <Settings className="w-3.5 h-3.5" />Config
                          </button>
                        )}
                        {!unregistered && (
                          <>
                            <button onClick={() => setConfirmReboot(onu.id)} disabled={busy} className={`${btn} bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30 dark:hover:bg-amber-500/20 col-span-2`}>
                              <Power className="w-3.5 h-3.5" />Reboot
                            </button>
                            <button onClick={() => handleDeleteOnu(onu)} disabled={busy} className={`${btn} bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/30 dark:hover:bg-red-500/20`}>
                              {deletingOnu === onu.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}Hapus
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="hidden md:block overflow-x-auto rounded-lg border border-border">
            <table className="ao-table w-full text-sm">
              <thead>
                <tr className="border-b dark:border-gray-700 text-left text-muted-foreground bg-muted">
                  <th className="py-2.5 pl-3 pr-2">
                    <input
                      type="checkbox"
                      checked={selectedOnus.size === filteredOnus.length && filteredOnus.length > 0}
                      onChange={handleSelectAll}
                      className="w-4 h-4 rounded accent-brand-500"
                    />
                  </th>
                  <th className="py-2.5 pr-4 font-medium">Location</th>
                  <th className="py-2.5 pr-4 font-medium">SN / MAC</th>
                  <th className="py-2.5 pr-4 font-medium">Name</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 pr-4 font-medium">Signal</th>
                  <th className="py-2.5 pr-4 font-medium">RX Power</th>
                  <th className="py-2.5 pr-4 font-medium">Distance</th>
                  <th className="py-2.5 pr-4 font-medium">Customer</th>
                  <th className="py-2.5 pr-4 font-medium">Last Seen</th>
                  <th className="py-2.5 pr-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOnus.map((onu) => {
                  const signalQuality = getSignalQuality(onu.rxPower);
                  return (
                    <tr key={onu.id} className="border-b dark:border-border hover:bg-muted transition-colors">
                      <td className="py-2.5 pl-3 pr-2">
                        <input
                          type="checkbox"
                          checked={selectedOnus.has(onu.id)}
                          onChange={() => handleSelectOnu(onu.id)}
                          className="w-4 h-4 rounded accent-brand-500"
                        />
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-muted-foreground">
                        {onuLocation(onu, olt.vendor)}
                      </td>
                      <td className="py-2.5 pr-4">
                        <OnuIdentity onu={onu} />
                        {onu.onuType && <div className="text-[11px] text-muted-foreground">{onu.onuType}</div>}
                      </td>
                      <td className="py-2.5 pr-4">
                        <div className="text-xs text-muted-foreground">{onu.description ?? <span className="text-yellow-600 dark:text-yellow-400">N/A</span>}</div>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                          onu.status === 'online' ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-400' :
                          onu.status === 'auth_failed' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-400' :
                          onu.status === 'dying_gasp' ? 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400' :
                          onu.status === 'los' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-400' :
                          'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400'
                        }`}>
                          {onu.status === 'auth_failed' ? 'Unregistered' : onu.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-medium ${signalQuality.color}`}>
                          <Signal className="w-3 h-3" />
                          {signalQuality.label}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        {onu.rxPower !== null ? (
                          <span className={`font-mono text-xs font-medium ${onu.rxPower < -27 ? 'text-red-600 dark:text-red-400' : 'text-green-600 dark:text-green-400'}`}>
                            {onu.rxPower.toFixed(2)} dBm
                          </span>
                        ) : <span className="text-gray-400 text-xs">-</span>}
                      </td>
                      <td className="py-2.5 pr-4 text-xs">
                        {onu.distance !== null ? (
                          <span className="font-mono text-muted-foreground">{onu.distance} m</span>
                        ) : <span className="text-gray-400">-</span>}
                      </td>
                      <td className="py-2.5 pr-4">
                        {onu.customer ? (
                          <div>
                            <div className="text-xs font-medium text-foreground">{onu.customer.name}</div>
                            <div className="text-muted-foreground text-xs">{onu.customer.username}</div>
                          </div>
                        ) : (
                          <span className="text-gray-400 text-xs">Unassigned</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-muted-foreground">
                        {onu.lastSeenAt ? new Date(onu.lastSeenAt).toLocaleString('id-ID') : '-'}
                      </td>
                      <td className="py-2.5 pr-3">
                        {onu.status === 'auth_failed' ? (
                          /* Unregistered ONU - show Register button */
                          <div className="flex flex-wrap gap-1">
                            <button
                              onClick={() => setDetailOnu(onu)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors disabled:opacity-50 bg-brand-500 hover:brightness-110 text-white"
                            >
                              <Eye className="w-3 h-3" />
                              Detail
                            </button>
                            <button
                              onClick={() => setRegisteringOnu(onu)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors disabled:opacity-50 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30 dark:hover:bg-emerald-500/20"
                            >
                              <Plus className="w-3 h-3" />
                              Register
                            </button>
                            <button
                              onClick={() => handleDeleteOnu(onu)}
                              disabled={deletingOnu === onu.id}
                              title="Hapus entri dari daftar (tidak mengubah OLT)"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors"
                            >
                              {deletingOnu === onu.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                              {deletingOnu === onu.id ? 'Deleting...' : 'Delete'}
                            </button>
                          </div>
                        ) : confirmReboot === onu.id ? (
                          <div className="flex gap-1">
                            <button
                              onClick={() => handleRebootOnu(onu.id)}
                              disabled={rebootingOnu === onu.id}
                              className="px-2 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
                            >
                              {rebootingOnu === onu.id ? 'Rebooting...' : 'Confirm'}
                            </button>
                            <button
                              onClick={() => setConfirmReboot(null)}
                              className="px-2 py-1 text-xs bg-gray-200 dark:bg-gray-700 text-muted-foreground rounded hover:bg-gray-300 dark:hover:bg-gray-600"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            <button
                              onClick={() => setDetailOnu(onu)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors disabled:opacity-50 bg-brand-500 hover:brightness-110 text-white"
                            >
                              <Eye className="w-3 h-3" />
                              Detail
                            </button>
                            <button
                              onClick={() => setAssigningOnu(onu)}
                              disabled={deletingOnu === onu.id}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors disabled:opacity-50 bg-brand-50 text-brand-600 border border-brand-200 hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-300 dark:border-brand-500/30 dark:hover:bg-brand-500/20"
                            >
                              <UserPlus className="w-3 h-3" />
                              Assign
                            </button>
                            <button
                              onClick={() => setEditingConfigOnu(onu)}
                              disabled={deletingOnu === onu.id || rebootingOnu !== null || batchRebooting}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors disabled:opacity-50 bg-card text-foreground border border-border hover:bg-accent/10"
                            >
                              <Settings className="w-3 h-3" />
                              Config
                            </button>
                            <button
                              onClick={() => setConfirmReboot(onu.id)}
                              disabled={deletingOnu === onu.id || rebootingOnu !== null || batchRebooting}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-md transition-colors disabled:opacity-50 bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30 dark:hover:bg-amber-500/20"
                            >
                              <Power className="w-3 h-3" />
                              Reboot
                            </button>
                            <button
                              onClick={() => handleDeleteOnu(onu)}
                              disabled={deletingOnu === onu.id || rebootingOnu !== null || batchRebooting}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50 transition-colors"
                            >
                              {deletingOnu === onu.id ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                              {deletingOnu === onu.id ? 'Deleting...' : 'Delete'}
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredOnus.length === 0 && (
                  <tr>
                    <td colSpan={11} className="py-8 text-center text-gray-400">
                      No ONUs found
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </TabsContent>

        {/* Alerts Tab */}
        <TabsContent value="alerts" className="space-y-3">
          {olt.alerts.length === 0 ? (
            <Card>
              <CardContent className="px-4 text-center py-8 text-gray-400">No active alerts</CardContent>
            </Card>
          ) : (
            olt.alerts.map((alert: OltAlert) => (
              <Card key={alert.id} className={alert.severity === 'critical' ? 'border-red-300' : ''}>
                <CardContent className="px-4 pt-4 pb-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className={`h-5 w-5 mt-0.5 ${alert.severity === 'critical' ? 'text-red-500' : 'text-orange-500'}`} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{alert.alertType.replace(/_/g, ' ')}</span>
                        <Badge variant={alert.severity === 'critical' ? 'destructive' : 'secondary'}>
                          {alert.severity}
                        </Badge>
                      </div>
                      <p className="text-gray-600 text-sm mt-1">{alert.message}</p>
                      <p className="text-gray-400 text-xs mt-1">
                        {new Date(alert.createdAt).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Settings Tab */}
        <TabsContent value="settings">
          <Card>
            <CardHeader className="px-5 pt-5">
              <CardTitle>Monitoring Settings</CardTitle>
              <CardDescription>Configure SNMP, SSH, Telnet and polling parameters</CardDescription>
            </CardHeader>
            <CardContent className="px-5 pb-5 space-y-6">
              {/* General */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <Label>Vendor</Label>
                  <Select
                    value={settings.vendor}
                    onValueChange={(v) => setSettings((s) => ({ ...s, vendor: v }))}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Otomatis (deteksi dari OLT)</SelectItem>
                      <SelectItem value="huawei">Huawei</SelectItem>
                      <SelectItem value="zte">ZTE</SelectItem>
                      <SelectItem value="fiberhome">FiberHome</SelectItem>
                      <SelectItem value="hioso">Hioso / C-Data</SelectItem>
                      <SelectItem value="cdata">C-Data FD11xx / FD16xx</SelectItem>
                      <SelectItem value="hsgq">HSGQ</SelectItem>
                      <SelectItem value="vsol">V-SOL</SelectItem>
                      <SelectItem value="bdcom">BDCOM</SelectItem>
                      <SelectItem value="raisecom">Raisecom</SelectItem>
                      <SelectItem value="dasan">Dasan</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Model</Label>
                  <Input
                    value={settings.model}
                    onChange={(e) => setSettings((s) => ({ ...s, model: e.target.value }))}
                    placeholder="e.g. C320"
                  />
                </div>
                <div>
                  <Label>Firmware Version</Label>
                  <Input
                    value={settings.firmwareVersion}
                    onChange={(e) => setSettings((s) => ({ ...s, firmwareVersion: e.target.value }))}
                    placeholder="e.g. V2.1.0 atau V2.2.0"
                  />
                </div>
                <div>
                  <Label>Polling Interval (seconds)</Label>
                  <Input
                    type="number"
                    value={settings.pollingInterval}
                    onChange={(e) => setSettings((s) => ({ ...s, pollingInterval: parseInt(e.target.value) || 300 }))}
                    min={60}
                    max={3600}
                  />
                </div>
              </div>

              {/* Router / NAS */}
              <div className="border rounded-lg p-4 space-y-3">
                <Label className="font-semibold">Router / NAS</Label>
                <p className="text-xs text-gray-500">Pilih router yang terhubung ke OLT ini. Digunakan untuk isolasi dan routing.</p>
                {routerList.length === 0 ? (
                  <p className="text-xs text-gray-400 italic">Tidak ada router. Tambahkan dulu di menu Router.</p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                    {routerList.map((r) => (
                      <label key={r.id} className="flex items-center gap-2 p-2 border rounded cursor-pointer hover:bg-muted">
                        <input
                          type="checkbox"
                          checked={settings.routerIds.includes(r.id)}
                          onChange={(e) => {
                            setSettings((s) => ({
                              ...s,
                              routerIds: e.target.checked
                                ? [...s.routerIds, r.id]
                                : s.routerIds.filter((rid) => rid !== r.id),
                            }));
                          }}
                          className="w-4 h-4 rounded accent-brand-500"
                        />
                        <div>
                          <div className="text-sm font-medium">{r.name}</div>
                          <div className="text-xs text-gray-400 font-mono">{r.ipAddress}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              <ToggleRow checked={settings.monitoringEnabled} onCheckedChange={(v) => setSettings((s) => ({ ...s, monitoringEnabled: v }))} label="Aktifkan monitoring" />

              {/* SNMP */}
              <div className="border rounded-lg p-4 space-y-3">
                <ToggleRow checked={settings.snmpEnabled} onCheckedChange={(v) => setSettings((s) => ({ ...s, snmpEnabled: v }))} label="SNMP" />
                {settings.snmpEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label>Community (Baca)</Label>
                      <Input
                        value={settings.snmpCommunity}
                        onChange={(e) => setSettings((s) => ({ ...s, snmpCommunity: e.target.value }))}
                        placeholder="public"
                      />
                    </div>
                    <div>
                      <Label>Community (Tulis)</Label>
                      <Input
                        type="password"
                        autoComplete="new-password"
                        value={settings.snmpWriteCommunity}
                        disabled={settings.clearSnmpWriteCommunity}
                        onChange={(e) => setSettings((s) => ({ ...s, snmpWriteCommunity: e.target.value }))}
                        placeholder={olt?.hasSnmpWriteCommunity ? 'Tersimpan. Kosongkan bila tidak diubah.' : '••••••••'}
                      />
                      <p className="text-xs text-muted-foreground mt-1">Opsional. Hanya untuk perintah SNMP SET. Pemantauan memakai community baca.</p>
                      {olt?.hasSnmpWriteCommunity && (
                        <label className="mt-1 flex items-center gap-2 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={settings.clearSnmpWriteCommunity}
                            onChange={(e) => setSettings((s) => ({ ...s, clearSnmpWriteCommunity: e.target.checked, snmpWriteCommunity: '' }))}
                          />
                          Hapus community tulis yang tersimpan
                        </label>
                      )}
                    </div>
                    <div>
                      <Label>Port</Label>
                      <Input
                        type="number"
                        value={settings.snmpPort}
                        onChange={(e) => setSettings((s) => ({ ...s, snmpPort: parseInt(e.target.value) || 161 }))}
                      />
                    </div>
                  </div>
                )}
                {settings.snmpEnabled && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestConnection('snmp')}
                    disabled={testing === 'snmp'}
                  >
                    {testing === 'snmp' ? <RefreshCw className="h-4 w-4 animate-spin mr-1" /> : <TestTube className="h-4 w-4 mr-1" />}
                    Test SNMP
                  </Button>
                )}
              </div>

              {/* SSH */}
              <div className="border rounded-lg p-4 space-y-3">
                <ToggleRow checked={settings.sshEnabled} onCheckedChange={(v) => setSettings((s) => ({ ...s, sshEnabled: v }))} label="SSH" />
                {settings.sshEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label>Port</Label>
                      <Input
                        type="number"
                        value={settings.sshPort}
                        onChange={(e) => setSettings((s) => ({ ...s, sshPort: parseInt(e.target.value) || 22 }))}
                      />
                    </div>
                    <div>
                      <Label>Username</Label>
                      <Input
                        value={settings.username}
                        onChange={(e) => setSettings((s) => ({ ...s, username: e.target.value }))}
                        placeholder="admin"
                      />
                    </div>
                    <div className="col-span-2">
                      <Label>Password</Label>
                      <Input
                        type="password"
                        value={settings.password}
                        onChange={(e) => setSettings((s) => ({ ...s, password: e.target.value }))}
                        placeholder="Leave blank to keep existing"
                      />
                    </div>
                  </div>
                )}
                {settings.sshEnabled && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestConnection('ssh')}
                    disabled={testing === 'ssh'}
                  >
                    {testing === 'ssh' ? <RefreshCw className="h-4 w-4 animate-spin mr-1" /> : <TestTube className="h-4 w-4 mr-1" />}
                    Test SSH
                  </Button>
                )}
              </div>

              {settings.vendor === 'hioso' && (
                <div className="border rounded-lg p-4 space-y-2">
                  <Label className="font-semibold">Port web OLT</Label>
                  <Input
                    type="number"
                    value={settings.webPort}
                    onChange={(e) => setSettings((s) => ({ ...s, webPort: parseInt(e.target.value) || 80 }))}
                  />
                  <p className="text-xs text-muted-foreground">Halaman web OLT adalah sumber utama daftar ONU Hioso.</p>
                </div>
              )}

              {/* Telnet */}
              <div className="border rounded-lg p-4 space-y-3">
                <ToggleRow checked={settings.telnetEnabled} onCheckedChange={(v) => setSettings((s) => ({ ...s, telnetEnabled: v }))} label="Telnet" />
                {settings.telnetEnabled && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label>Port</Label>
                      <Input
                        type="number"
                        value={settings.telnetPort}
                        onChange={(e) => setSettings((s) => ({ ...s, telnetPort: parseInt(e.target.value) || 23 }))}
                      />
                    </div>
                    {!settings.sshEnabled && (
                      <>
                        <div>
                          <Label>Username</Label>
                          <Input
                            value={settings.username}
                            onChange={(e) => setSettings((s) => ({ ...s, username: e.target.value }))}
                            placeholder="admin"
                          />
                        </div>
                        <div className="col-span-2">
                          <Label>Password</Label>
                          <Input
                            type="password"
                            value={settings.password}
                            onChange={(e) => setSettings((s) => ({ ...s, password: e.target.value }))}
                            placeholder="Leave blank to keep existing"
                          />
                        </div>
                      </>
                    )}
                  </div>
                )}
                {settings.telnetEnabled && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleTestConnection('telnet')}
                    disabled={testing === 'telnet'}
                  >
                    {testing === 'telnet' ? <RefreshCw className="h-4 w-4 animate-spin mr-1" /> : <TestTube className="h-4 w-4 mr-1" />}
                    Test Telnet
                  </Button>
                )}
              </div>

              <Button onClick={handleSaveSettings} disabled={saving}>
                {saving ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
                Save Settings
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Logs Tab */}
        <TabsContent value="logs">
          <Card>
            <CardContent className="px-4 pt-4 pb-4">
              <div className="space-y-2">
                {olt.monitoringLogs.map((log: OltMonitoringLog) => (
                  <div key={log.id} className="flex items-start gap-3 py-2 border-b last:border-0">
                    <div className={`text-xs font-mono px-1.5 py-0.5 rounded ${
                      log.severity === 'error' ? 'bg-red-100 text-red-700' :
                      log.severity === 'warning' ? 'bg-orange-100 text-orange-700' :
                      'bg-gray-100 text-gray-600'
                    }`}>
                      {log.logType}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm">{log.message}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </p>
                    </div>
                  </div>
                ))}
                {olt.monitoringLogs.length === 0 && (
                  <p className="text-center text-gray-400 py-8">No logs yet</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Port Map: a ZTE chassis has cards and slots, the other brands are one box of PON ports */}
        <TabsContent value="portmap">
          {!olt.vendor || olt.vendor.toLowerCase() === 'zte' ? <ZTEChassisView olt={olt} /> : <StandaloneRack olt={olt} />}
        </TabsContent>
      </Tabs>

      {/* ONU Registration Modal */}
      {registeringOnu && (
        <ONURegisterModal
          oltId={id}
          onu={registeringOnu}
          vendor={olt?.vendor ?? null}
          onClose={() => setRegisteringOnu(null)}
          onSuccess={async () => { setRegisteringOnu(null); await handleSyncOLT({ silent: true }); }}
        />
      )}

      {detailOnu && (
        <ONUDetailModal
          oltId={id}
          onu={detailOnu}
          vendor={olt.vendor}
          onClose={() => setDetailOnu(null)}
        />
      )}

      {assigningOnu && (
        <ONUAssignModal
          oltId={id}
          onu={assigningOnu}
          onClose={() => setAssigningOnu(null)}
          onSuccess={fetchOLT}
        />
      )}

      {editingConfigOnu && (
        <ONUConfigEditModal
          oltId={id}
          onu={editingConfigOnu}
          vendor={olt?.vendor ?? null}
          onClose={() => setEditingConfigOnu(null)}
          onSuccess={async () => { setEditingConfigOnu(null); await handleSyncOLT({ silent: true }); }}
        />
      )}
    </div>
  );
}

// ============================================================================
// ONU Config Edit Modal — edit T-CONT/GEM/service-port ONU yang sudah terdaftar
// ============================================================================
function ONUConfigEditModal({
  oltId,
  onu,
  vendor,
  onClose,
  onSuccess,
}: {
  oltId: string;
  onu: ONU;
  vendor: string | null;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const isZTE = (vendor ?? '').toLowerCase() === 'zte';
  // DB port is zero-based, ZTE CLI is one-based — use port + 1
  const ponPort = onu.port + 1;
  const interfaceName = `gpon-onu_${onu.frame}/${onu.slot}/${ponPort}:${onu.onuId}`;

  // `onu.description` (DB) is actually the ZTE "Name" attribute — both
  // `name` and `description` CLI commands used to be set from that one
  // field on registration, so historically it holds the Name value, not
  // a real description. Pre-fill Nama from it, then overwrite both once
  // the live fetch below returns the OLT's real current Name/Description
  // (confirmed live: DB description "marlinarina@rw03" == OLT's "Name:"
  // line; the OLT's actual "Description:" line was a separate, unrelated
  // "ONU-1:1"-style value Salfanet never read at all).
  const [name, setName] = useState(onu.description ?? '');
  const [description, setDescription] = useState('');
  const [loadingLive, setLoadingLive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string[] | null>(null);
  const [committed, setCommitted] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingLive(true);
    fetch(`/api/olt/${oltId}/onus/${onu.id}/detail`)
      .then(async (res) => {
        const json = await res.json();
        if (!active || !res.ok || !json.success) return;
        const parsed = json?.telnet?.detail?.parsed ?? {};
        if (typeof parsed.Name === 'string') setName(parsed.Name);
        if (typeof parsed.Description === 'string') setDescription(parsed.Description);
      })
      .catch(() => { /* keep the DB-derived defaults on failure */ })
      .finally(() => { if (active) setLoadingLive(false); });
    return () => { active = false; };
  }, [oltId, onu.id]);

  const buildPayload = (commit: boolean) => ({
    name: name || undefined,
    description: description || undefined,
    commit,
  });

  const validate = (): string | null => {
    if (!name && !description) return 'Isi nama atau deskripsi ONU terlebih dahulu';
    return null;
  };

  // Step 1: Preview (dry-run)
  const handlePreview = async () => {
    setError(null);
    setPreview(null);
    setCommitted(false);
    const vErr = validate();
    if (vErr) { setError(vErr); return; }
    setSaving(true);
    try {
      const res = await apiAdmin<{ success?: boolean; error?: string; commands?: string[]; dryRun?: boolean }>(
        `/api/olt/${oltId}/onus/${onu.id}/config`,
        { method: 'POST', body: JSON.stringify(buildPayload(false)) }
      );
      if (!res.success) throw new Error(res.error ?? 'Gagal preview config');
      setPreview(res.commands ?? []);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  // Step 2: Commit (execute)
  const handleCommit = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await apiAdmin<{ success?: boolean; error?: string; output?: string }>(
        `/api/olt/${oltId}/onus/${onu.id}/config`,
        { method: 'POST', body: JSON.stringify(buildPayload(true)) }
      );
      if (!res.success) throw new Error(res.error ?? 'Gagal eksekusi config ONU');
      await showSuccess(`Config ONU ${onu.serialNumber ?? interfaceName} diperbarui`);
      setCommitted(true);
      onSuccess();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(2,6,23,0.72)' }}>
      <div className="w-full max-w-md rounded-xl shadow-2xl bg-white dark:bg-slate-950 border border-border max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border">
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-cyan-500" />
            <span className="text-sm font-bold text-foreground">Edit Nama & Deskripsi ONU</span>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-900 dark:hover:text-white text-xl leading-none">×</button>
        </div>
        <div className="p-5 space-y-4">
          {!isZTE && (
            <div className="text-xs p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-amber-700 dark:text-amber-400">
              ⚠ Edit config ONU saat ini hanya didukung untuk OLT ZTE. Vendor terdeteksi: {vendor ?? 'unknown'}.
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs">Interface (dari DB, port+1)</Label>
            <code className="block text-xs font-mono text-cyan-600 dark:text-cyan-400 bg-slate-50 dark:bg-slate-900 rounded p-2 border border-border">
              {interfaceName}
            </code>
          </div>
          {loadingLive && (
            <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              <RefreshCw className="h-3 w-3 animate-spin" /> Mengambil nama & deskripsi terkini dari OLT...
            </div>
          )}
          <div className="space-y-1.5">
            <Label className="text-xs">Nama ONU</Label>
            <Input
              value={name}
              onChange={(e) => { setName(e.target.value); setPreview(null); setCommitted(false); }}
              placeholder="cth: Pelanggan-A"
              className="text-sm"
              disabled={loadingLive}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">Deskripsi</Label>
            <Input
              value={description}
              onChange={(e) => { setDescription(e.target.value); setPreview(null); setCommitted(false); }}
              placeholder="cth: Jl. Merdeka No. 1"
              className="text-sm"
              disabled={loadingLive}
            />
          </div>
          <div className="text-[11px] text-muted-foreground p-2 rounded bg-slate-50 dark:bg-slate-900 border border-border">
            Hanya mengubah nama dan deskripsi ONU di OLT. T-CONT/GEM/service-port/VLAN tidak disentuh —
            gunakan register ulang atau GenieACS untuk perubahan layer-2/3.
          </div>

          {/* Command Preview (dry-run) */}
          {preview && (
            <div className="space-y-1.5">
              <Label className="text-xs text-cyan-600 dark:text-cyan-400">Preview Command (dry-run)</Label>
              <pre className="text-[11px] font-mono bg-gray-950 text-green-300 rounded-lg p-3 overflow-auto max-h-40 whitespace-pre-wrap border border-slate-700">
                {preview.join('\n')}
              </pre>
            </div>
          )}

          {error && (
            <div className="text-xs p-2 rounded bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400">
              {error}
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={onClose} disabled={saving}>Batal</Button>
            {!preview ? (
              <Button onClick={handlePreview} disabled={saving || !isZTE || loadingLive}>
                {saving ? <RefreshCw className="h-4 w-4 animate-spin mr-1" /> : <Eye className="h-4 w-4 mr-1" />}
                {saving ? 'Loading...' : 'Preview Command'}
              </Button>
            ) : (
              <Button onClick={handleCommit} disabled={saving || committed || !isZTE}
                className={committed ? 'bg-green-600 hover:bg-green-600' : ''}>
                {saving ? <RefreshCw className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                {committed ? 'Tersimpan' : saving ? 'Menyimpan...' : 'Konfirmasi & Eksekusi'}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
