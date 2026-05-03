// =============================================================================
// /api/health — used by Render's healthCheckPath in render.yaml
// =============================================================================
// Render hits this endpoint right after deploy and periodically thereafter.
// Returning 200 marks the dashboard service healthy. The keep-warm cron also
// pings this URL every 10 min to prevent free-tier sleep.
// =============================================================================

import { NextResponse } from 'next/server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  return NextResponse.json(
    {
      status: 'ok',
      service: 'dashboard',
      timestamp: new Date().toISOString(),
    },
    { status: 200 },
  )
}
