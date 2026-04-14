import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'

const REMOTIVE_API_URL = 'https://remotive.com/api/remote-jobs'
const REMOTIVE_CATEGORY = 'react'
const MAX_JOBS_PER_RUN = 50 // Limit to avoid rate limits

export interface RemotiveJob {
  id: number
  url: string
  title: string
  company_name: string
  company_logo: string | null
  category: string
  tags: string[]
  job_type: string
  publication_date: string
  candidate_required_location: string
  salary: string | null
  description: string
}

export async function fetchRemotiveJobs(limit: number = MAX_JOBS_PER_RUN): Promise<RemotiveJob[]> {
  try {
    const url = `${REMOTIVE_API_URL}?category=${REMOTIVE_CATEGORY}&limit=${limit}`
    scrapeLogger.info({ url }, 'Fetching Remotive jobs')
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
      },
    })
    
    if (!response.ok) {
      throw new Error(`Remotive API error: ${response.status} ${response.statusText}`)
    }
    
    const data = await response.json()
    const jobs: RemotiveJob[] = data.jobs || []
    
    scrapeLogger.info({ count: jobs.length }, 'Fetched Remotive jobs')
    return jobs
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch Remotive jobs')
    throw error
  }
}

export function remotiveToRawJob(remotiveJob: RemotiveJob): JobRaw {
  return {
    title: remotiveJob.title,
    company: remotiveJob.company_name,
    location: remotiveJob.candidate_required_location || 'Remote',
    salaryRange: remotiveJob.salary || null,
    description: remotiveJob.description,
    source: 'remotive',
    url: remotiveJob.url,
  }
}

export async function scrapeAndFilterRemotiveJobs(
  userId: string,
  preferences: CandidatePreferences
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchRemotiveJobs()
  let saved = 0
  let filtered = 0

  for (const remotiveJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: remotiveJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: remotiveJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = remotiveToRawJob(remotiveJob)
    const filterResult = preFilterJob(rawJob, preferences)

    if (!filterResult.passed) {
      scrapeLogger.debug(
        { title: rawJob.title, reason: filterResult.reason, details: filterResult.details },
        'Job filtered out'
      )
      filtered++
      // Optionally save as REJECTED with filter reason
      await prisma.job.create({
        data: {
          externalId: `remotive-${remotiveJob.id}`,
          title: rawJob.title,
          company: rawJob.company,
          location: rawJob.location,
          salaryRange: rawJob.salaryRange,
          description: rawJob.description,
          source: rawJob.source,
          url: rawJob.url,
          status: 'REJECTED',
          userId,
          matchAnalysis: filterResult.reason === 'KEYWORD' || filterResult.reason === 'LOCATION' || filterResult.reason === 'SALARY' || filterResult.reason === 'COMPANY' || filterResult.reason === 'REMOTE'
            ? {
                create: {
                  score: 0,
                  reasoning: `Filtered by ${filterResult.reason}: ${filterResult.details}`,
                  missingSkills: JSON.stringify([]),
                  filteredBy: filterResult.reason,
                }
              }
            : undefined,
        },
      })
      continue
    }

    // Job passed pre‑filter → save as PENDING for AI evaluation
    await prisma.job.create({
      data: {
        externalId: `remotive-${remotiveJob.id}`,
        title: rawJob.title,
        company: rawJob.company,
        location: rawJob.location,
        salaryRange: rawJob.salaryRange,
        description: rawJob.description,
        source: rawJob.source,
        url: rawJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'Remotive scraping completed')
  return { saved, filtered, total: jobs.length }
}