import { aiLogger } from '@/lib/logger'
import { z } from 'zod'

const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY
const DEEPSEEK_BASE_URL = 'https://api.deepseek.com/v1'
const MATCHING_MODEL = 'deepseek-chat'
const GENERATION_MODEL = 'deepseek-chat'

if (!DEEPSEEK_API_KEY) {
  console.warn('⚠️ DEEPSEEK_API_KEY not set. AI features will be disabled.')
}

export interface MatchResult {
  isMatch: boolean
  score: number
  reasoning: string
  missingSkills: string[]
}

export async function evaluateJobMatch(
  jobDescription: string,
  candidateProfile: {
    cvText: string
    skills: string[]
    preferences: any
  }
): Promise<MatchResult> {
  if (!DEEPSEEK_API_KEY) {
    aiLogger.warn('DeepSeek API not configured, returning smart mock result')
    return getMockMatchResult(jobDescription)
  }

  try {
    const systemPrompt = `You are an expert job matching assistant. Evaluate the job description against the candidate's profile and preferences.

CANDIDATE PROFILE:
CV: ${candidateProfile.cvText.substring(0, 4000)} [truncated]
SKILLS: ${candidateProfile.skills.join(', ')}
PREFERENCES: ${JSON.stringify(candidateProfile.preferences, null, 2)}

RULES:
1. Score 0‑100 based on fit (skills, experience, preferences).
2. If score >= 70, isMatch = true.
3. Be strict: reject if missing key required skills.
4. If a minimum salary is specified in PREFERENCES, penalize the score heavily if the job explicitly states a salary range entirely below that baseline. If salary is unlisted, assume it might match and don't penalize.
5. GEOGRAPHIC STRICTNESS (CRITICAL): Check for hidden geographic or citizenship restrictions in the job description. If the candidate's location (in PREFERENCES) does not match the job's explicit location requirements (e.g. candidate is in Colombia but job requires US residency, US citizenship, or UK timezone), you MUST score it 0 and set isMatch = false. If the job says "Remote Worldwide" or explicitly includes the candidate's location, proceed normally.

Return a JSON object with:
- isMatch: boolean
- score: number (0‑100)
- reasoning: string (explain why this score, explicitly mentioning any skill or compensation mismatches)
- missingSkills: string[] (skills missing from candidate that job requires)

Job description:
${jobDescription.substring(0, 8000)}`

    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MATCHING_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: 'Evaluate this job match.' },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.2,
        max_tokens: 1000,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      aiLogger.error({ status: response.status, error: errorText }, 'DeepSeek API error')
      throw new Error(`DeepSeek API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content

    if (!content) {
      throw new Error('No content in DeepSeek response')
    }

    // Parse JSON response
    const result = JSON.parse(content)

    // Validate with Zod
    const matchSchema = z.object({
      isMatch: z.boolean(),
      score: z.number().min(0).max(100),
      reasoning: z.string(),
      missingSkills: z.array(z.string()),
    })

    const validated = matchSchema.parse(result)

    aiLogger.info({ score: validated.score, isMatch: validated.isMatch }, 'Job evaluated with DeepSeek')
    return validated
  } catch (error) {
    aiLogger.error({ error }, 'DeepSeek evaluation failed, falling back to mock')
    return getMockMatchResult(jobDescription)
  }
}

export async function generateCoverLetter(
  jobDescription: string,
  candidateProfile: {
    cvText: string
    skills: string[]
    preferences: any
  },
  jobTitle: string,
  company: string,
  matchContext?: string
): Promise<string> {
  const candidateName = candidateProfile.preferences?.name || 'Candidate'

  if (!DEEPSEEK_API_KEY) {
    aiLogger.warn('DeepSeek API not configured, returning mock cover letter')
    return `Dear Hiring Team,

I'm writing to express my interest in the ${jobTitle} position at ${company}. With my background in ${candidateProfile.skills.slice(0, 3).join(', ')}, I believe I would be a great fit for this role.

Sincerely,
${candidateName}`
  }

  try {
    const prompt = `Write a highly personalized, professional cover letter for this job:

Job Title: ${jobTitle}
Company: ${company}
Job Description: ${jobDescription.substring(0, 4000)}

Candidate Profile:
Name: ${candidateName}
CV: ${candidateProfile.cvText.substring(0, 3000)}
Skills: ${candidateProfile.skills.join(', ')}
${matchContext ? `\nWhy they are a fit (AI Match Analysis): ${matchContext}\n` : ''}
Requirements:
- Keep it to 3‑4 paragraphs
- Highlight relevant skills and experience based on the match analysis if provided
- Show enthusiasm for the company/role
- Tone: Professional but non-generic
- Include specific examples from the candidate's CV
- CRITICAL: Never use placeholders like [Your Name], [Company Name], or [Date]. Use the provided context to fill in all details, or omit them entirely if unknown.`

    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: GENERATION_MODEL,
        messages: [
          { role: 'system', content: 'You are a professional cover letter writer.' },
          { role: 'user', content: prompt },
        ],
        temperature: 0.7,
        max_tokens: 1500,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      aiLogger.error({ status: response.status, error: errorText }, 'DeepSeek API error')
      throw new Error(`DeepSeek API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content || ''

    aiLogger.info({ jobTitle, company }, 'Cover letter generated with DeepSeek')
    return content.trim()
  } catch (error) {
    aiLogger.error({ error }, 'DeepSeek cover letter generation failed')
    return `Dear Hiring Team,

I am excited to apply for the ${jobTitle} position at ${company}. My experience in ${candidateProfile.skills.slice(0, 3).join(', ')} aligns well with your requirements.

Best regards,
${candidateProfile.preferences?.name || 'Candidate'}`
  }
}

export async function generateColdEmail(
  jobDescription: string,
  candidateProfile: {
    cvText: string
    skills: string[]
    preferences: any
  },
  jobTitle: string,
  company: string,
  channel: 'email' | 'linkedin',
  matchContext?: string
): Promise<string> {
  const candidateName = candidateProfile.preferences?.name || 'Candidate'
  const candidateFirstName = candidateName.split(' ')[0]

  if (!DEEPSEEK_API_KEY) {
    aiLogger.warn('DeepSeek API not configured, returning mock cold email')
    return `Subject: ${jobTitle} - ${candidateProfile.skills[0]} expertise

Hi team,

I saw your ${jobTitle} role and was impressed by your work. My experience with ${candidateProfile.skills.slice(0, 2).join(' and ')} could be valuable for your team.

Best,
${candidateFirstName}`
  }

  try {
    const tone = channel === 'linkedin' ? 'casual, networking-focused' : 'professional, concise'
    const prompt = `Write a highly personalized cold ${channel} message for this job:

Job Title: ${jobTitle}
Company: ${company}
Job Description: ${jobDescription.substring(0, 3000)}

Candidate Profile:
Name: ${candidateName}
CV: ${candidateProfile.cvText.substring(0, 2000)}
Skills: ${candidateProfile.skills.join(', ')}
${matchContext ? `\nWhy they are a fit (AI Match Analysis): ${matchContext}\n` : ''}
Requirements:
- Tone: ${tone}
- Keep it brief (2‑3 paragraphs max)
- Mention 1‑2 specific skills that match the job, leveraging the match analysis if provided
- Show genuine interest
- Include a call‑to‑action (e.g., request for call)
- For LinkedIn: more casual, mention connection if applicable
- CRITICAL: Never use placeholders like [Your Name], [Company Name], or [Date]. Use the provided context to fill in all details, or omit them entirely if unknown.`

    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: GENERATION_MODEL,
        messages: [
          { role: 'system', content: `You are a ${channel} outreach specialist.` },
          { role: 'user', content: prompt },
        ],
        temperature: 0.8,
        max_tokens: 1000,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      aiLogger.error({ status: response.status, error: errorText }, 'DeepSeek API error')
      throw new Error(`DeepSeek API error: ${response.status}`)
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content || ''

    aiLogger.info({ jobTitle, company, channel }, 'Cold email generated with DeepSeek')
    return content.trim()
  } catch (error) {
    aiLogger.error({ error }, 'DeepSeek cold email generation failed')
    return `Hi,

I'm reaching out about your ${jobTitle} role. My background in ${candidateProfile.skills[0]} seems relevant.

Thanks,
${candidateFirstName}`
  }
}

function getMockMatchResult(jobDescription: string): MatchResult {
  const descLower = jobDescription.toLowerCase()
  const hasReact = descLower.includes('react') || descLower.includes('frontend') || descLower.includes('next.js')
  const hasSenior = descLower.includes('senior') || descLower.includes('lead') || descLower.includes('architect')
  const isRemote = descLower.includes('remote') || descLower.includes('anywhere') || descLower.includes('distributed')
  const isSoftware = descLower.includes('software') || descLower.includes('engineer') || descLower.includes('developer')
  const isFrontend = descLower.includes('frontend') || descLower.includes('front-end') || descLower.includes('react')

  let score = 30
  let reasoning = 'DeepSeek not configured; mock evaluation'

  if (hasReact && hasSenior && isRemote) {
    score = 92
    reasoning = 'Mock: Strong match for senior frontend remote role'
  } else if (hasReact && isRemote) {
    score = 85
    reasoning = 'Mock: Good match for frontend remote role'
  } else if (isFrontend && isRemote) {
    score = 82
    reasoning = 'Mock: Frontend remote role'
  } else if (isSoftware && isRemote) {
    score = 80
    reasoning = 'Mock: Software engineer remote role'
  } else if (hasReact) {
    score = 70
    reasoning = 'Mock: Some match (frontend skills)'
  } else if (isSoftware) {
    score = 65
    reasoning = 'Mock: Software role (not remote)'
  }

  const missingSkills = score < 70 ? ['AI evaluation not available'] : []

  return {
    isMatch: score >= 70,
    score,
    reasoning,
    missingSkills,
  }
}

export interface WorkEntry {
  company: string
  title: string
  start: string
  end: string        // "Present" if current
  summary: string
}

export interface EducationEntry {
  institution: string
  degree: string
  year: string
}

export interface ExtractedProfile {
  email: string
  name: string
  skills: string[]
  seniority: string
  industry: string
  experience: WorkEntry[]
  education: EducationEntry[]
}

/**
 * Parse raw CV text into a structured profile using DeepSeek JSON mode.
 * Extracts: email, name, skills, seniority, industry, work history, education.
 */
export async function extractProfileFromCV(cvText: string): Promise<ExtractedProfile> {
  const fallback: ExtractedProfile = {
    email: '', name: '', skills: [], seniority: 'Mid-level',
    industry: 'Technology', experience: [], education: [],
  }

  if (!DEEPSEEK_API_KEY) {
    aiLogger.warn('DeepSeek not configured, returning empty profile')
    return fallback
  }

  try {
    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MATCHING_MODEL,
        messages: [
          {
            role: 'system',
            content: `You are an expert, highly intelligent CV/resume parser. Your job is to extract structured JSON data from raw text, EVEN IF the text is completely unstructured, lacks standard headers (like "Experience" or "Education"), or is purely narrative.

CRITICAL INSTRUCTIONS:
1. INFER THE STRUCTURE: Read the text chronologically. If you see companies, dates, and roles, piece them together into 'experience' blocks yourself, regardless of formatting.
2. INFER SKILLS: If there is no "Skills" section, read the work summaries and extract all mentioned technologies, tools, and methodologies into the 'skills' array.
3. FIND THE EMAIL: Scan the entire document for an email address.
4. SENIORITY: Deduce seniority based on years of experience and titles (Junior, Mid-level, Senior, Lead, Principal, Executive).

Return a JSON object with EXACTLY these keys:
- email: string — the candidate's primary email address (empty string if not found)
- name: string — the candidate's full name (empty string if not found)
- skills: string[] — technical skills, tools, languages, frameworks (max 20 items. If no skills section exists, extract them from the job descriptions).
- seniority: string — deduced seniority (e.g., Junior, Mid-level, Senior, Lead).
- industry: string — primary industry deduced from context (e.g. "Technology", "Finance", "Healthcare").
- experience: array of up to 5 most recent roles, reconstructed logically from the text:
    { company: string, title: string, start: string, end: string, summary: string }
    Use "Present" for end if current. Keep summary under 100 chars covering core achievements.
- education: array of education entries deduced from context:
    { institution: string, degree: string, year: string }`,
          },
          {
            role: 'user',
            content: `Parse this CV and return the JSON:\n\n${cvText.substring(0, 10000)}`,
          },
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
        max_tokens: 1200,
      }),
    })

    if (!response.ok) {
      const errText = await response.text()
      aiLogger.error({ status: response.status, error: errText }, 'DeepSeek profile extraction API error')
      return fallback
    }

    const data = await response.json()
    const content = data.choices[0]?.message?.content
    if (!content) return fallback

    const parsed = JSON.parse(content)

    const workEntrySchema = z.object({
      company: z.string().default(''),
      title: z.string().default(''),
      start: z.string().default(''),
      end: z.string().default(''),
      summary: z.string().default(''),
    })
    const eduEntrySchema = z.object({
      institution: z.string().default(''),
      degree: z.string().default(''),
      year: z.string().default(''),
    })
    const profileSchema = z.object({
      email: z.string().default(''),
      name: z.string().default(''),
      skills: z.array(z.string()).default([]),
      seniority: z.string().default('Mid-level'),
      industry: z.string().default('Technology'),
      experience: z.array(workEntrySchema).default([]),
      education: z.array(eduEntrySchema).default([]),
    })

    const result = profileSchema.parse(parsed)
    aiLogger.info({
      email: result.email, skillCount: result.skills.length,
      jobs: result.experience.length, seniority: result.seniority,
    }, 'CV profile extracted with DeepSeek')
    return result
  } catch (error) {
    aiLogger.error({ error }, 'DeepSeek profile extraction failed, returning fallback')
    return fallback
  }
}
