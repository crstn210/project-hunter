import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'
import * as cheerio from 'cheerio'

const BASE_URL = 'https://weworkremotely.com'
const CATEGORY_PATH = '/categories/remote-front-end-programming-jobs'
const MAX_JOBS_PER_RUN = 30

export interface WeWorkRemotelyJob {
  title: string
  company: string
  location: string
  url: string
  description: string
  date: string
}

export async function fetchWeWorkRemotelyJobs(): Promise<WeWorkRemotelyJob[]> {
  try {
    const url = `${BASE_URL}${CATEGORY_PATH}`
    scrapeLogger.info({ url }, 'Fetching WeWorkRemotely jobs')
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
      },
    })
    
    if (!response.ok) {
      throw new Error(`WeWorkRemotely fetch error: ${response.status} ${response.statusText}`)
    }
    
    const html = await response.text()
    const $ = cheerio.load(html)
    const jobs: WeWorkRemotelyJob[] = []
    
    // Try multiple selectors (structure may change)
    const jobSelectors = [
      'li.feature',
      'li.job',
      'article.job',
      'div.job-listing',
      'a.job-link',
      '[class*="job"]',
    ]
    
    let jobElements = $('li.feature')
    if (jobElements.length === 0) {
      // Try alternative selectors
      jobElements = $('li.job, article.job, div.job-listing')
    }
    
    if (jobElements.length === 0) {
      // Last resort: look for any element with job‑related text/links
      jobElements = $('a[href*="/remote-jobs/"]').parent()
    }
    
    jobElements.each((_, element) => {
      // Try multiple title selectors
      const titleSelectors = ['.title', '.job-title', 'h2', 'h3', '[class*="title"]']
      let title = ''
      for (const selector of titleSelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 3) {
          title = text
          break
        }
      }
      
      // Try multiple company selectors
      const companySelectors = ['.company', '.company-name', '.employer', '[class*="company"]']
      let company = ''
      for (const selector of companySelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 1) {
          company = text
          break
        }
      }
      
      // Location
      const locationSelectors = ['.region', '.location', '.tags', '[class*="location"]']
      let location = 'Remote'
      for (const selector of locationSelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 1) {
          location = text
          break
        }
      }
      
      // URL
      let relativeUrl = $(element).find('a').attr('href') || ''
      if (!relativeUrl && $(element).is('a')) {
        relativeUrl = $(element).attr('href') || ''
      }
      
      if (!title || !relativeUrl) {
        return // skip incomplete entries
      }
      
      const url = relativeUrl.startsWith('http') ? relativeUrl : `${BASE_URL}${relativeUrl}`
      
      // Description snippet
      const descriptionSelectors = ['.description', '.job-description', '.excerpt', 'p']
      let description = ''
      for (const selector of descriptionSelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 20) {
          description = text.substring(0, 500)
          break
        }
      }
      
      if (!description) {
        description = `${title} at ${company}. Remote position from WeWorkRemotely.`
      }
      
      // Date (optional)
      const dateSelectors = ['.date', '.time', 'time']
      let date = new Date().toISOString().split('T')[0]
      for (const selector of dateSelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text) {
          date = text
          break
        }
      }
      
      jobs.push({
        title,
        company: company || 'Unknown Company',
        location: location || 'Remote',
        url,
        description,
        date,
      })
    })
    
    scrapeLogger.info({ count: jobs.length }, 'Fetched WeWorkRemotely jobs')
    return jobs
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch WeWorkRemotely jobs')
    throw error
  }
}

export function weWorkRemotelyToRawJob(wwrJob: WeWorkRemotelyJob): JobRaw {
  return {
    title: wwrJob.title,
    company: wwrJob.company,
    location: wwrJob.location,
    salaryRange: null, // WeWorkRemotely doesn't show salary in listing
    description: wwrJob.description,
    source: 'weworkremotely',
    url: wwrJob.url,
  }
}

export async function scrapeAndFilterWeWorkRemotelyJobs(
  userId: string,
  preferences: CandidatePreferences
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchWeWorkRemotelyJobs()
  let saved = 0
  let filtered = 0

  for (const wwrJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: wwrJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: wwrJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = weWorkRemotelyToRawJob(wwrJob)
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
        url: rawJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'WeWorkRemotely scraping completed')
  return { saved, filtered, total: jobs.length }
}