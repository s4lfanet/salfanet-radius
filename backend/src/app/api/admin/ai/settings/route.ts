import { NextRequest, NextResponse } from 'next/server'
import { requireSuperAdminForAi } from '@/server/services/ai/guard'
import { loadAiConfigPublic, saveAiConfig } from '@/server/services/ai/settings.service'

export const dynamic = 'force-dynamic'

export async function GET() {
  const g = await requireSuperAdminForAi()
  if (!g.ok) return g.response
  return NextResponse.json({ success: true, settings: await loadAiConfigPublic() })
}

export async function PUT(request: NextRequest) {
  const g = await requireSuperAdminForAi()
  if (!g.ok) return g.response
  const body = await request.json().catch(() => ({}))
  await saveAiConfig(body)
  return NextResponse.json({ success: true, settings: await loadAiConfigPublic() })
}
