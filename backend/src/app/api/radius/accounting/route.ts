import { NextRequest, NextResponse } from "next/server";
import { rejectNonLocal } from '@/server/middleware/internal-only';
import { createLogger } from '@/lib/logger';

const log = createLogger('radius.accounting');

/**
 * RADIUS Accounting Hook
 * Called by FreeRADIUS REST module for every accounting packet:
 *  - Acct-Status-Type = Start   → user mulai sesi (connect)
 *  - Acct-Status-Type = Stop    → user selesai sesi (disconnect)
 *  - Acct-Status-Type = Interim-Update → update statistik sesi
 *
 * All session data is stored in radacct by FreeRADIUS SQL module.
 * This endpoint just logs for debugging.
 */
export async function POST(request: NextRequest) {
  const blocked = rejectNonLocal(request);
  if (blocked) return blocked;

  try {
    const body = await request.json();
    const {
      username,
      statusType,
      nasIp,
      sessionTime,
      inputOctets,
      outputOctets,
    } = body;

    if (!username || !statusType) {
      // HTTP 204: no attributes to set, rlm_rest treats as success
      return new NextResponse(null, { status: 204 });
    }

    const normalizedStatus = statusType?.toLowerCase();

    if (normalizedStatus === "start") {
      log.info(`[ACCOUNTING] START: ${username} from ${nasIp}`);
    } else if (normalizedStatus === "stop") {
      log.info('Kejadian', { detail: `[ACCOUNTING] STOP: ${username} | session ${sessionTime}s | ` +
        `in: ${inputOctets}B out: ${outputOctets}B` });
    } else if (normalizedStatus === "interim-update" || normalizedStatus === "alive") {
      // FreeRADIUS SQL module handles radacct UPDATE directly — nothing else needed
    }

    // HTTP 204: rlm_rest does not log "Server returned no data" for 204 responses
    return new NextResponse(null, { status: 204 });
  } catch (error: any) {
    log.error("[ACCOUNTING] Error", error);
    // HTTP 204 on error: accounting is handled by SQL module, REST failure is non-fatal
    return new NextResponse(null, { status: 204 });
  }
}
