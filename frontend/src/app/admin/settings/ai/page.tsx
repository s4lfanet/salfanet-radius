'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bot, Save, Loader2, ShieldCheck, Zap } from 'lucide-react';
import { useToast } from '@/components/cyberpunk/CyberToast';
import { apiAdmin } from '@/lib/api';

interface AiSettings {
  enabled: boolean;
  provider: 'openai' | 'anthropic';
  baseUrl: string;
  hasApiKey: boolean;
  model: string;
  voiceEnabled: boolean;
  voiceBaseUrl: string;
  hasVoiceApiKey: boolean;
  sttModel: string;
  ttsModel: string;
  ttsVoice: string;
  extraPrompt: string;
}

// Preset hanya mengisi alamat & contoh model; semua bisa diubah bebas.
const PRESETS: { label: string; provider: 'openai' | 'anthropic'; baseUrl: string; model: string }[] = [
  { label: 'OpenAI', provider: 'openai', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  { label: 'OpenRouter', provider: 'openai', baseUrl: 'https://openrouter.ai/api/v1', model: 'anthropic/claude-sonnet-4.5' },
  { label: 'Claude (Anthropic)', provider: 'anthropic', baseUrl: 'https://api.anthropic.com', model: 'claude-sonnet-4-5' },
  { label: 'Gemini', provider: 'openai', baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai', model: 'gemini-2.0-flash' },
  { label: 'Hermes / lainnya', provider: 'openai', baseUrl: '', model: '' },
];

const inputCls = 'w-full rounded-lg border border-border bg-background px-3 py-2 text-sm';

export default function AiSettingsPage() {
  const { addToast } = useToast();
  const [s, setS] = useState<AiSettings | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [voiceKey, setVoiceKey] = useState('');
  const [saving, setSaving] = useState(false);
  const [denied, setDenied] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<{ chat: { ok: boolean; message: string; ms?: number }; voice?: { ok: boolean; message: string; ms?: number } } | null>(null);

  useEffect(() => {
    apiAdmin<{ settings: AiSettings }>('/api/admin/ai/settings')
      .then((r) => setS(r.settings))
      .catch(() => setDenied(true));
  }, []);

  if (denied) return <div className="p-4 text-sm text-muted-foreground">Halaman ini hanya untuk Super Admin.</div>;
  if (!s) return <div className="flex h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;

  const set = <K extends keyof AiSettings>(k: K, v: AiSettings[K]) => setS({ ...s, [k]: v });

  const persist = async () => {
    const r = await apiAdmin<{ settings: AiSettings }>('/api/admin/ai/settings', {
      method: 'PUT',
      body: JSON.stringify({ ...s, apiKey, voiceApiKey: voiceKey }),
    });
    setS(r.settings);
    setApiKey('');
    setVoiceKey('');
  };

  const runTest = async () => {
    setTesting(true);
    setTest(null);
    try {
      await persist();
      const r = await apiAdmin<{ result: NonNullable<typeof test> }>('/api/admin/ai/test', { method: 'POST' });
      setTest(r.result);
    } catch (e) {
      setTest({ chat: { ok: false, message: e instanceof Error ? e.message : 'Tes gagal dijalankan' } });
    } finally {
      setTesting(false);
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await persist();
      addToast({ type: 'success', title: 'Tersimpan', description: 'Pengaturan asisten AI disimpan.', duration: 2000 });
    } catch {
      addToast({ type: 'error', title: 'Gagal', description: 'Pengaturan tidak bisa disimpan.', duration: 4000 });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="max-w-2xl space-y-5 p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm sm:inline-flex"><Bot className="h-5 w-5" /></span>
        <div>
          <h1 className="text-[1.375rem] font-bold tracking-tight text-foreground sm:text-2xl">Integrasi AI</h1>
          <p className="text-xs text-muted-foreground">Atur penyedia AI dan tes apakah integrasinya berhasil. Asisten dan suara ada di halaman terpisah.</p>
        </div>
      </div>

      <div className="flex gap-2 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <p>Hanya Super Admin. Asisten hanya membaca data (tidak mengubah). Password, token, dan API key tidak pernah dikirim ke penyedia AI. Pertanyaan dan data yang dibaca dikirim ke penyedia yang Anda pilih; riwayat chat tidak disimpan di server.</p>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input type="checkbox" checked={s.enabled} onChange={(e) => set('enabled', e.target.checked)} /> Aktifkan asisten AI
      </label>

      <div>
        <p className="mb-1 text-sm font-medium">Penyedia</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button key={p.label} type="button" className="rounded-lg border border-border px-3 py-1.5 text-xs hover:bg-muted"
              onClick={() => setS({ ...s, provider: p.provider, baseUrl: p.baseUrl, model: p.model })}>{p.label}</button>
          ))}
        </div>
      </div>

      <div className="grid gap-3">
        <label className="text-sm">Jenis API
          <select className={inputCls} value={s.provider} onChange={(e) => set('provider', e.target.value as AiSettings['provider'])}>
            <option value="openai">Kompatibel OpenAI (OpenAI, OpenRouter, Gemini, Hermes, Ollama, dll)</option>
            <option value="anthropic">Claude (Anthropic)</option>
          </select>
        </label>
        <label className="text-sm">Alamat API
          <input className={inputCls} value={s.baseUrl} onChange={(e) => set('baseUrl', e.target.value)} placeholder="https://.../v1" />
        </label>
        <label className="text-sm">API key {s.hasApiKey && <span className="text-xs text-muted-foreground">(sudah tersimpan, kosongkan untuk tetap)</span>}
          <input className={inputCls} type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
        </label>
        <label className="text-sm">Model
          <input className={inputCls} value={s.model} onChange={(e) => set('model', e.target.value)} placeholder="nama model" />
        </label>
        <label className="text-sm">Instruksi tambahan (opsional)
          <textarea className={inputCls} rows={3} value={s.extraPrompt} onChange={(e) => set('extraPrompt', e.target.value)} />
        </label>
      </div>

      <div className="space-y-3 rounded-lg border border-border p-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" checked={s.voiceEnabled} onChange={(e) => set('voiceEnabled', e.target.checked)} /> Aktifkan suara (layanan suara penyedia AI)
        </label>
        {s.voiceEnabled && (
          <div className="grid gap-3">
            <p className="text-xs text-muted-foreground">Memakai endpoint /audio/transcriptions dan /audio/speech (format OpenAI). Kosongkan alamat dan key untuk memakai yang di atas.</p>
            <label className="text-sm">Alamat API suara
              <input className={inputCls} value={s.voiceBaseUrl} onChange={(e) => set('voiceBaseUrl', e.target.value)} placeholder="sama dengan alamat API" />
            </label>
            <label className="text-sm">API key suara {s.hasVoiceApiKey && <span className="text-xs text-muted-foreground">(tersimpan)</span>}
              <input className={inputCls} type="password" autoComplete="off" value={voiceKey} onChange={(e) => setVoiceKey(e.target.value)} />
            </label>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-sm">Model suara→teks<input className={inputCls} value={s.sttModel} onChange={(e) => set('sttModel', e.target.value)} /></label>
              <label className="text-sm">Model teks→suara<input className={inputCls} value={s.ttsModel} onChange={(e) => set('ttsModel', e.target.value)} /></label>
              <label className="text-sm">Suara<input className={inputCls} value={s.ttsVoice} onChange={(e) => set('ttsVoice', e.target.value)} /></label>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving || testing} className="ao-gradient-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Simpan
        </button>
        <button type="button" onClick={runTest} disabled={saving || testing} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm font-semibold disabled:opacity-60">
          {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />} Simpan & tes koneksi
        </button>
        <Link href="/admin/asisten-ai" className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm hover:bg-muted"><Bot className="h-4 w-4" /> Buka asisten</Link>
      </div>

      {test && (
        <div className="space-y-2 text-sm" role="status">
          <p className={`rounded-lg border p-3 ${test.chat.ok ? 'border-green-500/40 bg-green-500/10' : 'border-red-500/40 bg-red-500/10'}`}>
            <b>{test.chat.ok ? 'Chat berhasil' : 'Chat gagal'}</b>{test.chat.ms ? ` (${test.chat.ms} ms)` : ''}: {test.chat.message}
          </p>
          {test.voice && (
            <p className={`rounded-lg border p-3 ${test.voice.ok ? 'border-green-500/40 bg-green-500/10' : 'border-red-500/40 bg-red-500/10'}`}>
              <b>{test.voice.ok ? 'Suara berhasil' : 'Suara gagal'}</b>{test.voice.ms ? ` (${test.voice.ms} ms)` : ''}: {test.voice.message}
            </p>
          )}
        </div>
      )}
    </form>
  );
}
