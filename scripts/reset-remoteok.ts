#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { scrapeLogger } from '@/lib/logger'

async function main() {
  scrapeLogger.info('Resetting RemoteOK rejected jobs to PENDING')
  
  // Find REJECTED jobs from remoteok source
  const rejectedJobs = await prisma.job.findMany({
    where: {
      source: 'remoteok',
      status: 'REJECTED',
    },
    include: {
      matchAnalysis: true,
    },
  })
  
  scrapeLogger.info({ count: rejectedJobs.length }, 'Found rejected RemoteOK jobs')
  
  for (const job of rejectedJobs) {
    // Delete associated match analysis
    if (job.matchAnalysis) {
      await prisma.matchAnalysis.delete({
        where: { id: job.matchAnalysis.id },
      })
    }
    
    // Update job status to PENDING
    await prisma.job.update({
      where: { id: job.id },
      data: { status: 'PENDING' },
    })
    
    scrapeLogger.debug({ jobId: job.id, title: job.title }, 'Reset to PENDING')
  }
  
  scrapeLogger.info('Reset completed')
  await prisma.$disconnect()
}

main().catch((error) => {
  scrapeLogger.error({ error }, 'Reset failed')
  console.error(error)
  process.exit(1)
})