import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'

const INDEED_API_BASE = 'http://api.indeed.com/ads/apisearch'
const MAX_JOBS_PER_RUN = 50
const RESULTS_PER_PAGE = 25

export interface IndeedJob {
  jobtitle: string
  company: string
  city: string
  state: string
  country: string
  formattedLocation: string
  source: string
  date: string
  snippet: string
  url: string
  jobkey: string
  sponsored: boolean
  expired: boolean
  indeedApply: boolean
  formattedRelativeTime: string
}

export interface IndeedApiResponse {
  version: number
  query: string
  location: string
  paginationPayload: string
  radius: number
  dupefilter: boolean
  highlight: boolean
  totalResults: number
  start: number
  end: number
  pageNumber: number
  results: IndeedJob[]
}

export async function fetchIndeedJobs(
  publisherId: string,
  query: string = 'frontend developer',
  location: string = 'remote',
  maxResults: number = MAX_JOBS_PER_RUN
): Promise<IndeedJob[]> {
  if (!publisherId) {
    throw new Error('Indeed Publisher ID is required')
  }

  try {
    const params = new URLSearchParams({
      publisher: publisherId,
      v: '2', // API version
      format: 'json',
      q: query,
      l: location,
      sort: 'date', // Most recent first
      radius: '100', // Miles (for non‑remote)
      st: 'jobsite', // Job site only (no employer sites)
      jt: 'fulltime', // Full‑time only
      start: '0',
      limit: Math.min(maxResults, RESULTS_PER_PAGE).toString(),
      fromage: '30', // Jobs posted in last 30 days
      highlight: '0',
      filter: '1', // Remove duplicates
      latlong: '0',
      co: 'us', // Country (US has most remote jobs)
      chnl: '',
      userip: '1.2.3.4',
      useragent: 'ProjectHunter/1.0',
    })

    const url = `${INDEED_API_BASE}?${params.toString()}`
    scrapeLogger.info({ url: url.replace(publisherId, 'REDACTED') }, 'Fetching Indeed jobs')

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
        'Accept': 'application/json',
      },
    })

    if (!response.ok) {
      const errorText = await response.text()
      scrapeLogger.error({ status: response.status, error: errorText }, 'Indeed API error')
      throw new Error(`Indeed API error: ${response.status}`)
    }

    const data: IndeedApiResponse = await response.json()
    
    if (!data.results) {
      scrapeLogger.warn({ data }, 'No results in Indeed response')
      return []
    }

    // Filter out sponsored/expired if desired
    const jobs = data.results
      .filter(job => !job.expired)
      .slice(0, maxResults)

    scrapeLogger.info({ count: jobs.length, totalResults: data.totalResults }, 'Fetched Indeed jobs')
    return jobs
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch Indeed jobs')
    throw error
  }
}

export function indeedToRawJob(indeedJob: IndeedJob): JobRaw {
  // Format location
  let location = indeedJob.formattedLocation || `${indeedJob.city}, ${indeedJob.state}`
  if (location.toLowerCase().includes('remote') || indeedJob.formattedLocation.toLowerCase().includes('remote')) {
    location = 'Remote'
  }

  // Try to extract salary from snippet
  let salaryRange = null
  const salaryRegex = /\$(\d{1,3}(?:,\d{3})+(?:\.\d{2})?)(?:\s*-\s*\$(\d{1,3}(?:,\d{3})+(?:\.\d{2})?))?/
  const salaryMatch = indeedJob.snippet.match(salaryRegex)
  if (salaryMatch) {
    salaryRange = salaryMatch[0]
  }

  return {
    title: indeedJob.jobtitle,
    company: indeedJob.company,
    location,
    salaryRange,
    description: indeedJob.snippet,
    source: 'indeed',
    url: indeedJob.url,
  }
}

export async function scrapeAndFilterIndeedJobs(
  userId: string,
  preferences: CandidatePreferences,
  publisherId?: string
): Promise<{ saved: number; filtered: number; total: number }> {
  const PUBLISHER_ID = publisherId || process.env.INDEED_PUBLISHER_ID
  
  if (!PUBLISHER_ID) {
    scrapeLogger.warn('Indeed Publisher ID not configured, skipping')
    return { saved: 0, filtered: 0, total: 0 }
  }

  // Build query based on preferences
  const queryParts = []
  if (preferences.preferredKeywords && preferences.preferredKeywords.length > 0) {
    // Use first few keywords
    queryParts.push(...preferences.preferredKeywords.slice(0, 3))
  } else {
    queryParts.push('frontend', 'react', 'javascript')
  }
  
  const query = queryParts.join(' ')
  const location = 'remote' // Indeed supports 'remote' location

  const jobs = await fetchIndeedJobs(PUBLISHER_ID, query, location, MAX_JOBS_PER_RUN)
  let saved = 0
  let filtered = 0

  for (const indeedJob of jobs) {
    // Check if job already exists (by jobkey or URL)
    const existing = await prisma.job.findFirst({
      where: {
        OR: [
          { externalId: indeedJob.jobkey },
          { url: indeedJob.url },
        ],
      },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: indeedJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = indeedToRawJob(indeedJob)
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
          externalId: indeedJob.jobkey,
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
        externalId: indeedJob.jobkey,
        title: rawJob.title,
        company: rawJob.company,
        location: rawJob.location,
        salaryRange: rawJob.salaryRange,
        description: rawJob.description,
        source: rawJob.source,
        url: indeedJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'Indeed scraping completed')
  return { saved, filtered, total: jobs.length }
}