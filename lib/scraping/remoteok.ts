import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'

const REMOTEOK_API_URL = 'https://remoteok.io/api'
const MAX_JOBS_PER_RUN = 30

export interface RemoteOkJob {
  id: string
  url: string
  position: string
  company: string
  company_logo: string | null
  location: string
  description: string
  salary_min: number | null
  salary_max: number | null
  tags: string[]
}

export async function fetchRemoteOkJobs(): Promise<RemoteOkJob[]> {
  try {
    scrapeLogger.info({ url: REMOTEOK_API_URL }, 'Fetching RemoteOK jobs')
    
    const response = await fetch(REMOTEOK_API_URL, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
      },
    })
    
    if (!response.ok) {
      throw new Error(`RemoteOK fetch error: ${response.status} ${response.statusText}`)
    }
    
    const data = await response.json()
    // RemoteOK API returns an array, first element is metadata
    const jobsData = Array.isArray(data) ? data.slice(1) : []
    
    const jobs: RemoteOkJob[] = jobsData
      .filter((job: any) => job && job.position && job.company)
      .slice(0, MAX_JOBS_PER_RUN)
      .map((job: any) => ({
        id: job.id || job.slug || job.url,
        url: job.url || `https://remoteok.io/remote-jobs/${job.id || job.slug}`,
        position: job.position,
        company: job.company,
        company_logo: job.company_logo || null,
        location: job.location || 'Remote',
        description: job.description || '',
        salary_min: job.salary_min || null,
        salary_max: job.salary_max || null,
        tags: job.tags || [],
      }))
    
    scrapeLogger.info({ count: jobs.length }, 'Fetched RemoteOK jobs')
    return jobs
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch RemoteOK jobs')
    throw error
  }
}

export function remoteOkToRawJob(remoteJob: RemoteOkJob): JobRaw {
  let salaryRange = null
  if (remoteJob.salary_min || remoteJob.salary_max) {
    const min = remoteJob.salary_min ? `$${remoteJob.salary_min.toLocaleString()}` : ''
    const max = remoteJob.salary_max ? `$${remoteJob.salary_max.toLocaleString()}` : ''
    salaryRange = min && max ? `${min}‑${max}` : min || max
  }
  
  return {
    title: remoteJob.position,
    company: remoteJob.company,
    location: remoteJob.location,
    salaryRange,
    description: remoteJob.description,
    source: 'remoteok',
    url: remoteJob.url,
  }
}

export async function scrapeAndFilterRemoteOkJobs(
  userId: string,
  preferences: CandidatePreferences
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchRemoteOkJobs()
  let saved = 0
  let filtered = 0

  for (const remoteJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: remoteJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: remoteJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = remoteOkToRawJob(remoteJob)
    const filterResult = preFilterJob(rawJob, preferences)

    if (!filterResult.passed) {
      scrapeLogger.debug(
        { title: rawJob.title, reason: filterResult.reason, details: filterResult.details },
        'Job filtered out'
      )
      filtered++
      // Save as REJECTED with filter reason
      await prisma.job.create({
        data: {
          title: rawJob.title,
          company: rawJob.company,
          location: rawJob.location,
          salaryRange: rawJob.salaryRange,
          description: rawJob.description,
          source: rawJob.source,
          url: rawJob.url,
          status: 'REJECTED',
          userId,
          matchAnalysis: {
            create: {
              score: 0,
              reasoning: `Filtered by ${filterResult.reason}: ${filterResult.details}`,
              missingSkills: JSON.stringify([]),
              filteredBy: filterResult.reason,
            }
          },
        },
      })
      continue
    }

    // Job passed pre‑filter → save as PENDING for AI evaluation
    await prisma.job.create({
      data: {
        title: rawJob.title,
        company: rawJob.company,
        location: rawJob.location,
        salaryRange: rawJob.salaryRange,
        description: rawJob.description,
        source: rawJob.source,
        url: remoteJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'RemoteOK scraping completed')
  return { saved, filtered, total: jobs.length }
}