import { Job } from '@prisma/client'
import logger from '../logger'

interface LeverJob {
  id: string
  text: string
  hostedUrl: string
  categories: {
    commitment?: string
    department?: string
    location?: string
    team?: string
  }
  workplaceType?: string
  createdAt: number
}

/**
 * Scrapes jobs from a specific Lever board.
 * E.g., for https://jobs.lever.co/netflix, the boardToken is 'netflix'
 */
export async function scrapeLeverBoard(boardToken: string): Promise<Partial<Job>[]> {
  const url = `https://api.lever.co/v0/postings/${boardToken}?mode=json`
  
  try {
    const response = await fetch(url)

    if (!response.ok) {
      logger.warn(`Failed to fetch Lever jobs for ${boardToken}: ${response.statusText}`)
      return []
    }

    const jobs: LeverJob[] = await response.json()

    return jobs.map(job => ({
      title: job.text,
      company: boardToken, // API doesn't always return the pretty company name at this endpoint
      description: '', // Description usually requires hitting the specific job URL or a different API param
      location: job.categories?.location || 'Remote',
      url: job.hostedUrl,
      salary: '', // Not typically exposed in the list endpoint
      type: job.categories?.commitment || 'Full-time',
      source: 'Lever',
      externalId: `lever-${boardToken}-${job.id}`,
      postedAt: new Date(job.createdAt),
    }))
  } catch (error) {
    logger.error(`Error scraping Lever board ${boardToken}`, { error })
    return []
  }
}
