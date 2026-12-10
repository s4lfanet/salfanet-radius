'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Marker, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { Route as RouteIcon, Plus, Minus, Save, X } from 'lucide-react';
import { showError, showSuccess } from '@/lib/sweetalert';
import { apiAdmin } from '@/lib/api';
import type { ConnectionLine } from './UnifiedNetworkMap';

export type LatLng = [number, number];

/** Meters along a polyline (haversine). */
export function pathLength(points: LatLng[]): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const [la1, lo1] = points[i - 1];
    const [la2, lo2] = points[i];
    const a = Math.sin(rad(la2 - la1) / 2) ** 2 + Math.cos(rad(la1)) * Math.cos(rad(la2)) * Math.sin(rad(lo2 - lo1) / 2) ** 2;
    total += 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  return total;
}

export const formatDistance = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`);

/** Points to draw for a line: the saved route, always pinned to the nodes' current positions. */
export function linePositions(c: ConnectionLine): LatLng[] {
  const from: LatLng = [c.from.lat, c.from.lng];
  const to: LatLng = [c.to.lat, c.to.lng];
  return c.path && c.path.length >= 2 ? [from, ...c.path.slice(1, -1), to] : [from, to];
}

const vertexIcon = L.divIcon({
  className: '',
  html: '<div style="width:14px;height:14px;border-radius:50%;background:#fff;border:3px solid #2563eb;box-shadow:0 1px 3px rgba(0,0,0,.4)"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});
const midIcon = L.divIcon({
  className: '',
  html: '<div style="width:10px;height:10px;border-radius:50%;background:#2563eb;opacity:.55;border:1px solid #fff"></div>',
  iconSize: [10, 10],
  iconAnchor: [5, 5],
});

interface Props {
  conn: ConnectionLine;
  onClose: () => void;
  onSaved: () => void;
}

/** Draws the line being edited (drag points, tap a small dot to add one, double-tap or hold a point to remove it) and the save panel. */
export default function RouteEditor({ conn, onClose, onSaved }: Props) {
  const [points, setPoints] = useState<LatLng[]>(() => linePositions(conn));
  const [pathType, setPathType] = useState<'manual' | 'auto'>(conn.pathType === 'auto' ? 'auto' : 'manual');
  const [busy, setBusy] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (panel.current) {
      L.DomEvent.disableClickPropagation(panel.current);
      L.DomEvent.disableScrollPropagation(panel.current);
    }
  }, []);

  const move = (i: number, p: LatLng) => { setPoints((cur) => cur.map((x, k) => (k === i ? p : x))); setPathType('manual'); };
  const insertAt = (i: number, p: LatLng) => { setPoints((cur) => [...cur.slice(0, i), p, ...cur.slice(i)]); setPathType('manual'); };
  const remove = (i: number) => { setPoints((cur) => (cur.length > 2 && i > 0 && i < cur.length - 1 ? cur.filter((_, k) => k !== i) : cur)); setPathType('manual'); };
  const addMidpoints = () => {
    setPoints((cur) => {
      const out: LatLng[] = [cur[0]];
      for (let i = 1; i < cur.length; i++) {
        out.push([(cur[i - 1][0] + cur[i][0]) / 2, (cur[i - 1][1] + cur[i][1]) / 2], cur[i]);
      }
      return out.length > 400 ? cur : out;
    });
    setPathType('manual');
  };

  const follow = async () => {
    setBusy(true);
    try {
      const r = await apiAdmin<{ success: boolean; coordinates?: LatLng[]; error?: string }>('/api/network/route-paths/auto', {
        method: 'POST',
        body: JSON.stringify({ from: { lat: conn.from.lat, lng: conn.from.lng }, to: { lat: conn.to.lat, lng: conn.to.lng } }),
      });
      if (!r.success || !r.coordinates) throw new Error(r.error || 'Rute jalan tidak ditemukan');
      // OSRM snaps the ends to the nearest road; keep them on the nodes.
      setPoints([[conn.from.lat, conn.from.lng], ...r.coordinates.slice(1, -1), [conn.to.lat, conn.to.lng]]);
      setPathType('auto');
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Rute jalan tidak ditemukan. Gambar jalur secara manual.');
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const straight = points.length === 2;
      const r = straight
        ? await apiAdmin<{ success: boolean; error?: string }>(`/api/network/route-paths?from=${encodeURIComponent(conn.from.id)}&to=${encodeURIComponent(conn.to.id)}`, { method: 'DELETE' })
        : await apiAdmin<{ success: boolean; error?: string }>('/api/network/route-paths', {
            method: 'PUT',
            body: JSON.stringify({ fromType: conn.from.type, fromId: conn.from.id, toType: conn.to.type, toId: conn.to.id, coordinates: points, pathType }),
          });
      if (!r.success) throw new Error(r.error || 'Gagal menyimpan jalur');
      showSuccess(straight ? 'Jalur dikembalikan lurus' : 'Jalur tersimpan');
      onSaved();
    } catch (e) {
      showError(e instanceof Error ? e.message : 'Gagal menyimpan jalur');
    } finally {
      setBusy(false);
    }
  };

  const btn = 'flex items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-muted disabled:opacity-50';

  return (
    <>
      <Polyline positions={points} pathOptions={{ color: '#2563eb', weight: 4, opacity: 0.9, dashArray: '8 6' }} interactive={false} />
      {points.slice(1).map((p, k) => {
        const a = points[k];
        return (
          <Marker
            key={`mid-${k}-${points.length}`}
            position={[(a[0] + p[0]) / 2, (a[1] + p[1]) / 2]}
            icon={midIcon}
            zIndexOffset={400}
            eventHandlers={{ click: (e) => insertAt(k + 1, [e.latlng.lat, e.latlng.lng]) }}
          />
        );
      })}
      {points.map((p, i) => {
        const end = i === 0 || i === points.length - 1;
        return (
          <Marker
            key={`pt-${i}-${points.length}`}
            position={p}
            icon={vertexIcon}
            draggable={!end}
            opacity={end ? 0 : 1}
            interactive={!end}
            zIndexOffset={500}
            eventHandlers={{
              dragend: (e) => { const ll = (e.target as L.Marker).getLatLng(); move(i, [ll.lat, ll.lng]); },
              dblclick: () => remove(i),
              contextmenu: () => remove(i),
            }}
          />
        );
      })}

      <div ref={panel} className="absolute bottom-4 left-1/2 z-[1000] w-[min(92vw,440px)] -translate-x-1/2 rounded-xl border border-border bg-card p-3 shadow-lg">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-foreground">{conn.from.name} → {conn.to.name}</p>
          <span className="text-xs font-medium text-muted-foreground">{formatDistance(pathLength(points))}</span>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">Geser titik untuk membelokkan. Ketuk titik kecil untuk menambah, ketuk dua kali atau tahan titik untuk menghapus.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" className={btn} disabled={busy} onClick={follow}><RouteIcon className="h-3.5 w-3.5" />Ikuti jalan</button>
          <button type="button" className={btn} disabled={busy} onClick={addMidpoints}><Plus className="h-3.5 w-3.5" />Tambah titik</button>
          <button type="button" className={btn} disabled={busy} onClick={() => { setPoints([[conn.from.lat, conn.from.lng], [conn.to.lat, conn.to.lng]]); setPathType('manual'); }}><Minus className="h-3.5 w-3.5" />Lurus</button>
        </div>
        <div className="mt-2 flex justify-end gap-2">
          <button type="button" className={btn} disabled={busy} onClick={onClose}><X className="h-3.5 w-3.5" />Batal</button>
          <button type="button" className="flex items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50" disabled={busy} onClick={save}>
            <Save className="h-3.5 w-3.5" />Simpan jalur
          </button>
        </div>
      </div>
    </>
  );
}

