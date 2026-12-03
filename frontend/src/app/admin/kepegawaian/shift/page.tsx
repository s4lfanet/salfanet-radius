'use client';

import { useState } from 'react';
import { Clock } from 'lucide-react';
import { ShiftTab } from './ShiftTab';
import { LocationTab } from './LocationTab';
import { RosterTab } from './RosterTab';

const TABS = [
  { id: 'shift', label: 'Shift' },
  { id: 'jadwal', label: 'Jadwal' },
  { id: 'lokasi', label: 'Lokasi kerja' },
] as const;

type TabId = (typeof TABS)[number]['id'];

export default function ShiftPage() {
  const [tab, setTab] = useState<TabId>('shift');

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
          <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><Clock className="h-5 w-5" /></span> Shift &amp; Jadwal
        </h1>
        <p className="text-xs sm:text-sm text-muted-foreground mt-1">
          Atur jam kerja, siapa memakai shift apa pada tanggal berapa, dan titik lokasi untuk absen.
        </p>
      </div>

      <div role="tablist" className="flex gap-1 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors ${tab === t.id ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'shift' && <ShiftTab />}
      {tab === 'jadwal' && <RosterTab />}
      {tab === 'lokasi' && <LocationTab />}
    </div>
  );
}
