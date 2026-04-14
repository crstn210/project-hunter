import { JobRaw, preFilterJob } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'
import { CandidatePreferences } from './filters'

const HN_API_BASE = 'https://hacker-news.firebaseio.com/v0'
const MAX_JOBS_PER_RUN = 30
const WHOS_HIRING_KEYWORDS = ['who is hiring', 'who\'s hiring', 'hiring?']

export interface HackerNewsJob {
  title: string
  company: string
  location: string
  description: string
  url: string
  salaryRange: string | null
}

export async function fetchHackerNewsJobs(): Promise<HackerNewsJob[]> {
  try {
    scrapeLogger.info('Fetching Hacker News "Who\'s Hiring" jobs')
    
    // Get top ask stories
    const askStoriesRes = await fetch(`${HN_API_BASE}/askstories.json`)
    if (!askStoriesRes.ok) {
      throw new Error(`HN askstories fetch error: ${askStoriesRes.status}`)
    }
    const askStoryIds: number[] = await askStoriesRes.json()
    
    // Find the latest "Who's Hiring" post
    let whoIsHiringId: number | null = null
    let whoIsHiringTitle = ''
    
    for (const storyId of askStoryIds.slice(0, 20)) { // Check first 20
      const storyRes = await fetch(`${HN_API_BASE}/item/${storyId}.json`)
      if (!storyRes.ok) continue
      const story = await storyRes.json()
      if (story && story.title) {
        const titleLower = story.title.toLowerCase()
        if (WHOS_HIRING_KEYWORDS.some(kw => titleLower.includes(kw))) {
          whoIsHiringId = story.id
          whoIsHiringTitle = story.title
          break
        }
      }
    }
    
    if (!whoIsHiringId) {
      scrapeLogger.warn('No "Who\'s Hiring" post found')
      return []
    }
    
    scrapeLogger.info({ postId: whoIsHiringId, title: whoIsHiringTitle }, 'Found "Who\'s Hiring" post')
    
    // Get top-level comments (job posts)
    const postRes = await fetch(`${HN_API_BASE}/item/${whoIsHiringId}.json`)
    if (!postRes.ok) {
      throw new Error(`HN post fetch error: ${postRes.status}`)
    }
    const post = await postRes.json()
    const commentIds = post.kids || []
    
    scrapeLogger.info({ commentCount: commentIds.length }, 'Fetching job comments')
    
    const jobs: HackerNewsJob[] = []
    
    // Process first N comments
    for (const commentId of commentIds.slice(0, MAX_JOBS_PER_RUN)) {
      const commentRes = await fetch(`${HN_API_BASE}/item/${commentId}.json`)
      if (!commentRes.ok) continue
      const comment = await commentRes.json()
      if (!comment || !comment.text || comment.deleted) continue
      
      // Parse job from comment text
      const job = parseHackerNewsComment(comment.text)
      if (job) {
        jobs.push({
          ...job,
          url: `https://news.ycombinator.com/item?id=${commentId}`,
        })
      }
    }
    
    scrapeLogger.info({ count: jobs.length }, 'Parsed Hacker News jobs')
    return jobs
  } catch (error) {
    scrapeLogger.error({ error }, 'Failed to fetch Hacker News jobs')
    throw error
  }
}

function parseHackerNewsComment(text: string): Omit<HackerNewsJob, 'url'> | null {
  // Simple parsing: look for common patterns
  const lines = text.split('\n').map(l => l.trim()).filter(l => l)
  
  if (lines.length < 2) return null
  
  // First line often contains company and location
  const firstLine = lines[0]
  
  // Try to extract company and location
  let company = 'Unknown'
  let location = 'Remote'
  let title = 'Software Engineer'
  
  // Common patterns:
  // "Company | Remote (US/EU) | Senior Backend Engineer"
  // "Company (Location) | Position"
  const pipeParts = firstLine.split('|').map(p => p.trim())
  if (pipeParts.length >= 2) {
    company = pipeParts[0]
    location = pipeParts[1]
    if (pipeParts.length >= 3) {
      title = pipeParts[2]
    }
  } else {
    // Fallback: use first 3 words as company
    const words = firstLine.split(/\s+/)
    company = words.slice(0, 2).join(' ')
  }
  
  // Look for salary in text
  let salaryRange = null
  const salaryMatch = text.match(/\$(\d{1,3}(?:,\d{3})+(?:\.\d{2})?)(?:\s*-\s*\$(\d{1,3}(?:,\d{3})+(?:\.\d{2})?))?/)
  if (salaryMatch) {
    salaryRange = salaryMatch[0]
  }
  
  // Check for remote keywords
  const textLower = text.toLowerCase()
  if (textLower.includes('remote') || textLower.includes('anywhere')) {
    location = 'Remote Worldwide'
  } else if (textLower.includes('hybrid')) {
    location = 'Hybrid'
  }
  
  // Check for tech keywords to infer title
  if (textLower.includes('frontend') || textLower.includes('react') || textLower.includes('javascript')) {
    title = 'Frontend Engineer'
  } else if (textLower.includes('backend') || textLower.includes('server') || textLower.includes('api')) {
    title = 'Backend Engineer'
  } else if (textLower.includes('full stack') || textLower.includes('full-stack')) {
    title = 'Full Stack Engineer'
  }
  
  // Description is the comment text (truncated)
  const description = text.substring(0, 1000)
  
  return {
    title,
    company: company.replace(/\(.*?\)/g, '').trim(), // Remove parentheses
    location,
    description,
    salaryRange,
  }
}

export function hackerNewsToRawJob(hnJob: HackerNewsJob): JobRaw {
  return {
    title: hnJob.title,
    company: hnJob.company,
    location: hnJob.location,
    salaryRange: hnJob.salaryRange,
    description: hnJob.description,
    source: 'hackernews',
    url: hnJob.url,
  }
}

export async function scrapeAndFilterHackerNewsJobs(
  userId: string,
  preferences: CandidatePreferences
): Promise<{ saved: number; filtered: number; total: number }> {
  const jobs = await fetchHackerNewsJobs()
  let saved = 0
  let filtered = 0

  for (const hnJob of jobs) {
    // Check if job already exists (by URL)
    const existing = await prisma.job.findUnique({
      where: { url: hnJob.url },
    })
    
    if (existing) {
      scrapeLogger.debug({ url: hnJob.url }, 'Job already exists, skipping')
      continue
    }

    const rawJob = hackerNewsToRawJob(hnJob)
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
        url: hnJob.url,
        status: 'PENDING',
        userId,
      },
    })
    saved++
    scrapeLogger.debug({ title: rawJob.title }, 'Job saved as PENDING')
  }

  scrapeLogger.info({ saved, filtered, total: jobs.length }, 'Hacker News scraping completed')
  return { saved, filtered, total: jobs.length }
}