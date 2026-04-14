#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { generateCoverLetter, generateColdEmail } from '@/lib/ai/deepseek'
import { aiLogger } from '@/lib/logger'

async function main() {
  aiLogger.info('Generating artifacts for matched jobs')
  
  const user = await prisma.user.findFirst({
    include: { profile: true },
  })
  
  if (!user || !user.profile) {
    aiLogger.error('No user or profile found')
    process.exit(1)
  }
  
  // Get matched jobs that don't have artifacts yet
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
  
  for (const job of matchedJobs) {
    // Skip if already has artifacts
    const hasCoverLetter = job.artifacts.some(a => a.type === 'COVER_LETTER')
    const hasColdEmail = job.artifacts.some(a => a.type === 'COLD_EMAIL')
    
    if (hasCoverLetter && hasColdEmail) {
      aiLogger.debug({ jobId: job.id, title: job.title }, 'Job already has artifacts, skipping')
      continue
    }
    
    // Prepare candidate profile
    const candidateProfile = {
      cvText: user.profile.cvText || '',
      skills: JSON.parse(user.profile.skills || '[]'),
      preferences: JSON.parse(user.profile.preferences || '{}'),
    }
    
    // Generate cover letter if missing
    if (!hasCoverLetter) {
      try {
        aiLogger.debug({ jobId: job.id }, 'Generating cover letter')
        const coverLetter = await generateCoverLetter(
          job.description,
          candidateProfile,
          job.title,
          job.company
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
        aiLogger.info({ jobId: job.id }, 'Cover letter generated')
      } catch (error) {
        aiLogger.error({ error, jobId: job.id }, 'Failed to generate cover letter')
      }
    }
    
    // Generate cold email if missing
    if (!hasColdEmail) {
      try {
        aiLogger.debug({ jobId: job.id }, 'Generating cold email')
        const coldEmail = await generateColdEmail(
          job.description,
          candidateProfile,
          job.title,
          job.company,
          'email' // channel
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
        aiLogger.info({ jobId: job.id }, 'Cold email generated')
      } catch (error) {
        aiLogger.error({ error, jobId: job.id }, 'Failed to generate cold email')
      }
    }
  }
  
  aiLogger.info('Artifact generation completed')
  await prisma.$disconnect()
}

main().catch((error) => {
  aiLogger.error({ error }, 'Artifact generation failed')
  console.error(error)
  process.exit(1)
})