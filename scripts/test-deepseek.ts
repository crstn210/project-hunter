#!/usr/bin/env ts-node
import { evaluateJobMatch } from '@/lib/ai/deepseek'
import { aiLogger } from '@/lib/logger'

async function main() {
  aiLogger.info('Testing DeepSeek API with a sample job')
  
  const candidateProfile = {
    cvText: 'Senior Frontend Engineer with 10+ years of React, Next.js, TypeScript. AI-assisted development.',
    skills: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS', 'Node.js'],
    preferences: {
      remoteOnly: true,
      minSalary: 48000,
      locationRestrictions: ['Colombia', 'Remote Worldwide'],
    },
  }
  
  const jobDescription = `Senior Frontend Engineer (React/Next.js)
  
  We are looking for a Senior Frontend Engineer with deep experience in React, Next.js, and TypeScript. You'll build our customer‑facing dashboard and collaborate with AI engineers.
  
  Requirements:
  - 5+ years of experience with React and TypeScript
  - Strong knowledge of Next.js and modern frontend tooling
  - Experience with AI/ML integration is a plus
  - Excellent communication skills
  
  Tech Stack: React, Next.js, TypeScript, Tailwind CSS, Prisma, PostgreSQL, AWS.
  
  Location: Remote Worldwide
  Salary: $120,000‑$150,000 per year`
  
  try {
    const result = await evaluateJobMatch(jobDescription, candidateProfile)
    console.log('DeepSeek evaluation result:', JSON.stringify(result, null, 2))
  } catch (error) {
    console.error('DeepSeek test failed:', error)
  }
}

main().catch(console.error)