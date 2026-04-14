#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { evaluateJobMatch, generateCoverLetter, generateColdEmail } from '@/lib/ai/deepseek'
import { aiLogger } from '@/lib/logger'

const MATCH_THRESHOLD = 80

async function main() {
  aiLogger.info('=== DeepSeek Regeneration Pipeline ===')

  // Get user and profile
  const user = await prisma.user.findFirst({
    include: { profile: true },
  })

  if (!user || !user.profile) {
    aiLogger.error('No user or profile found')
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

  aiLogger.info('Step 1: Re‑evaluating PENDING jobs with DeepSeek')

  // Fetch all pending jobs
  const pendingJobs = await prisma.job.findMany({
    where: {
      userId: user.id,
      status: 'PENDING',
    },
    include: {
      matchAnalysis: true,
    },
  })

  aiLogger.info({ pendingJobs: pendingJobs.length }, 'Found pending jobs')

  let matched = 0
  let rejected = 0
  let errors = 0

  // Process in batches of 5 to manage rate limits
  for (let i = 0; i < pendingJobs.length; i += 5) {
    const batch = pendingJobs.slice(i, i + 5)

    for (const job of batch) {
      try {
        aiLogger.debug({ jobId: job.id, title: job.title }, 'Evaluating job')

        // Delete existing match analysis if any
        if (job.matchAnalysis) {
          await prisma.matchAnalysis.delete({
            where: { id: job.matchAnalysis.id },
          })
        }

        const matchResult = await evaluateJobMatch(job.description, candidateProfile)

        // Save new match analysis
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
      }

      // Small delay between jobs to avoid rate limits
      await new Promise(resolve => setTimeout(resolve, 500))
    }

    aiLogger.info({ processed: Math.min(i + 5, pendingJobs.length), total: pendingJobs.length }, 'Batch completed')
  }

  aiLogger.info(
    { matched, rejected, errors, total: pendingJobs.length },
    'Job re‑evaluation completed'
  )

  // Step 2: Regenerate artifacts for MATCHED jobs
  aiLogger.info('Step 2: Regenerating artifacts for MATCHED jobs')

  const matchedJobs = await prisma.job.findMany({
    where: {
      userId: user.id,
      status: 'MATCHED',
    },
    include: {
      artifacts: true,
      matchAnalysis: true,
    },
  })

  aiLogger.info({ matchedJobs: matchedJobs.length }, 'Found matched jobs')

  let coverLettersGenerated = 0
  let coldEmailsGenerated = 0
  let artifactErrors = 0

  for (const job of matchedJobs) {
    try {
      // Delete existing artifacts
      if (job.artifacts.length > 0) {
        await prisma.artifact.deleteMany({
          where: { jobId: job.id },
        })
        aiLogger.debug({ jobId: job.id }, 'Deleted existing artifacts')
      }

      // Generate cover letter with DeepSeek
      aiLogger.debug({ jobId: job.id }, 'Generating cover letter')
      const coverLetter = await generateCoverLetter(
        job.description,
        candidateProfile,
        job.title,
        job.company,
        job.matchAnalysis?.reasoning || undefined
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
      coverLettersGenerated++
      aiLogger.info({ jobId: job.id }, 'Cover letter generated')

      // Generate cold email with DeepSeek
      aiLogger.debug({ jobId: job.id }, 'Generating cold email')
      const coldEmail = await generateColdEmail(
        job.description,
        candidateProfile,
        job.title,
        job.company,
        'email',
        job.matchAnalysis?.reasoning || undefined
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
      coldEmailsGenerated++
      aiLogger.info({ jobId: job.id }, 'Cold email generated')

      // Small delay
      await new Promise(resolve => setTimeout(resolve, 300))

    } catch (error) {
      artifactErrors++
      aiLogger.error(
        { error, jobId: job.id, title: job.title },
        'Failed to generate artifacts'
      )
    }
  }

  aiLogger.info(
    { coverLettersGenerated, coldEmailsGenerated, artifactErrors },
    'Artifact regeneration completed'
  )

  // Final stats
  const finalStats = await prisma.job.groupBy({
    by: ['status'],
    where: { userId: user.id },
    _count: true,
  })

  aiLogger.info({ finalStats }, 'Database status after regeneration')

  aiLogger.info('=== DeepSeek Regeneration Complete ===')
  await prisma.$disconnect()
}

main().catch((error) => {
  aiLogger.error({ error }, 'Regeneration pipeline failed')
  console.error(error)
  process.exit(1)
})