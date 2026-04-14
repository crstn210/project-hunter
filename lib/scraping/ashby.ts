import { Job } from '@prisma/client'
import logger from '../logger'

interface AshbyJob {
  id: string
  title: string
  jobUrl: string
  locationId?: string
  locationName?: string
  departmentName?: string
  employmentType?: string
  publishedAt: string
}

/**
 * Scrapes jobs from a specific Ashby board.
 * E.g., for https://jobs.ashbyhq.com/linear, the boardToken is 'linear'
 */
export async function scrapeAshbyBoard(boardToken: string): Promise<Partial<Job>[]> {
  // Ashby has an undocumented but heavily used GraphQL/REST-ish endpoint for their hosted boards
  const url = `https://jobs.ashbyhq.com/api/non-user-graphql?op=ApiJobBoardWithPostings`
  
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        operationName: 'ApiJobBoardWithPostings',
        variables: {
          organizationHostedJobsPageName: boardToken,
        },
        query: `query ApiJobBoardWithPostings($organizationHostedJobsPageName: String!) {
          jobBoard: jobBoardWithPostings(
            organizationHostedJobsPageName: $organizationHostedJobsPageName
          ) {
            jobPostings {
              id
              title
              jobUrl
              locationId
              locationName
              departmentName
              employmentType
              publishedAt
            }
          }
        }`
      })
    })

    if (!response.ok) {
      logger.warn(`Failed to fetch Ashby jobs for ${boardToken}: ${response.statusText}`)
      return []
    }

    const json = await response.json()
    const jobs: AshbyJob[] = json.data?.jobBoard?.jobPostings || []

    return jobs.map(job => ({
      title: job.title,
      company: boardToken, 
      description: '', 
      location: job.locationName || 'Remote',
      url: job.jobUrl,
      salary: '', 
      type: job.employmentType || 'Full-time',
      source: 'Ashby',
      externalId: `ashby-${boardToken}-${job.id}`,
      postedAt: new Date(job.publishedAt),
    }))
  } catch (error) {
    logger.error(`Error scraping Ashby board ${boardToken}`, { error })
    return []
  }
}
