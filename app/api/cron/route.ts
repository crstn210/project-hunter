import { NextRequest, NextResponse } from 'next/server'
import { scrapeLogger } from '@/lib/logger'
import { qstash } from '@/lib/queue'

export const dynamic = 'force-dynamic'
export const maxDuration = 300 // 5 minutes (Vercel Pro max)

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  // Simple auth check (optional but recommended)
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    scrapeLogger.warn('Unauthorized cron attempt')
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    scrapeLogger.info('Cron endpoint triggered')
    // Run pipeline via QStash instead of synchronously blocking
    const result = await qstash.publishJSON({
      url: `${process.env.NEXT_PUBLIC_APP_URL}/api/queue/scrape`,
      body: { trigger: "cron" }
    })

    return NextResponse.json({
      success: true,
      message: 'Scraping Pipeline enqueued to QStash',
      data: result,
    })
  } catch (error) {
    scrapeLogger.error({ error }, 'Cron execution failed')
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}

// Also support POST for webhook-style calls
export async function POST(request: NextRequest) {
  return GET(request)
}