import 'server-only'
import { NextResponse } from 'next/server'
import { checkAuth } from '@/server/middleware/api-auth'

/** Only SUPER_ADMIN may use the AI assistant (it can read everything). */
export async function requireSuperAdminForAi() {
  const auth = await checkAuth()
  if (!auth.authorized) return { ok: false as const, response: auth.response }
  const role = (auth.session.user as any).role
  if (role !== 'SUPER_ADMIN') {
    return { ok: false as const, response: NextResponse.json({ success: false, error: 'Hanya Super Admin' }, { status: 403 }) }
  }
  return { ok: true as const }
}
