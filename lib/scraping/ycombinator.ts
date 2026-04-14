import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'
import * as cheerio from 'cheerio'

const BASE_URL = 'https://news.ycombinator.com'
const JOBS_PATH = '/jobs'
const MAX_JOBS_PER_RUN = 30

export interface YCombinatorJob {
  title: string
  company: string
  location: string
  url: string
  description: string
}

export async function fetchYCombinatorJobs(): Promise<YCombinatorJob[]> {
  try {
    const url = `${BASE_URL}${JOBS_PATH}`
    scrapeLogger.info({ url }, 'Fetching Y‑Combinator jobs')
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
      },
    })
    
    if (!response.ok) {
      throw new Error(`Y‑Combinator fetch error: ${response.status} ${response.statusText}`)
    }
    
    const html = await response.text()
    const $ = cheerio.load(html)
    const jobs: YCombinatorJob[] = []
    
    // Hacker News jobs page: each job is in a table row with class 'athing'
    $('tr.athing').each((_, element) => {
      const titleElem = $(element).find('.titleline a')
      const title = titleElem.text().trim()
      const url = titleElem.attr('href')
      const subtext = $(element).next().find('.subtext')
      const company = subtext.find('.hnuser').text().trim() || 'Y Combinator Startup'
      const location = 'Remote' // Assume remote unless specified
      
      if (!title || !url) {
        return
      }
      
      // Description is from the next row's text
      const description = $(element).next().find('.subtext').text().trim()
      
      jobs.push({
        title,
        company,
        location,
        url: url.startsWith('http') ? url : `${BASE_URL}/${url}`,
        description: description || `${title} at ${company}. Y Combinator startup role.`,
      })
    })
    
    scrapeLogger.info({ count: jobs.length }, 'Fetched Y‑Combinator jobs')
    return jobs
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch Y‑Combinator jobs')
    throw error
  }
}

export function yCombinatorToRawJob(ycJob: YCombinatorJob): JobRaw {
  return {
    title: ycJob.title,
    company: ycJob.company,
    location: ycJob.location,
    salaryRange: null, // YC jobs rarely list salary
    description: ycJob.description,
    source: 'ycombinator',
    url: ycJob.url,
  }
}

export async function scrapeAndFilterYCombinatorJobs(
  userId: string,
  preferences: CandidatePreferences
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchYCombinatorJobs()
  let saved = 0
  let filtered = 0

  for (const ycJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: ycJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: ycJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = yCombinatorToRawJob(ycJob)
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
        url: ycJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'Y‑Combinator scraping completed')
  return { saved, filtered, total: jobs.length }
}