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
  const body = await request.json().catch(() => ({}))
  const text = String(body.text ?? '').slice(0, 4000)
  if (!text) return NextResponse.json({ success: false, error: 'Teks kosong' }, { status: 400 })
  try {
    const res = await fetch(`${cfg.voiceBaseUrl}/audio/speech`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cfg.voiceApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: cfg.ttsModel, voice: cfg.ttsVoice, input: text, response_format: 'mp3' }),
    })
    if (!res.ok) return NextResponse.json({ success: false, error: `Penyedia suara menolak (${res.status})` }, { status: 502 })
    return new NextResponse(await res.arrayBuffer(), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ success: false, error: 'Penyedia suara tidak terjangkau' }, { status: 502 })
  }
}
