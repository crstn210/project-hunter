#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { scrapeAndFilterRemotiveJobs } from '@/lib/scraping/remotive'
import { scrapeAndFilterRemoteOkJobs } from '@/lib/scraping/remoteok'
import { scrapeAndFilterYCombinatorJobs } from '@/lib/scraping/ycombinator'
import { scrapeAndFilterStackOverflowJobs } from '@/lib/scraping/stackoverflow'
import { scrapeAndFilterIndeedJobs } from '@/lib/scraping/indeed'
import { scrapeAndFilterWeWorkRemotelyJobs } from '@/lib/scraping/weworkremotely'
import { scrapeAndFilterAngelListJobs } from '@/lib/scraping/angellist'
import { RSS_SOURCES, scrapeAndFilterRssJobs } from '@/lib/scraping/rss'
import { evaluateJobMatch } from '@/lib/ai/deepseek'
import { generateCoverLetter, generateColdEmail } from '@/lib/ai/deepseek'
import { notifyNewMatches, notifyScrapingComplete, notifyPipelineError } from '@/lib/notifications/discord'
import { scrapeLogger, aiLogger, notificationLogger } from '@/lib/logger'

const MATCH_THRESHOLD = 70

async function runFullPipeline() {
  const startTime = Date.now()
  scrapeLogger.info('🚀 Starting full pipeline run')

  // Get user and profile
  const user = await prisma.user.findFirst({
    include: { profile: true },
  })

  if (!user || !user.profile) {
    scrapeLogger.error('No user or profile found')
    throw new Error('User not found')
  }

  // Parse profile data
  let skills: string[] = []
  try {
    skills = JSON.parse(user.profile.skills)
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to parse skills')
    throw error
  }

  const candidateProfile = {
    cvText: user.profile.cvText || '',
    skills,
    preferences: JSON.parse(user.profile.preferences || '{}'),
  }

  // Step 1: Run scrapers
  scrapeLogger.info('Step 1: Running scrapers')
  const scrapers = [
    { name: 'Remotive', fn: () => scrapeAndFilterRemotiveJobs(user.id, candidateProfile.preferences) },
    { name: 'RemoteOK', fn: () => scrapeAndFilterRemoteOkJobs(user.id, candidateProfile.preferences) },
    { name: 'Y‑Combinator', fn: () => scrapeAndFilterYCombinatorJobs(user.id, candidateProfile.preferences) },
    { name: 'Stack Overflow', fn: () => scrapeAndFilterStackOverflowJobs(user.id, candidateProfile.preferences) },
    // Indeed API is discontinued - only include if publisher ID is configured
    ...(process.env.INDEED_PUBLISHER_ID ? [
      { name: 'Indeed', fn: () => scrapeAndFilterIndeedJobs(user.id, candidateProfile.preferences) }
    ] : []),
    { name: 'WeWorkRemotely', fn: () => scrapeAndFilterWeWorkRemotelyJobs(user.id, candidateProfile.preferences) },
    { name: 'AngelList', fn: () => scrapeAndFilterAngelListJobs(user.id, candidateProfile.preferences) },
  ]

  let totalSaved = 0
  let totalFiltered = 0
  let totalJobs = 0

  for (const scraper of scrapers) {
    try {
      scrapeLogger.info(`--- ${scraper.name} ---`)
      const result = await scraper.fn()
      totalSaved += result.saved
      totalFiltered += result.filtered
      totalJobs += result.total

      // Notify per source if we have matches
      if (result.saved > 0) {
        await notifyScrapingComplete(scraper.name, result.saved, result.filtered, result.total)
      }
    } catch (error) {
      scrapeLogger.error({ error, source: scraper.name }, 'Scraper failed')
      await notifyPipelineError(`Scraper ${scraper.name} failed`, { error: String(error) })
    }
  }

  scrapeLogger.info({ totalSaved, totalFiltered, totalJobs }, 'Scraping completed')

  // Step 2: AI Matching
  scrapeLogger.info('Step 2: AI Matching')
  const pendingJobs = await prisma.job.findMany({
    where: {
      userId: user.id,
      status: 'PENDING',
      matchAnalysis: null,
    },
    orderBy: { createdAt: 'asc' },
    take: 20, // Limit to manage costs
  })

  let matched = 0
  let rejected = 0
  const newMatches: Array<{ title: string; company: string; score: number }> = []

  if (pendingJobs.length === 0) {
    scrapeLogger.info('No pending jobs to evaluate')
  } else {
    scrapeLogger.info({ count: pendingJobs.length }, 'Evaluating pending jobs')

    for (const job of pendingJobs) {
      try {
        const matchResult = await evaluateJobMatch(job.description, candidateProfile)

        // Save match analysis
        await prisma.matchAnalysis.create({
          data: {
            jobId: job.id,
            score: matchResult.score,
            reasoning: matchResult.reasoning,
            missingSkills: JSON.stringify(matchResult.missingSkills),
            filteredBy: matchResult.isMatch ? null : 'AI',
          },
        })

        // Update job status
        const newStatus = matchResult.isMatch && matchResult.score >= MATCH_THRESHOLD ? 'MATCHED' : 'REJECTED'
        await prisma.job.update({
          where: { id: job.id },
          data: { status: newStatus },
        })

        if (newStatus === 'MATCHED') {
          matched++
          newMatches.push({
            title: job.title,
            company: job.company,
            score: matchResult.score,
          })

          // Generate artifacts for new matches
          try {
            const coverLetter = await generateCoverLetter(
              job.description,
              candidateProfile,
              job.title,
              job.company,
              matchResult.reasoning
            )

            await prisma.artifact.create({
              data: {
                jobId: job.id,
                type: 'COVER_LETTER',
                content: coverLetter,
                version: 1,
                userId: user.id,
              },
            })

            const coldEmail = await generateColdEmail(
              job.description,
              candidateProfile,
              job.title,
              job.company,
              'email',
              matchResult.reasoning
            )

            await prisma.artifact.create({
              data: {
                jobId: job.id,
                type: 'COLD_EMAIL',
                content: coldEmail,
                version: 1,
                userId: user.id,
              },
            })

            aiLogger.info({ jobId: job.id }, 'Artifacts generated')
          } catch (artifactError) {
            aiLogger.error({ error: artifactError, jobId: job.id }, 'Failed to generate artifacts')
          }
        } else {
          rejected++
        }

        // Small delay to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 300))
      } catch (error) {
        aiLogger.error({ error, jobId: job.id }, 'Failed to evaluate job')
      }
    }

    scrapeLogger.info({ matched, rejected }, 'AI matching completed')

    // Step 3: Notify about new matches
    if (newMatches.length > 0) {
      scrapeLogger.info({ newMatches: newMatches.length }, 'Sending notifications for new matches')
      await notifyNewMatches(newMatches.length, newMatches)
    }
  }

  // Step 4: Final stats
  const finalStats = await prisma.job.groupBy({
    by: ['status'],
    where: { userId: user.id },
    _count: true,
  })

  const duration = Date.now() - startTime
  scrapeLogger.info(
    { durationMs: duration, finalStats },
    '🚀 Pipeline run completed successfully'
  )

  return {
    success: true,
    duration,
    stats: finalStats,
    newJobs: totalSaved,
    newMatches: newMatches?.length || 0,
  }
}

async function main() {
  try {
    const result = await runFullPipeline()
    console.log(JSON.stringify(result, null, 2))
    await prisma.$disconnect()
    process.exit(0)
  } catch (error) {
    scrapeLogger.error({ error }, 'Pipeline failed')
    await notifyPipelineError('Full pipeline failed', { error: String(error) })
    console.error(error)
    await prisma.$disconnect()
    process.exit(1)
  }
}

// If this script is run directly (not imported)
if (require.main === module) {
  main()
}

export { runFullPipeline }