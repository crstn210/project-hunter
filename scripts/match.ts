#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { evaluateJobMatch } from '@/lib/ai/deepseek'
import { aiLogger } from '@/lib/logger'

const MATCH_THRESHOLD = 70

async function main() {
  aiLogger.info('Starting AI matching pipeline')

  // Get the first user (for now, single‑user setup)
  const user = await prisma.user.findFirst({
    include: { profile: true },
  })

  if (!user) {
    aiLogger.error('No user found in database')
    process.exit(1)
  }

  if (!user.profile) {
    aiLogger.error('User has no profile')
    process.exit(1)
  }

  // Parse profile data
  let skills: string[] = []
  try {
    skills = JSON.parse(user.profile.skills)
  } catch (error) {
    aiLogger.error({ error }, 'Failed to parse skills')
    process.exit(1)
  }

  const candidateProfile = {
    cvText: user.profile.cvText || '',
    skills,
    preferences: JSON.parse(user.profile.preferences || '{}'),
  }

  // Fetch pending jobs (limit to 10 per run to manage costs)
  const pendingJobs = await prisma.job.findMany({
    where: {
      userId: user.id,
      status: 'PENDING',
      matchAnalysis: null, // No analysis yet
    },
    orderBy: { createdAt: 'asc' },
    take: 10,
  })

  if (pendingJobs.length === 0) {
    aiLogger.info('No pending jobs to evaluate')
    await prisma.$disconnect()
    return
  }

  aiLogger.info({ count: pendingJobs.length }, 'Evaluating pending jobs')

  let matched = 0
  let rejected = 0
  let errors = 0

  for (const job of pendingJobs) {
    try {
      aiLogger.debug({ jobId: job.id, title: job.title }, 'Evaluating job')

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
        aiLogger.info(
          { jobId: job.id, title: job.title, score: matchResult.score },
          'Job matched'
        )
      } else {
        rejected++
        aiLogger.debug(
          { jobId: job.id, title: job.title, score: matchResult.score },
          'Job rejected by AI'
        )
      }
    } catch (error) {
      errors++
      aiLogger.error(
        { error, jobId: job.id, title: job.title },
        'Failed to evaluate job'
      )
      // Mark as REJECTED with error? We'll keep as PENDING for retry later
      // For now, just log and continue
    }
  }

  aiLogger.info(
    { matched, rejected, errors, total: pendingJobs.length },
    'AI matching pipeline completed'
  )

  // Log summary
  const matchedJobs = await prisma.job.count({
    where: { userId: user.id, status: 'MATCHED' },
  })

  aiLogger.info({ totalMatchedJobs: matchedJobs }, 'Cumulative matched jobs')

  await prisma.$disconnect()
}

main().catch((error) => {
  aiLogger.error({ error }, 'Matching script failed')
  console.error(error)
  process.exit(1)
})