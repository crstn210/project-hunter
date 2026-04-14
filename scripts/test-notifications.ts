#!/usr/bin/env ts-node
import { notifyNewMatches, notifyScrapingComplete, notifyPipelineError } from '@/lib/notifications/discord'
import { notificationLogger } from '@/lib/logger'

async function main() {
  notificationLogger.info('Testing Discord notifications')
  
  // Test 1: New matches
  console.log('Sending new matches notification...')
  const matchesResult = await notifyNewMatches(3, [
    { title: 'Senior Frontend Engineer (React/Next.js)', company: 'AI Startup', score: 92 },
    { title: 'Software Engineer, Remote', company: 'Tech Corp', score: 85 },
    { title: 'Full Stack Developer', company: 'ScaleUp Inc', score: 88 },
  ])
  console.log('Matches notification:', matchesResult ? '✅ Sent' : '❌ Failed')
  
  // Test 2: Scraping complete
  console.log('Sending scraping notification...')
  const scrapingResult = await notifyScrapingComplete('Remotive', 5, 15, 20)
  console.log('Scraping notification:', scrapingResult ? '✅ Sent' : '❌ Failed')
  
  // Test 3: Error (optional)
  console.log('Sending error notification...')
  const errorResult = await notifyPipelineError('Test error: Scraper timeout', { source: 'test', attempt: 1 })
  console.log('Error notification:', errorResult ? '✅ Sent' : '❌ Failed')
  
  notificationLogger.info('Notification tests completed')
}

main().catch(error => {
  console.error('Test failed:', error)
  process.exit(1)
})