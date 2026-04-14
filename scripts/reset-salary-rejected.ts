#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { scrapeLogger } from '@/lib/logger'

async function main() {
  scrapeLogger.info('Resetting jobs rejected by SALARY filter')
  
  // Find REJECTED jobs with SALARY filter reason
  const rejectedJobs = await prisma.job.findMany({
    where: {
      status: 'REJECTED',
    },
    include: {
      matchAnalysis: true,
    },
  })
  
  const salaryRejectedJobs = rejectedJobs.filter(job => 
    job.matchAnalysis?.filteredBy === 'SALARY'
  )
  
  scrapeLogger.info({ count: salaryRejectedJobs.length }, 'Found jobs rejected by SALARY')
  
  for (const job of salaryRejectedJobs) {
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