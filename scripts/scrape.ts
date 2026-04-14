#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { scrapeAndFilterRemotiveJobs } from '@/lib/scraping/remotive'
import { scrapeAndFilterWeWorkRemotelyJobs } from '@/lib/scraping/weworkremotely'
import { scrapeAndFilterHackerNewsJobs } from '@/lib/scraping/hackernews'
import { scrapeAndFilterRemoteOkJobs } from '@/lib/scraping/remoteok'
import { scrapeAndFilterYCombinatorJobs } from '@/lib/scraping/ycombinator'
import { scrapeAndFilterStackOverflowJobs } from '@/lib/scraping/stackoverflow'
import { scrapeAndFilterIndeedJobs } from '@/lib/scraping/indeed'
import { scrapeAndFilterAngelListJobs } from '@/lib/scraping/angellist'
import { RSS_SOURCES, scrapeAndFilterRssJobs } from '@/lib/scraping/rss'
import { scrapeLogger } from '@/lib/logger'

async function main() {
  scrapeLogger.info('Starting multi‑source scraper')
  
  // Get the first user (for now, single‑user setup)
  const user = await prisma.user.findFirst({
    include: { profile: true },
  })
  
  if (!user) {
    scrapeLogger.error('No user found in database')
    process.exit(1)
  }
  
  if (!user.profile) {
    scrapeLogger.error('User has no profile')
    process.exit(1)
  }
  
  // Parse preferences from JSON string
  let preferences
  try {
    preferences = JSON.parse(user.profile.preferences)
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to parse user preferences')
    process.exit(1)
  }
  
  scrapeLogger.info({ userId: user.id, email: user.email }, 'Scraping for user')
  
  const results: { saved: number; filtered: number; total: number; source: string }[] = []
  
  // Run Remotive scraper
  scrapeLogger.info('--- Remotive ---')
  try {
    const remotiveResult = await scrapeAndFilterRemotiveJobs(user.id, preferences)
    results.push({ ...remotiveResult, source: 'remotive' })
  } catch (error) {
    scrapeLogger.error({ error }, 'Remotive scraper failed')
  }
  
  // Run WeWorkRemotely scraper
  scrapeLogger.info('--- WeWorkRemotely ---')
  try {
    const wwrResult = await scrapeAndFilterWeWorkRemotelyJobs(user.id, preferences)
    results.push({ ...wwrResult, source: 'weworkremotely' })
  } catch (error) {
    scrapeLogger.error({ error }, 'WeWorkRemotely scraper failed')
  }
  
  // Run Hacker News scraper
  scrapeLogger.info('--- Hacker News ---')
  try {
    const hnResult = await scrapeAndFilterHackerNewsJobs(user.id, preferences)
    results.push({ ...hnResult, source: 'hackernews' })
  } catch (error) {
    scrapeLogger.error({ error }, 'Hacker News scraper failed')
  }
  
  // Run RemoteOK scraper
  scrapeLogger.info('--- RemoteOK ---')
  try {
    const remoteOkResult = await scrapeAndFilterRemoteOkJobs(user.id, preferences)
    results.push({ ...remoteOkResult, source: 'remoteok' })
  } catch (error) {
    scrapeLogger.error({ error }, 'RemoteOK scraper failed')
  }
  
  // Run Y‑Combinator scraper
  scrapeLogger.info('--- Y‑Combinator ---')
  try {
    const ycResult = await scrapeAndFilterYCombinatorJobs(user.id, preferences)
    results.push({ ...ycResult, source: 'ycombinator' })
  } catch (error) {
    scrapeLogger.error({ error }, 'Y‑Combinator scraper failed')
  }
  
  // Run Stack Overflow scraper
  scrapeLogger.info('--- Stack Overflow ---')
  try {
    const soResult = await scrapeAndFilterStackOverflowJobs(user.id, preferences)
    results.push({ ...soResult, source: 'stackoverflow' })
  } catch (error) {
    scrapeLogger.error({ error }, 'Stack Overflow scraper failed')
  }
  
  // Run Indeed scraper (if publisher ID configured - API is discontinued)
  if (process.env.INDEED_PUBLISHER_ID) {
    scrapeLogger.info('--- Indeed ---')
    try {
      const indeedResult = await scrapeAndFilterIndeedJobs(user.id, preferences)
      results.push({ ...indeedResult, source: 'indeed' })
    } catch (error) {
      scrapeLogger.error({ error }, 'Indeed scraper failed')
    }
  } else {
    scrapeLogger.info('--- Indeed skipped (no publisher ID) ---')
  }
  
  // Run AngelList scraper
  scrapeLogger.info('--- AngelList ---')
  try {
    const angelResult = await scrapeAndFilterAngelListJobs(user.id, preferences)
    results.push({ ...angelResult, source: 'angellist' })
  } catch (error) {
    scrapeLogger.error({ error }, 'AngelList scraper failed')
  }
  
  // Run RSS sources
  for (const rssSource of RSS_SOURCES) {
    try {
      scrapeLogger.info(`--- ${rssSource.name} (RSS) ---`)
      const rssResult = await scrapeAndFilterRssJobs(user.id, preferences, rssSource)
      results.push({ ...rssResult, source: rssSource.id })
    } catch (error) {
      scrapeLogger.error({ error, source: rssSource.id }, 'RSS scraper failed')
    }
  }
  
  // Summarize
  const totalSaved = results.reduce((sum, r) => sum + r.saved, 0)
  const totalFiltered = results.reduce((sum, r) => sum + r.filtered, 0)
  const totalJobs = results.reduce((sum, r) => sum + r.total, 0)
  
  const summary = results.reduce((acc, r) => {
    acc[`${r.source}Saved`] = r.saved
    acc[`${r.source}Filtered`] = r.filtered
    return acc
  }, {} as Record<string, number>)
  
  scrapeLogger.info(
    { 
      ...summary,
      totalSaved,
      totalFiltered,
      totalJobs
    },
    'Multi‑source scraping completed'
  )
  
  // If we have pending jobs, log how many are ready for AI matching
  const pendingCount = await prisma.job.count({
    where: { userId: user.id, status: 'PENDING' },
  })
  
  scrapeLogger.info({ pendingJobs: pendingCount }, 'Jobs ready for AI matching')
  
  await prisma.$disconnect()
}

main().catch((error) => {
  scrapeLogger.error({ error }, 'Scraping script failed')
  console.error(error)
  process.exit(1)
})