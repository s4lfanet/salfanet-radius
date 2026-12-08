import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdminForAi } from '@/server/services/ai/guard'
import { runChat } from '@/server/services/ai/chat.service'

export const dynamic = 'force-dynamic'
export const maxDuration = 120

export async function POST(request: NextRequest) {
  const g = await requireSuperAdminForAi()
  if (!g.ok) return g.response
  const body = await request.json().catch(() => ({}))
  const messages = Array.isArray(body.messages) ? body.messages.filter((m: any) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string') : []
  if (!messages.length || messages[messages.length - 1].role !== 'user') {
    return NextResponse.json({ success: false, error: 'Pesan kosong' }, { status: 400 })
  }
  try {
    const reply = await runChat(messages)
    return NextResponse.json({ success: true, reply })
  } catch (e) {
    return NextResponse.json({ success: false, error: e instanceof Error ? e.message : 'Gagal' }, { status: 502 })
  }
}
