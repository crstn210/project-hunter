import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'
import * as cheerio from 'cheerio'

const BASE_URL = 'https://wellfound.com'
const SEARCH_PATH = '/jobs'
const MAX_JOBS_PER_RUN = 30

export interface AngelListJob {
  title: string
  company: string
  location: string
  url: string
  description: string
  salary?: string
  equity?: string
}

export async function fetchAngelListJobs(): Promise<AngelListJob[]> {
  try {
    // Build search URL for remote frontend roles
    const params = new URLSearchParams({
      role: 'frontend,full-stack,software-engineer',
      location: 'remote',
      'skills[]': 'react,javascript,typescript',
    })
    
    const url = `${BASE_URL}${SEARCH_PATH}?${params.toString()}`
    scrapeLogger.info({ url }, 'Fetching AngelList/Wellfound jobs')
    
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'ProjectHunter/1.0 (https://github.com/crstn210/project-hunter)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
    })
    
    if (!response.ok) {
      throw new Error(`AngelList fetch error: ${response.status} ${response.statusText}`)
    }
    
    const html = await response.text()
    const $ = cheerio.load(html)
    const jobs: AngelListJob[] = []
    
    // Wellfound job listings are in divs with class containing "JobCard"
    // This selector might change, we'll try multiple
    const jobSelectors = [
      'div[class*="JobCard"]',
      'div[class*="job-card"]',
      'article[class*="JobCard"]',
      'a[class*="JobCard"]',
      'div.job',
      'article.job',
    ]
    
    let jobElements = $('div[class*="JobCard"]')
    if (jobElements.length === 0) {
      // Try alternative selectors
      jobElements = $('div[class*="job-card"], article[class*="JobCard"], a[class*="JobCard"]')
    }
    
    scrapeLogger.debug({ jobCount: jobElements.length }, 'Found job elements')
    
    jobElements.each((_, element) => {
      // Title
      const titleSelectors = ['h3', 'h4', '[class*="title"]', '[class*="Title"]']
      let title = ''
      for (const selector of titleSelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 3) {
          title = text
          break
        }
      }
      
      // Company
      const companySelectors = ['[class*="company"]', '[class*="Company"]', '[class*="startup"]']
      let company = ''
      for (const selector of companySelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 1) {
          company = text
          break
        }
      }
      
      // Location
      const locationSelectors = ['[class*="location"]', '[class*="Location"]', '[class*="remote"]']
      let location = 'Remote'
      for (const selector of locationSelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 1) {
          location = text
          break
        }
      }
      
      // URL
      let relativeUrl = $(element).attr('href') || $(element).find('a').attr('href') || ''
      if (relativeUrl && !relativeUrl.startsWith('http')) {
        relativeUrl = `${BASE_URL}${relativeUrl}`
      }
      
      if (!title || !relativeUrl) {
        return // Skip incomplete entries
      }
      
      // Description snippet (try to get from page or use fallback)
      const descriptionSelectors = ['[class*="description"]', '[class*="Description"]', 'p']
      let description = ''
      for (const selector of descriptionSelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && text.length > 20) {
          description = text.substring(0, 500)
          break
        }
      }
      
      if (!description) {
        description = `${title} at ${company}. Startup role via AngelList/Wellfound.`
      }
      
      // Salary/equity (often shown as badges)
      const salarySelectors = ['[class*="salary"]', '[class*="Salary"]', '[class*="compensation"]']
      let salary: string | undefined
      for (const selector of salarySelectors) {
        const text = $(element).find(selector).first().text().trim()
        if (text && (text.includes('$') || text.includes('k') || text.includes('K'))) {
          salary = text
          break
        }
      }
      
      jobs.push({
        title,
        company: company || 'Startup',
        location,
        url: relativeUrl,
        description,
        salary,
      })
    })
    
    // If we didn't find jobs with selectors, try a different approach
    if (jobs.length === 0) {
      scrapeLogger.warn('No jobs found with selectors, trying alternative parsing')
      
      // Look for any job‑like links
      $('a[href*="/job/"]').each((_, element) => {
        const title = $(element).text().trim()
        const url = $(element).attr('href')
        
        if (title && url && title.length > 3) {
          const fullUrl = url.startsWith('http') ? url : `${BASE_URL}${url}`
          
          jobs.push({
            title,
            company: 'Startup',
            location: 'Remote',
            url: fullUrl,
            description: `${title} at a startup via AngelList/Wellfound.`,
          })
        }
      })
    }
    
    scrapeLogger.info({ count: jobs.length }, 'Fetched AngelList jobs')
    return jobs.slice(0, MAX_JOBS_PER_RUN)
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch AngelList jobs')
    throw error
  }
}

export function angelListToRawJob(alJob: AngelListJob): JobRaw {
  return {
    title: alJob.title,
    company: alJob.company,
    location: alJob.location,
    salaryRange: alJob.salary || null,
    description: alJob.description,
    source: 'angellist',
    url: alJob.url,
  }
}

export async function scrapeAndFilterAngelListJobs(
  userId: string,
  preferences: CandidatePreferences
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchAngelListJobs()
  let saved = 0
  let filtered = 0

  for (const alJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: alJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: alJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = angelListToRawJob(alJob)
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
        url: alJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'AngelList scraping completed')
  return { saved, filtered, total: jobs.length }
}