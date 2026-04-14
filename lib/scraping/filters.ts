import { scrapeLogger } from '@/lib/logger'

export type LocationRestriction =
  | 'Colombia'
  | 'Remote Worldwide (no restrictions)'
  | 'Hybrid Local'
  | 'United States'
  | 'Canada'
  | 'Europe'

export interface CandidatePreferences {
  remoteOnly?: boolean // legacy
  workModel?: string // 'remote', 'hybrid', 'onsite', 'any'
  location?: string // free text location
  locationRestrictions: LocationRestriction[]
  minSalary: number
  industries: string[]
  blacklistedCompanies: string[]
  preferredKeywords: string[]
  rejectedKeywords: string[]
}

export interface JobRaw {
  title: string
  company: string
  location: string | null
  salaryRange: string | null
  description: string
  source: string
  url: string
}

export type FilterReason = 'KEYWORD' | 'LOCATION' | 'SALARY' | 'COMPANY' | 'REMOTE' | 'WORK_MODEL'

/**
 * Pre‑LLM filter: discard jobs that don't match candidate preferences before sending to AI.
 * Returns `{ passed: true }` or `{ passed: false, reason: FilterReason }`.
 */
export function preFilterJob(
  job: JobRaw,
  preferences: CandidatePreferences
): { passed: true } | { passed: false; reason: FilterReason; details: string } {
  // 1. Blacklisted companies
  const blacklistedCompanies = preferences.blacklistedCompanies || []
  if (blacklistedCompanies.some(company =>
    job.company.toLowerCase().includes(company.toLowerCase()) ||
    job.description.toLowerCase().includes(company.toLowerCase())
  )) {
    return { passed: false, reason: 'COMPANY', details: `Company blacklisted` }
  }

  // 2. Work Model filter
  const workModel = preferences.workModel || (preferences.remoteOnly ? 'remote' : 'any')
  const jobLocationLower = job.location?.toLowerCase() || ''
  const isRemote = jobLocationLower.includes('remote') || jobLocationLower.includes('worldwide') || jobLocationLower.includes('anywhere')
  const isHybrid = jobLocationLower.includes('hybrid')
  const isOnsite = !isRemote && !isHybrid && jobLocationLower.length > 0

  if (workModel === 'remote' && !isRemote) {
    return { passed: false, reason: 'WORK_MODEL', details: `Not remote (location: ${job.location})` }
  } else if (workModel === 'hybrid' && !isHybrid) {
    return { passed: false, reason: 'WORK_MODEL', details: `Not hybrid (location: ${job.location})` }
  } else if (workModel === 'onsite' && (isRemote || isHybrid)) {
    return { passed: false, reason: 'WORK_MODEL', details: `Not onsite (location: ${job.location})` }
  }

  // 3. Location restrictions
  const userLocationMatch = preferences.location ? preferences.location.toLowerCase() : ''
  if (userLocationMatch && workModel !== 'remote') {
    // If they have a specific location and aren't fully remote, job should probably match their location roughly
    // This is a basic string inclusion check; the AI will do a better job later
    if (jobLocationLower && !jobLocationLower.includes(userLocationMatch) && !userLocationMatch.includes(jobLocationLower)) {
      // We won't hard-fail here to be safe and let AI decide, unless they have strict restrictions
    }
  }

  const locationRestrictions = preferences.locationRestrictions || []
  if (job.location && locationRestrictions.length > 0) {
    const colombiaOk = locationRestrictions.includes('Colombia') &&
      (jobLocationLower.includes('colombia') || jobLocationLower.includes('bogotá') || jobLocationLower.includes('medellín'))
    const worldwideOk = locationRestrictions.includes('Remote Worldwide (no restrictions)') &&
      (jobLocationLower.includes('remote') || jobLocationLower.includes('worldwide') || jobLocationLower.includes('anywhere'))
    const userCity = (preferences.location || '').toLowerCase().trim()
    const hybridLocalOk = locationRestrictions.includes('Hybrid Local') &&
      jobLocationLower.includes('hybrid') && userCity.length > 0 && jobLocationLower.includes(userCity)
    const usOk = locationRestrictions.includes('United States') &&
      (jobLocationLower.includes('united states') || jobLocationLower.includes('usa') || jobLocationLower.includes('us only'))
    const canadaOk = locationRestrictions.includes('Canada') && jobLocationLower.includes('canada')
    const europeOk = locationRestrictions.includes('Europe') && jobLocationLower.includes('europe')

    const locationPassed = colombiaOk || worldwideOk || hybridLocalOk || usOk || canadaOk || europeOk
    if (!locationPassed) {
      return { passed: false, reason: 'LOCATION', details: `Location not allowed: ${job.location}` }
    }
  }

  // 4. Salary filter (improved)
  const minSalary = preferences.minSalary || 0
  if (job.salaryRange && minSalary > 0) {
    // Try to extract salary numbers from the range
    const numbers = job.salaryRange.match(/\$?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/g)
    if (numbers) {
      const amounts = numbers.map(n => parseFloat(n.replace(/[$,]/g, '')))
      const minAmount = Math.min(...amounts)

      // Determine if monthly or annual
      const lowerRange = job.salaryRange.toLowerCase()
      const isMonthly = lowerRange.includes('per month') || lowerRange.includes('/month') ||
        lowerRange.includes('monthly') || lowerRange.includes('mes') ||
        lowerRange.includes('mensual')
      const isHourly = lowerRange.includes('per hour') || lowerRange.includes('/hour') ||
        lowerRange.includes('hourly') || lowerRange.includes('hora')

      let annualAmount = minAmount
      if (isMonthly) {
        annualAmount = minAmount * 12
      } else if (isHourly) {
        annualAmount = minAmount * 40 * 52 // 40h/week * 52 weeks
      } else if (lowerRange.includes('k')) {
        annualAmount = minAmount * 1000
      }
      // If no indicator, assume annual

      if (annualAmount < minSalary) {
        return { passed: false, reason: 'SALARY', details: `Salary too low: ${job.salaryRange} (annual equivalent ~$${annualAmount.toLocaleString()})` }
      }
    }
  }

  // 5. Keyword filters
  const descLower = job.description.toLowerCase()
  const titleLower = job.title.toLowerCase()

  // Required keywords
  const preferredKeywords = preferences.preferredKeywords || []
  if (preferredKeywords.length > 0) {
    const hasRequired = preferredKeywords.some(keyword =>
      descLower.includes(keyword.toLowerCase()) || titleLower.includes(keyword.toLowerCase())
    )
    if (!hasRequired) {
      return { passed: false, reason: 'KEYWORD', details: `Missing required keywords` }
    }
  }

  // Rejected keywords
  const rejectedKeywords = preferences.rejectedKeywords || []
  if (rejectedKeywords.some(keyword =>
    descLower.includes(keyword.toLowerCase()) || titleLower.includes(keyword.toLowerCase())
  )) {
    return { passed: false, reason: 'KEYWORD', details: `Contains rejected keyword` }
  }

  // 6. Industry filter (basic)
  const industries = preferences.industries || []
  if (industries.length > 0) {
    const industryMatch = industries.some(industry =>
      descLower.includes(industry.toLowerCase()) || titleLower.includes(industry.toLowerCase())
    )
    if (!industryMatch) {
      return { passed: false, reason: 'KEYWORD', details: `Industry not in preferences` }
    }
  }

  scrapeLogger.debug({ jobTitle: job.title, company: job.company }, 'Job passed pre‑filter')
  return { passed: true }
}