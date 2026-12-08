'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Bot, Mic, Send, Settings, Square, Volume2, X, Loader2 } from 'lucide-react';
import { apiAdmin, buildUrl } from '@/lib/api';

interface Msg { role: 'user' | 'assistant'; content: string }

export default function AiAssistantPanel() {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [voice, setVoice] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!open || ready !== null) return;
    apiAdmin<{ settings: { enabled: boolean; hasApiKey: boolean; model: string; voiceEnabled: boolean } }>('/api/admin/ai/settings')
      .then((r) => { setReady(r.settings.enabled && r.settings.hasApiKey && !!r.settings.model); setVoice(r.settings.voiceEnabled); })
      .catch(() => setReady(false));
  }, [open, ready]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs, busy]);

  const send = async (text: string) => {
    const t = text.trim();
    if (!t || busy) return;
    const next = [...msgs, { role: 'user' as const, content: t }];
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
        const blob = new Blob(chunks.current, { type: rec.mimeType || 'audio/webm' });
        const form = new FormData();
        form.append('file', blob, 'suara.webm');
        setBusy(true);
        try {
          const res = await fetch(buildUrl('/api/admin/ai/voice/transcribe'), { method: 'POST', body: form, credentials: 'include' });
          const data = await res.json();
          if (data.success && data.text) { setBusy(false); await send(data.text); return; }
          setMsgs((m) => [...m, { role: 'assistant', content: `⚠️ ${data.error || 'Suara tidak terbaca'}` }]);
        } catch {
          setMsgs((m) => [...m, { role: 'assistant', content: '⚠️ Gagal mengirim suara' }]);
        }
        setBusy(false);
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
      const url = URL.createObjectURL(await res.blob());
      audioRef.current?.pause();
      audioRef.current = new Audio(url);
      void audioRef.current.play();
    } catch { /* ignore */ }
  };

  return (
    <>
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Buka asisten AI"
          className="ao-gradient-primary fixed bottom-5 right-5 z-40 flex h-12 w-12 items-center justify-center rounded-full text-white shadow-lg">
          <Bot className="h-6 w-6" />
        </button>
      )}
      {open && (
        <div className="fixed inset-x-2 bottom-2 z-50 flex h-[min(34rem,80vh)] flex-col rounded-2xl border border-border bg-background shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-96">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2">
            <Bot className="h-5 w-5" />
            <p className="flex-1 text-sm font-semibold">Asisten AI</p>
            <Link href="/admin/settings/ai" aria-label="Pengaturan AI" className="rounded-lg p-1.5 hover:bg-muted"><Settings className="h-4 w-4" /></Link>
            <button onClick={() => setOpen(false)} aria-label="Tutup" className="rounded-lg p-1.5 hover:bg-muted"><X className="h-4 w-4" /></button>
          </div>
          <div className="flex-1 space-y-2 overflow-y-auto p-3 text-sm">
            {ready === false && <p className="text-muted-foreground">Asisten belum diaktifkan. Atur penyedia AI di <Link className="underline" href="/admin/settings/ai">Pengaturan AI</Link>.</p>}
            {ready && msgs.length === 0 && <p className="text-muted-foreground">Tanyakan apa saja tentang data Salfanet Radius, misalnya jumlah pelanggan aktif atau cara mengatur fitur.</p>}
            {msgs.map((m, i) => (
              <div key={i} className={m.role === 'user' ? 'ml-8 rounded-xl bg-primary/10 px-3 py-2' : 'mr-8 whitespace-pre-wrap rounded-xl bg-muted px-3 py-2'}>
                {m.content}
                {m.role === 'assistant' && voice && !m.content.startsWith('⚠️') && (
                  <button onClick={() => speak(m.content)} aria-label="Bacakan" className="ml-2 inline-block align-middle text-muted-foreground"><Volume2 className="h-3.5 w-3.5" /></button>
                )}
              </div>
            ))}
            {busy && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Memproses…</p>}
            <div ref={endRef} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex items-center gap-2 border-t border-border p-2">
            {voice && (
              <button type="button" onClick={toggleRecord} aria-label={recording ? 'Berhenti merekam' : 'Rekam suara'}
                className={`rounded-lg p-2 ${recording ? 'bg-red-500 text-white' : 'hover:bg-muted'}`}>
                {recording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            )}
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Tulis pertanyaan…" disabled={ready === false}
              className="min-w-0 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Kirim" className="ao-gradient-primary rounded-lg p-2 text-white disabled:opacity-50"><Send className="h-4 w-4" /></button>
          </form>
        </div>
      )}
    </>
  );
}
