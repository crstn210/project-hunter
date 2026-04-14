import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'
import * as cheerio from 'cheerio'

export interface RssSource {
  id: string
  name: string
  url: string
  itemSelector?: string
  titleSelector?: string
  companySelector?: string
  locationSelector?: string
  descriptionSelector?: string
  urlSelector?: string
  salarySelector?: string
  dateSelector?: string
  defaultLocation?: string
  defaultSalary?: string
  maxJobsPerRun?: number
}

export interface RssJob {
  title: string
  company: string
  location: string
  url: string
  description: string
  salary?: string
  date?: string
}

export async function fetchRssJobs(source: RssSource): Promise<RssJob[]> {
  try {
    scrapeLogger.info({ source: source.id, url: source.url }, 'Fetching RSS feed')
    
    const response = await fetch(source.url, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
      },
    })
    
    if (!response.ok) {
      throw new Error(`RSS fetch error (${source.id}): ${response.status} ${response.statusText}`)
    }
    
    const xml = await response.text()
    const $ = cheerio.load(xml, { xmlMode: true })
    const jobs: RssJob[] = []
    
    // Default selectors for RSS/Atom
    const itemSelector = source.itemSelector || 'item, entry'
    const titleSelector = source.titleSelector || 'title'
    const companySelector = source.companySelector || 'author, dc\\:creator, source'
    const locationSelector = source.locationSelector || 'location, dc\\:coverage'
    const descriptionSelector = source.descriptionSelector || 'description, summary, content'
    const urlSelector = source.urlSelector || 'link, id'
    const salarySelector = source.salarySelector || 'salary, pay'
    const dateSelector = source.dateSelector || 'pubDate, published, updated'
    
    $(itemSelector).each((_, element) => {
      const title = $(element).find(titleSelector).first().text().trim()
      const company = $(element).find(companySelector).first().text().trim() || 'Unknown'
      const location = $(element).find(locationSelector).first().text().trim() || source.defaultLocation || 'Remote'
      let url = $(element).find(urlSelector).first().text().trim()
      
      // If URL is relative, try to extract from feed URL
      if (url && !url.startsWith('http')) {
        try {
          const baseUrl = new URL(source.url)
          url = new URL(url, baseUrl.origin).href
        } catch {
          // Keep as-is
        }
      }
      
      const description = $(element).find(descriptionSelector).first().text().trim() || ''
      const salary = $(element).find(salarySelector).first().text().trim() || source.defaultSalary
      const date = $(element).find(dateSelector).first().text().trim() || new Date().toISOString()
      
      if (!title || !url) {
        return // Skip incomplete entries
      }
      
      jobs.push({
        title,
        company: company.replace(/^by\s+/i, '').trim(), // Remove "by " prefix
        location,
        url,
        description: description.substring(0, 2000),
        salary,
        date,
      })
    })
    
    const maxJobs = source.maxJobsPerRun || 30
    const limitedJobs = jobs.slice(0, maxJobs)
    
    scrapeLogger.info({ source: source.id, count: limitedJobs.length }, 'Fetched RSS jobs')
    return limitedJobs
  } catch (error) {
    scrapeLogger.error({ error, source: source.id }, `Failed to fetch RSS jobs from ${source.id}`)
    throw error
  }
}

export function rssToRawJob(rssJob: RssJob, sourceId: string): JobRaw {
  return {
    title: rssJob.title,
    company: rssJob.company,
    location: rssJob.location,
    salaryRange: rssJob.salary || null,
    description: rssJob.description,
    source: sourceId,
    url: rssJob.url,
  }
}

export async function scrapeAndFilterRssJobs(
  userId: string,
  preferences: CandidatePreferences,
  source: RssSource
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchRssJobs(source)
  let saved = 0
  let filtered = 0

  for (const rssJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: rssJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: rssJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = rssToRawJob(rssJob, source.id)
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
        url: rssJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ source: source.id, saved, filtered, total: jobs.length }, 'RSS scraping completed')
  return { saved, filtered, total: jobs.length }
}

// Pre‑configured RSS sources for remote job boards
export const RSS_SOURCES: RssSource[] = [
  {
    id: 'stackoverflow',
    name: 'Stack Overflow Jobs',
    url: 'https://stackoverflow.com/jobs/feed?q=frontend&l=remote&r=true',
    defaultLocation: 'Remote',
    maxJobsPerRun: 40,
  },
  {
    id: 'dynamitejobs',
    name: 'Dynamite Jobs',
    url: 'https://dynamitejobs.com/remote-jobs.rss',
    defaultLocation: 'Remote',
    maxJobsPerRun: 30,
  },
  {
    id: 'remoteok',
    name: 'RemoteOK',
    url: 'https://remoteok.io/remote-jobs.rss',
    defaultLocation: 'Remote',
    maxJobsPerRun: 30,
  },
  {
    id: 'remoteco',
    name: 'Remote.co',
    url: 'https://remote.co/wp-json/wp/v2/job-listings?per_page=30',
    itemSelector: 'item',
    titleSelector: 'title',
    companySelector: 'company',
    locationSelector: 'location',
    descriptionSelector: 'description',
    urlSelector: 'link',
    defaultLocation: 'Remote',
    maxJobsPerRun: 25,
  },
  {
    id: 'himalayas',
    name: 'Himalayas',
    url: 'https://himalayas.app/jobs/rss',
    defaultLocation: 'Remote',
    maxJobsPerRun: 30,
  },
  {
    id: 'remotelatinamerica',
    name: 'Remote Latin America',
    url: 'https://remotelatinamerica.com/feed/',
    defaultLocation: 'Latin America Remote',
    maxJobsPerRun: 20,
  },
]