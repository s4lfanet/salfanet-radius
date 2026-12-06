'use client';

import { useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, CircleMarker, Circle, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import type { LivePerson, TrailPoint, TrackingStatus } from '@/types/api/kepegawaian';

const COLOR: Record<TrackingStatus, string> = { ONLINE: '#16a34a', OFFLINE: '#9ca3af', BREAK: '#f59e0b' };

function pin(status: TrackingStatus, selected: boolean) {
  const size = selected ? 22 : 16;
  return L.divIcon({
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<span style="display:block;width:${size}px;height:${size}px;border-radius:9999px;background:${COLOR[status]};border:3px solid #fff;box-shadow:0 1px 6px rgba(0,0,0,.45)"></span>`,
  });
}

function Fit({ points }: { points: [number, number][] }) {
  const map = useMap();
  const key = points.map((p) => p.join(',')).join('|');
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) map.setView(points[0], 16);
    else map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 17 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

export interface MyLocation { lat: number; lng: number; accuracy: number | null }

const MY_ICON = L.divIcon({
  className: '',
  iconSize: [20, 20],
  iconAnchor: [10, 10],
  html: '<span style="display:block;width:20px;height:20px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 4px rgba(37,99,235,.25),0 1px 6px rgba(0,0,0,.45)"></span>',
});

interface Props {
  me?: MyLocation | null;
  people: LivePerson[];
  selectedId: string | null;
  trail: TrailPoint[];
  onSelect: (employeeId: string) => void;
}

export default function TrackingMap({ me, people, selectedId, trail, onSelect }: Props) {
  const located = people.filter((p) => p.position);
  const route: [number, number][] = trail.map((t) => [t.lat, t.lng]);
  const fitPoints: [number, number][] = route.length > 0
    ? route
    : [...located.map((p): [number, number] => [p.position!.lat, p.position!.lng]), ...(me ? [[me.lat, me.lng] as [number, number]] : [])];

  return (
    <MapContainer center={[-2.5, 118]} zoom={5} scrollWheelZoom style={{ height: '100%', width: '100%', minHeight: 360 }}>
      <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <Fit points={fitPoints} />
      {route.length > 1 && <Polyline positions={route} pathOptions={{ color: '#465fff', weight: 4, opacity: 0.8 }} />}
      {trail.filter((t) => t.flag).map((t, i) => (
        <CircleMarker key={i} center={[t.lat, t.lng]} radius={6} pathOptions={{ color: '#7c3aed', fillColor: '#7c3aed', fillOpacity: 0.9 }}>
          <Popup><div style={{ minWidth: 200, padding: '10px 14px', color: '#111827', lineHeight: 1.45, fontSize: 13 }}>Titik bertanda: {t.flag}</div></Popup>
        </CircleMarker>
      ))}
      {me && (
        <>
          {me.accuracy !== null && me.accuracy < 500 && <Circle center={[me.lat, me.lng]} radius={me.accuracy} pathOptions={{ color: '#2563eb', weight: 1, fillOpacity: 0.08 }} />}
          <Marker position={[me.lat, me.lng]} icon={MY_ICON} zIndexOffset={1000}>
            <Popup>
              <div style={{ minWidth: 200, padding: '10px 14px', color: '#111827', lineHeight: 1.45, fontSize: 13 }}>
                <strong>Lokasi saya</strong>
                {me.accuracy !== null && <><br />Akurasi ±{Math.round(me.accuracy)} m</>}
              </div>
            </Popup>
          </Marker>
        </>
      )}
      {located.map((p) => (
        <Marker key={p.employeeId} position={[p.position!.lat, p.position!.lng]} icon={pin(p.status, p.employeeId === selectedId)} eventHandlers={{ click: () => onSelect(p.employeeId) }}>
          <Popup>
            <div style={{ minWidth: 200, padding: '10px 14px', color: '#111827', lineHeight: 1.45, fontSize: 13 }}>
              <strong>{p.name}</strong>
              <br />
              {p.status === 'ONLINE' ? 'Online' : p.status === 'BREAK' ? 'Istirahat' : 'Tidak ada sinyal'}
              {p.lastSeenMinutes !== null && ` · ${p.lastSeenMinutes} menit lalu`}
              {p.position!.battery !== null && ` · baterai ${p.position!.battery}%`}
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
