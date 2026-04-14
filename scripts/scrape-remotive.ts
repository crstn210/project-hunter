#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { scrapeAndFilterRemotiveJobs } from '@/lib/scraping/remotive'
import { scrapeLogger } from '@/lib/logger'

async function main() {
  scrapeLogger.info('Starting Remotive scraper')
  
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
  
  const result = await scrapeAndFilterRemotiveJobs(user.id, preferences)
  
  scrapeLogger.info(
    { saved: result.saved, filtered: result.filtered, total: result.total },
    'Scraping completed successfully'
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