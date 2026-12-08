'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, Mic, Send, Settings, Square, Volume2, Loader2, Trash2 } from 'lucide-react';
import { apiAdmin, buildUrl } from '@/lib/api';

interface Msg { role: 'user' | 'assistant'; content: string }

export default function AiAssistantPage() {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voice, setVoice] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const [denied, setDenied] = useState(false);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const msgsRef = useRef<Msg[]>([]);
  msgsRef.current = msgs;

  useEffect(() => {
    apiAdmin<{ settings: { enabled: boolean; hasApiKey: boolean; model: string; voiceEnabled: boolean } }>('/api/admin/ai/settings')
      .then((r) => { setReady(r.settings.enabled && r.settings.hasApiKey && !!r.settings.model); setVoice(r.settings.voiceEnabled); })
      .catch(() => setDenied(true));
  }, []);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    const next = [...msgsRef.current, { role: 'user' as const, content: t }];
    setMsgs(next);
    setInput('');
    setBusy(true);
    try {
      const r = await apiAdmin<{ reply: string }>('/api/admin/ai/chat', { method: 'POST', body: JSON.stringify({ messages: next }) });
      setMsgs([...next, { role: 'assistant', content: r.reply }]);
    } catch (e) {
      setMsgs([...next, { role: 'assistant', content: `⚠️ ${e instanceof Error ? e.message : 'Gagal menghubungi AI'}` }]);
    } finally {
      setBusy(false);
    }
  };

  const toggleRecord = async () => {
    if (recording) { recRef.current?.stop(); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      chunks.current = [];
      rec.ondataavailable = (e) => chunks.current.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((tr) => tr.stop());
        setRecording(false);
        const form = new FormData();
        form.append('file', new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' }), 'suara.webm');
        setBusy(true);
        try {
          const res = await fetch(buildUrl('/api/admin/ai/voice/transcribe'), { method: 'POST', body: form, credentials: 'include' });
          const data = await res.json();
          setBusy(false);
          if (data.success && data.text) { await send(data.text); return; }
          setMsgs((m) => [...m, { role: 'assistant', content: `⚠️ ${data.error || 'Suara tidak terbaca'}` }]);
        } catch {
          setBusy(false);
          setMsgs((m) => [...m, { role: 'assistant', content: '⚠️ Gagal mengirim suara' }]);
        }
      };
      recRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setMsgs((m) => [...m, { role: 'assistant', content: '⚠️ Izin mikrofon ditolak' }]);
    }
  };

  const speak = async (text: string) => {
    try {
      const res = await fetch(buildUrl('/api/admin/ai/voice/speak'), { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }) });
      if (!res.ok) return;
      audioRef.current?.pause();
      audioRef.current = new Audio(URL.createObjectURL(await res.blob()));
      void audioRef.current.play();
    } catch { /* ignore */ }
  };

  if (denied) return <div className="p-4 text-sm text-muted-foreground">Halaman ini hanya untuk Super Admin.</div>;

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-3xl flex-col">
      <div className="mb-3 flex items-center gap-3">
        <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm sm:inline-flex"><Bot className="h-5 w-5" /></span>
        <div className="flex-1">
          <h1 className="text-[1.375rem] font-bold tracking-tight text-foreground sm:text-2xl">Asisten AI & Suara</h1>
          <p className="text-xs text-muted-foreground">Tanya apa saja tentang data Salfanet Radius, ketik atau bicara</p>
        </div>
        {msgs.length > 0 && <button onClick={() => setMsgs([])} aria-label="Hapus percakapan" className="rounded-lg p-2 hover:bg-muted"><Trash2 className="h-4 w-4" /></button>}
        <Link href="/admin/settings/ai" aria-label="Integrasi AI" className="rounded-lg p-2 hover:bg-muted"><Settings className="h-4 w-4" /></Link>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto rounded-xl border border-border p-3 text-sm">
        {ready === false && <p className="text-muted-foreground">Asisten belum aktif. Atur dan tes di <Link className="underline" href="/admin/settings/ai">Integrasi AI</Link>.</p>}
        {ready && msgs.length === 0 && <p className="text-muted-foreground">Contoh: “Berapa pelanggan aktif?”, “Tagihan yang belum dibayar bulan ini”, “Cara mengatur isolir”.</p>}
        {msgs.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'ml-12 rounded-xl bg-primary/10 px-3 py-2' : 'mr-12 whitespace-pre-wrap rounded-xl bg-muted px-3 py-2'}>
            {m.content}
            {m.role === 'assistant' && voice && !m.content.startsWith('⚠️') && (
              <button onClick={() => speak(m.content)} aria-label="Bacakan" className="ml-2 inline-block align-middle text-muted-foreground"><Volume2 className="h-3.5 w-3.5" /></button>
            )}
          </div>
        ))}
        {busy && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Memproses…</p>}
        <div ref={endRef} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="mt-3 flex items-center gap-2">
        {voice && (
          <button type="button" onClick={toggleRecord} aria-label={recording ? 'Berhenti merekam' : 'Rekam suara'}
            className={`rounded-lg border border-border p-2.5 ${recording ? 'bg-red-500 text-white' : 'hover:bg-muted'}`}>
            {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        )}
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tulis pertanyaan…" disabled={ready === false}
          className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2.5 text-sm" />
        <button type="submit" disabled={busy || !input.trim()} aria-label="Kirim" className="ao-gradient-primary rounded-lg p-2.5 text-white disabled:opacity-50"><Send className="h-4 w-4" /></button>
      </form>
    </div>
  );
}
