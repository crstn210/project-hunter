#!/usr/bin/env ts-node
import cron from 'node-cron'
import { runFullPipeline } from './cron'
import { scrapeLogger } from '@/lib/logger'

const SCHEDULE = process.env.CRON_SCHEDULE || '0 9 * * *' // Daily at 9 AM
const RUN_ON_START = process.env.CRON_RUN_ON_START !== 'false'

async function main() {
  scrapeLogger.info(`Starting scheduler with schedule: ${SCHEDULE}`)
  
  // Validate cron schedule
  if (!cron.validate(SCHEDULE)) {
    scrapeLogger.error({ schedule: SCHEDULE }, 'Invalid cron schedule')
    process.exit(1)
  }
  
  // Optional: run immediately on start
  if (RUN_ON_START) {
    try {
      scrapeLogger.info('Running initial pipeline execution')
      await runFullPipeline()
      scrapeLogger.info('Initial execution completed')
    } catch (error) {
      scrapeLogger.error({ error }, 'Initial execution failed')
    }
  }
  
  // Schedule recurring job
  cron.schedule(SCHEDULE, async () => {
    const startTime = Date.now()
    scrapeLogger.info('⏰ Scheduled pipeline execution starting')
    
    try {
      await runFullPipeline()
      const duration = Date.now() - startTime
      scrapeLogger.info({ durationMs: duration }, 'Scheduled execution completed')
    } catch (error) {
      scrapeLogger.error({ error }, 'Scheduled execution failed')
    }
  })
  
  scrapeLogger.info('Scheduler started. Press Ctrl+C to stop.')
  
  // Keep process alive
  process.on('SIGINT', () => {
    scrapeLogger.info('Shutting down scheduler')
    process.exit(0)
  })
  
  process.on('SIGTERM', () => {
    scrapeLogger.info('Shutting down scheduler')
    process.exit(0)
  })
}

// If --run-now flag is provided, run once and exit
if (process.argv.includes('--run-now')) {
  scrapeLogger.info('Running pipeline once (--run-now)')
  runFullPipeline()
    .then(() => {
      scrapeLogger.info('One‑time execution completed')
      process.exit(0)
    })
    .catch(error => {
      scrapeLogger.error({ error }, 'One‑time execution failed')
      process.exit(1)
    })
} else {
  main()
}