import { JobRaw, preFilterJob, CandidatePreferences } from './filters'
import { scrapeLogger } from '@/lib/logger'
import { prisma } from '@/lib/prisma'

const RAPID_API_KEY = process.env.RAPID_API_KEY || ''
const RAPID_API_HOST = 'jsearch.p.rapidapi.com'

export interface JSearchJob {
    job_id: string
    employer_name: string
    employer_logo?: string
    job_publisher: string
    job_title: string
    job_city?: string
    job_state?: string
    job_country?: string
    job_is_remote: boolean
    job_posted_at_datetime_utc: string
    job_offer_expiration_datetime_utc?: string
    job_apply_link: string
    job_description: string
    job_min_salary?: number
    job_max_salary?: number
    job_salary_currency?: string
    job_salary_period?: string
}

export async function fetchJSearchJobs(query: string, page: number = 1): Promise<JSearchJob[]> {
    if (!RAPID_API_KEY) {
        scrapeLogger.warn('RAPID_API_KEY not configured. Skipping JSearch.')
        return []
    }

    const url = `https://${RAPID_API_HOST}/search?query=${encodeURIComponent(query)}&page=${page}&num_pages=1&date_posted=month`

    try {
        const response = await fetch(url, {
            method: 'GET',
            headers: {
                'X-RapidAPI-Key': RAPID_API_KEY,
                'X-RapidAPI-Host': RAPID_API_HOST
            }
        })

        if (!response.ok) {
            scrapeLogger.error({ status: response.status }, 'JSearch API error')
            return []
        }

        const json = await response.json()
        return json.data || []
    } catch (err: any) {
        scrapeLogger.error({ error: err?.message }, 'Failed to fetch JSearch jobs')
        return []
    }
}

export function jsearchToRawJob(jJob: JSearchJob, sourceLabel: string): JobRaw {
    let location = 'Unknown'
    if (jJob.job_is_remote) {
        location = 'Remote'
    } else if (jJob.job_city || jJob.job_country) {
        location = [jJob.job_city, jJob.job_state, jJob.job_country].filter(Boolean).join(', ')
    }

    let salaryRange = null
    if (jJob.job_min_salary && jJob.job_max_salary) {
        salaryRange = `${jJob.job_salary_currency || '$'}${jJob.job_min_salary} - ${jJob.job_max_salary} / ${jJob.job_salary_period?.toLowerCase() || 'yr'}`
    }

    return {
        title: jJob.job_title,
        company: jJob.employer_name,
        location,
        salaryRange,
        description: jJob.job_description,
        source: sourceLabel,
        url: jJob.job_apply_link,
    }
}

export async function scrapeAndFilterJSearchJobs(
    userId: string,
    preferences: CandidatePreferences,
    query: string,
    sourceLabel: string
): Promise<{ saved: number; filtered: number; total: number }> {
    scrapeLogger.info({ userId, query, sourceLabel }, 'Starting JSearch scraping')
    const jobs = await fetchJSearchJobs(query)

    let saved = 0
    let filtered = 0

    for (const jJob of jobs) {
        if (!jJob.job_apply_link) continue

        const existing = await prisma.job.findFirst({
            where: { url: jJob.job_apply_link },
        })

        if (existing) {
            continue
        }

        const rawJob = jsearchToRawJob(jJob, sourceLabel)
        const filterResult = preFilterJob(rawJob, preferences)

        if (!filterResult.passed) {
            filtered++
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
    }

    return { saved, filtered, total: jobs.length }
}
