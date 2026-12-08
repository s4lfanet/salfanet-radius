import { NextResponse } from 'next/server'
import { requireSuperAdminForAi } from '@/server/services/ai/guard'
import { testAiIntegration } from '@/server/services/ai/chat.service'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function POST() {
  const g = await requireSuperAdminForAi()
  if (!g.ok) return g.response
  return NextResponse.json({ success: true, result: await testAiIntegration() })
}
