import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'
import * as cheerio from 'cheerio'

const RSS_FEED_URL = 'https://stackoverflow.com/jobs/feed'
const MAX_JOBS_PER_RUN = 50

export interface StackOverflowJob {
  title: string
  company: string
  location: string
  url: string
  description: string
  salary?: string
  published: string
}

export async function fetchStackOverflowJobs(): Promise<StackOverflowJob[]> {
  try {
    // Query parameters for remote frontend jobs
    const params = new URLSearchParams({
      q: 'frontend OR react OR javascript',
      l: 'remote',
      r: 'true',
      u: 'Km', // Kilometers? Not needed but included
      d: '100', // Distance (ignored for remote)
    })
    
    const url = `${RSS_FEED_URL}?${params.toString()}`
    scrapeLogger.info({ url }, 'Fetching Stack Overflow Jobs RSS')
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
      },
    })
    
    if (!response.ok) {
      throw new Error(`Stack Overflow RSS fetch error: ${response.status} ${response.statusText}`)
    }
    
    const xml = await response.text()
    const $ = cheerio.load(xml, { xmlMode: true })
    const jobs: StackOverflowJob[] = []
    
    // RSS format: <item> elements
    $('item').each((_, element) => {
      const title = $(element).find('title').text().trim()
      const link = $(element).find('link').text().trim()
      const description = $(element).find('description').text().trim()
      const pubDate = $(element).find('pubDate').text().trim()
      
      // Extract company from title (common pattern: "Job Title at Company")
      let company = 'Unknown'
      const atIndex = title.lastIndexOf(' at ')
      if (atIndex !== -1) {
        company = title.substring(atIndex + 4).trim()
      }
      
      // Extract location from description or title
      let location = 'Remote'
      const locationMatch = description.match(/Location:?\s*([^\n<]+)/i)
      if (locationMatch) {
        location = locationMatch[1].trim()
      }
      
      // Extract salary if present
      let salary: string | undefined
      const salaryMatch = description.match(/(?:Salary|Compensation):?\s*([^\n<]+)/i)
      if (salaryMatch) {
        salary = salaryMatch[1].trim()
      }
      
      jobs.push({
        title,
        company,
        location,
        url: link,
        description: description.substring(0, 2000), // Limit size
        salary,
        published: pubDate,
      })
    })
    
    scrapeLogger.info({ count: jobs.length }, 'Fetched Stack Overflow jobs')
    return jobs.slice(0, MAX_JOBS_PER_RUN)
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch Stack Overflow jobs')
    throw error
  }
}

export function stackOverflowToRawJob(soJob: StackOverflowJob): JobRaw {
  return {
    title: soJob.title,
    company: soJob.company,
    location: soJob.location,
    salaryRange: soJob.salary || null,
    description: soJob.description,
    source: 'stackoverflow',
    url: soJob.url,
  }
}

export async function scrapeAndFilterStackOverflowJobs(
  userId: string,
  preferences: CandidatePreferences
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchStackOverflowJobs()
  let saved = 0
  let filtered = 0

  for (const soJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: soJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: soJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = stackOverflowToRawJob(soJob)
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
        url: soJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'Stack Overflow scraping completed')
  return { saved, filtered, total: jobs.length }
}