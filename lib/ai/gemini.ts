import { GoogleGenerativeAI, GenerativeModel, HarmCategory, HarmBlockThreshold } from '@google/generative-ai'
import { aiLogger } from '@/lib/logger'
import { z } from 'zod'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY
const MATCHING_MODEL = process.env.GEMINI_MODEL_MATCHING || 'gemini-1.5-flash'
const GENERATION_MODEL = process.env.GEMINI_MODEL_GENERATION || 'gemini-1.5-pro'

const isValidApiKey = GEMINI_API_KEY && GEMINI_API_KEY !== 'dummy' && GEMINI_API_KEY.length > 30

if (!isValidApiKey) {
  console.warn('⚠️ GEMINI_API_KEY not set or invalid. AI features will use mock responses.')
}

const genAI = isValidApiKey ? new GoogleGenerativeAI(GEMINI_API_KEY!) : null

// Safety settings
const SAFETY_SETTINGS = [
  {
    category: HarmCategory.HARM_CATEGORY_HARASSMENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_HATE_SPEECH,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
  {
    category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
    threshold: HarmBlockThreshold.BLOCK_MEDIUM_AND_ABOVE,
  },
]

/**
 * Get a model instance for matching (cheaper) or generation (better)
 */
function getModel(forGeneration: boolean = false): GenerativeModel | null {
  if (!genAI) return null
  const modelName = forGeneration ? GENERATION_MODEL : MATCHING_MODEL
  return genAI.getGenerativeModel({
    model: modelName,
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: forGeneration ? 0.7 : 0.2,
      topP: 0.8,
      topK: 40,
      maxOutputTokens: forGeneration ? 1024 : 512,
    },
  })
}

/**
 * Structured output schema for job matching
 */
export const MatchResultSchema = z.object({
  isMatch: z.boolean(),
  score: z.number().min(0).max(100),
  reasoning: z.string(),
  missingSkills: z.array(z.string()),
})

export type MatchResult = z.infer<typeof MatchResultSchema>

/**
 * Structured output schema for CV extraction
 */
export const ExtractedProfileSchema = z.object({
  skills: z.array(z.string()),
  seniority: z.string(),
  industry: z.string(),
})

export type ExtractedProfile = z.infer<typeof ExtractedProfileSchema>

/**
 * Evaluate a job description against a candidate profile
 */
export async function evaluateJobMatch(
  jobDescription: string,
  candidateProfile: {
    cvText: string
    skills: string[]
    preferences: any
  }
): Promise<MatchResult> {
  if (!genAI) {
    aiLogger.warn('Gemini API not configured, returning smart mock result')
    // Smart mock: check if job description contains relevant keywords
    const descLower = jobDescription.toLowerCase()
    const hasReact = descLower.includes('react') || descLower.includes('frontend') || descLower.includes('next.js')
    const hasSenior = descLower.includes('senior') || descLower.includes('lead') || descLower.includes('architect')
    const isRemote = descLower.includes('remote') || descLower.includes('anywhere') || descLower.includes('distributed')
    const isSoftware = descLower.includes('software') || descLower.includes('engineer') || descLower.includes('developer')
    const isFrontend = descLower.includes('frontend') || descLower.includes('front-end') || descLower.includes('react')

    let score = 30
    let reasoning = 'AI not configured; mock evaluation'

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

    const missingSkills = score < 80 ? ['AI evaluation not available'] : []

    return {
      isMatch: score >= 80,
      score,
      reasoning,
      missingSkills,
    }
  }

  const model = getModel(false)
  if (!model) throw new Error('Failed to initialize Gemini model')

  const systemPrompt = `You are an expert job matching assistant. Evaluate the job description against the candidate's profile and preferences.

CANDIDATE PROFILE:
CV: ${candidateProfile.cvText}
SKILLS: ${candidateProfile.skills.join(', ')}
PREFERENCES: ${JSON.stringify(candidateProfile.preferences, null, 2)}

RULES:
1. Score 0‑100 based on fit (skills, experience, preferences).
2. If score >= 70, isMatch = true.
3. Be strict: reject if missing key required skills.
4. Consider preferences (remote, location, industry, salary).
5. List missing skills (if any).

Respond ONLY with valid JSON matching this schema:
{
  "isMatch": boolean,
  "score": number (0‑100),
  "reasoning": string (detailed explanation),
  "missingSkills": string[]
}`

  try {
    const prompt = `${systemPrompt}\n\nJOB DESCRIPTION:\n${jobDescription}`
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()

    // Extract JSON from response (handle possible markdown code blocks)
    const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/) || text.match(/{[\s\S]*}/)
    const jsonText = jsonMatch ? jsonMatch[1] || jsonMatch[0] : text

    const parsed = JSON.parse(jsonText)
    const validated = MatchResultSchema.parse(parsed)

    aiLogger.info({ score: validated.score, isMatch: validated.isMatch }, 'Job match evaluated')
    return validated
  } catch (error) {
    aiLogger.error({ error }, 'Failed to evaluate job match')
    throw new Error(`AI evaluation failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * Generate a cover letter for a matched job
 */
export async function generateCoverLetter(
  jobDescription: string,
  candidateProfile: {
    cvText: string
    skills: string[]
  },
  matchResult: MatchResult
): Promise<string> {
  if (!genAI) {
    return `[AI not configured] Cover letter for job requiring: ${jobDescription.substring(0, 100)}...`
  }

  const model = getModel(true)
  if (!model) throw new Error('Failed to initialize Gemini model for generation')

  const prompt = `Write a persuasive, professional cover letter for this job.

JOB DESCRIPTION:
${jobDescription}

CANDIDATE PROFILE:
${candidateProfile.cvText}

SKILLS: ${candidateProfile.skills.join(', ')}

MATCH ANALYSIS:
Score: ${matchResult.score}/100
Reasoning: ${matchResult.reasoning}
Missing skills: ${matchResult.missingSkills.length > 0 ? matchResult.missingSkills.join(', ') : 'None'}

INSTRUCTIONS:
- Max 3 paragraphs.
- Highlight relevant experience from profile.
- Address any missing skills positively (e.g., "eager to learn").
- Professional tone, not generic.
- Include a call to action.
- Do not include placeholders like [Your Name].`

  try {
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()
    aiLogger.info('Cover letter generated')
    return text.trim()
  } catch (error) {
    aiLogger.error({ error }, 'Failed to generate cover letter')
    throw new Error(`Cover letter generation failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * Generate a cold email/LinkedIn message
 */
export async function generateColdEmail(
  jobDescription: string,
  candidateProfile: {
    cvText: string
    skills: string[]
  },
  channel: 'email' | 'linkedin' = 'email'
): Promise<string> {
  if (!genAI) {
    return `[AI not configured] ${channel === 'email' ? 'Email' : 'LinkedIn message'} for job.`
  }

  const model = getModel(true)
  if (!model) throw new Error('Failed to initialize Gemini model for generation')

  const prompt = `Write a short, personalized ${channel === 'email' ? 'cold email' : 'LinkedIn message'} to a hiring manager or CTO.

JOB DESCRIPTION:
${jobDescription}

CANDIDATE PROFILE:
${candidateProfile.cvText}

SKILLS: ${candidateProfile.skills.join(', ')}

INSTRUCTIONS:
- Max 100 words.
- Direct, respectful, not spammy.
- Mention 1‑2 specific skills that match the job.
- Include a call to action (e.g., "Would you be open to a brief chat?").
- For LinkedIn: more casual but professional.
- Do not include placeholders like [Company Name].`

  try {
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()
    aiLogger.info({ channel }, 'Cold message generated')
    return text.trim()
  } catch (error) {
    aiLogger.error({ error, channel }, 'Failed to generate cold message')
    throw new Error(`Cold message generation failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

/**
 * Parse raw CV text into a structured profile using Gemini JSON mode
 */
export async function extractProfileFromCV(cvText: string): Promise<ExtractedProfile> {
  if (!genAI) {
    aiLogger.warn('Gemini API not configured. Returning empty mockup profile.')
    return {
      skills: ["JavaScript", "React"],
      seniority: "Mid-level",
      industry: "Technology"
    }
  }

  // Use the matching model (faster)
  const model = genAI.getGenerativeModel({
    model: Object.keys(process.env).includes('GEMINI_MODEL_MATCHING') ? process.env.GEMINI_MODEL_MATCHING! : 'gemini-1.5-flash',
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: 0.1,
      responseMimeType: "application/json",
    }
  })

  const systemPrompt = `You are an expert technical recruiter and AI parser. Analyze the following resume/CV text and extract the candidate's skills, seniority level, and primary industry. Return exactly a JSON object matching this schema:
{
  "skills": ["skill1", "skill2"],
  "seniority": "string (e.g. Junior, Mid-Level, Senior, Lead, Executive)",
  "industry": "string (e.g. Software Engineering, Healthcare, Finance, Design)"
}`

  try {
    const prompt = `${systemPrompt}\n\nRESUME TEXT:\n${cvText}`
    const result = await model.generateContent(prompt)
    const response = await result.response
    const text = response.text()

    // Extract JSON from response (handle possible markdown code blocks)
    const jsonMatch = text.match(/```json\n?([\s\S]*?)\n?```/) || text.match(/{[\s\S]*}/)
    const jsonText = jsonMatch ? jsonMatch[1] || jsonMatch[0] : text

    const parsed = JSON.parse(jsonText)
    const validated = ExtractedProfileSchema.parse(parsed)

    aiLogger.info({ seniority: validated.seniority, industry: validated.industry, skillsCount: validated.skills.length }, 'CV profile extracted successfully')
    return validated
  } catch (error) {
    aiLogger.error({ error }, 'Failed to extract profile from CV')
    throw new Error(`Profile extraction failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}