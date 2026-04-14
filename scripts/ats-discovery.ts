import { scrapeGreenhouseBoard } from '../lib/scraping/greenhouse'
import { scrapeLeverBoard } from '../lib/scraping/lever'
import { scrapeAshbyBoard } from '../lib/scraping/ashby'
import { prisma } from '../lib/prisma'
import logger from '../lib/logger'

// A curated list of top-tier tech companies/startups that use these ATS platforms.
// In a full SaaS product, this could be scraped automatically from startup directories (like YC companies list)
const TARGET_COMPANIES = {
  greenhouse: [
    'figma', 'stripe', 'airbnb', 'discord', 'reddit', 'dropbox', 'plaid', 
    'brex', 'ramp', 'gusto', 'rippling', 'check', 'vercel', 'supabase'
  ],
  lever: [
    'netflix', 'spotify', 'shopify', 'canva', 'atlassian', 'github', 
    'gitlab', 'framer', 'linear', 'raycast', 'anthropic', 'scale'
  ],
  ashby: [
    'notion', 'replit', 'arcbrowser', 'cron', 'tldraw', 'perplexity',
    'midjourney', 'cohere', 'elevenlabs', 'descript', 'runway'
  ]
}

export async function runATSDiscovery() {
  logger.info('Starting Automated ATS Discovery routine...')
  let totalSaved = 0

  // 1. Greenhouse
  for (const boardToken of TARGET_COMPANIES.greenhouse) {
    logger.info(`Scraping Greenhouse board: ${boardToken}`)
    const jobs = await scrapeGreenhouseBoard(boardToken)
    totalSaved += await saveJobs(jobs)
  }

  // 2. Lever
  for (const boardToken of TARGET_COMPANIES.lever) {
    logger.info(`Scraping Lever board: ${boardToken}`)
    const jobs = await scrapeLeverBoard(boardToken)
    totalSaved += await saveJobs(jobs)
  }

  // 3. Ashby
  for (const boardToken of TARGET_COMPANIES.ashby) {
    logger.info(`Scraping Ashby board: ${boardToken}`)
    const jobs = await scrapeAshbyBoard(boardToken)
    totalSaved += await saveJobs(jobs)
  }

  logger.info(`Automated ATS Discovery complete. Saved ${totalSaved} new jobs.`)
}

async function saveJobs(jobs: any[]) {
  if (!jobs || jobs.length === 0) return 0
  
  let savedCount = 0
  
  // Note: In a real multi-tenant app, we'd save these to a global 'RawJob' table first, 
  // then match against all users. For this MVP where there is a single primary user,
  // we fetch all active users and create pending jobs for them.
  const users = await prisma.user.findMany({ select: { id: true } })

  for (const job of jobs) {
    for (const user of users) {
      try {
        await prisma.job.upsert({
          where: {
            externalId: job.externalId,
            // In a real schema, externalId should be unique per User if jobs are user-specific
          },
          update: {}, // Don't update if it already exists
          create: {
            ...job,
            userId: user.id,
            status: 'PENDING' // Ready for DeepSeek evaluation
          }
        })
        savedCount++
      } catch (error: any) {
        // Ignore unique constraint violations (we already have it)
        if (error.code !== 'P2002') {
          logger.error(`Failed to save job ${job.externalId}`, error)
        }
      }
    }
  }
  
  return savedCount
}

// Allow running directly from CLI
if (require.main === module) {
  runATSDiscovery().catch(console.error).finally(() => process.exit(0))
}
