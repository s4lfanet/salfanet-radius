'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';

export interface PickerOdp {
  id: string;
  name: string;
  distance: number;
  availablePorts: number[];
  portCount: number;
  ponPort: number;
  odc?: { name: string };
  olt: { name: string };
}

interface Props {
  odps: PickerOdp[];
  selectedOdpId: string | null;
  selectedPort: number | null;
  onSelectOdp: (odp: PickerOdp) => void;
  onSelectPort: (port: number) => void;
  /** Port the customer already uses (edit mode): shown as free so it can be kept. */
  currentOdpId?: string;
  currentPort?: number;
}

/** ODP list with search and a port grid that also shows taken ports. */
export default function OdpPortPicker({ odps, selectedOdpId, selectedPort, onSelectOdp, onSelectPort, currentOdpId, currentPort }: Props) {
  const [q, setQ] = useState('');

  const freePorts = (o: PickerOdp) =>
    o.id === currentOdpId && currentPort != null && !o.availablePorts.includes(currentPort)
      ? [...o.availablePorts, currentPort].sort((a, b) => a - b)
      : o.availablePorts;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return s ? odps.filter((o) => `${o.name} ${o.odc?.name ?? ''} ${o.olt.name}`.toLowerCase().includes(s)) : odps;
  }, [odps, q]);

  const selected = odps.find((o) => o.id === selectedOdpId) ?? null;
  const selectedFree = selected ? freePorts(selected) : [];

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari ODP, ODC, atau OLT"
          className="w-full rounded-lg border border-border bg-card py-2 pl-9 pr-3 text-sm"
        />
      </div>

      {list.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada ODP yang cocok</p>
      ) : (
        <div className="max-h-72 space-y-2 overflow-y-auto">
          {list.map((o) => {
            const free = freePorts(o);
            const full = free.length === 0;
            return (
              <button
                key={o.id}
                type="button"
                disabled={full}
                onClick={() => onSelectOdp(o)}
                className={`w-full rounded-lg border-2 p-3 text-left transition ${
                  selectedOdpId === o.id ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : full ? 'cursor-not-allowed border-border opacity-50' : 'border-border hover:bg-muted'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="font-medium text-foreground">
                    {o.name}
                    {o.id === currentOdpId && <span className="ml-2 text-xs text-muted-foreground">saat ini</span>}
                  </span>
                  <span className="whitespace-nowrap text-sm font-semibold text-blue-600 dark:text-blue-400">{o.distance} km</span>
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  {o.olt.name}, PON {o.ponPort}{o.odc ? `, ${o.odc.name}` : ''}
                </div>
                <div className={`mt-1 text-xs font-medium ${full ? 'text-red-600 dark:text-red-400' : 'text-green-700 dark:text-green-300'}`}>
                  {full ? 'Penuh' : `${free.length} dari ${o.portCount} port kosong`}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {selected && (
        <div className="rounded-lg bg-muted/50 p-3">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Pilih port</span>
            {selectedFree.length > 0 && (
              <button type="button" onClick={() => onSelectPort(selectedFree[0])} className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                Pakai port kosong pertama ({selectedFree[0]})
              </button>
            )}
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: selected.portCount }, (_, i) => i + 1).map((port) => {
              const free = selectedFree.includes(port);
              return (
                <button
                  key={port}
                  type="button"
                  disabled={!free}
                  onClick={() => onSelectPort(port)}
                  title={free ? 'Kosong' : 'Terpakai'}
                  className={`rounded-lg border-2 p-2 text-sm font-medium transition ${
                    selectedPort === port
                      ? 'border-green-500 bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300'
                      : free
                      ? 'border-border hover:border-green-300'
                      : 'cursor-not-allowed border-border bg-muted text-muted-foreground line-through opacity-60'
                  }`}
                >
                  {port}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
