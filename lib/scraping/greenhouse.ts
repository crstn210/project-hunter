import { Job } from '@prisma/client'
import logger from '../logger'

interface GreenhouseJob {
  id: number
  internal_job_id: number
  title: string
  updated_at: string
  requisition_id: string
  location: {
    name: string
  }
  absolute_url: string
  metadata: any
  data_compliance: any[]
}

/**
 * Scrapes jobs from a specific Greenhouse board token.
 * E.g., for https://boards.greenhouse.io/figma, the board_token is 'figma'
 */
export async function scrapeGreenhouseBoard(boardToken: string): Promise<Partial<Job>[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${boardToken}/jobs?content=true`
  
  try {
    const response = await fetch(url, {
      headers: {
        'Accept': 'application/json',
      }
    })

    if (!response.ok) {
      logger.warn(`Failed to fetch Greenhouse jobs for ${boardToken}: ${response.statusText}`)
      return []
    }

    const data = await response.json()
    const jobs: GreenhouseJob[] = data.jobs || []

    return jobs.map(job => ({
      title: job.title,
      company: data.name || boardToken, // API usually returns board name
      description: '', // We could fetch individual job details later if needed or parse 'content' if requested, but content=true gives basic HTML in another endpoint.
      location: job.location?.name || 'Remote',
      url: job.absolute_url,
      salary: '', // Salary usually not exposed in standard GH API payload
      type: 'Full-time', // Defaulting, can be refined
      source: 'Greenhouse',
      externalId: `greenhouse-${boardToken}-${job.id}`,
      postedAt: new Date(job.updated_at),
    }))
  } catch (error) {
    logger.error(`Error scraping Greenhouse board ${boardToken}`, { error })
    return []
  }
}
