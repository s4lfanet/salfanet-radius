import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdminForAi } from '@/server/services/ai/guard'
import { loadAiConfig } from '@/server/services/ai/settings.service'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST(request: NextRequest) {
  const g = await requireSuperAdminForAi()
  if (!g.ok) return g.response
  const cfg = await loadAiConfig()
  if (!cfg.enabled || !cfg.voiceEnabled || !cfg.voiceApiKey) {
    return NextResponse.json({ success: false, error: 'Suara AI belum diaktifkan' }, { status: 400 })
  }
  const form = await request.formData()
  const file = form.get('file')
  if (!(file instanceof Blob) || file.size === 0 || file.size > 25 * 1024 * 1024) {
    return NextResponse.json({ success: false, error: 'Audio tidak valid' }, { status: 400 })
  }
  const out = new FormData()
  out.append('file', file, (file as File).name || 'audio.webm')
  out.append('model', cfg.sttModel)
  out.append('language', 'id')
  try {
    const res = await fetch(`${cfg.voiceBaseUrl}/audio/transcriptions`, { method: 'POST', headers: { Authorization: `Bearer ${cfg.voiceApiKey}` }, body: out })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) return NextResponse.json({ success: false, error: `Penyedia suara menolak (${res.status})` }, { status: 502 })
    return NextResponse.json({ success: true, text: String(data.text ?? '') })
  } catch {
    return NextResponse.json({ success: false, error: 'Penyedia suara tidak terjangkau' }, { status: 502 })
  }
}
