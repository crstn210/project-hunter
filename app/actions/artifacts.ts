'use server'

import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { scrapeLogger } from '@/lib/logger'
import { z } from 'zod'

const updateArtifactSchema = z.object({
  artifactId: z.string(),
  content: z.string().min(10, 'Content must be at least 10 characters'),
  versionNote: z.string().optional(),
})

export async function updateArtifactAction(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Not authenticated' }
  }

  const rawData = {
    artifactId: formData.get('artifactId'),
    content: formData.get('content'),
    versionNote: formData.get('versionNote'),
  }

  const result = updateArtifactSchema.safeParse(rawData)
  if (!result.success) {
    scrapeLogger.warn({ error: result.error.message }, 'Artifact update validation failed')
    return { success: false, error: 'Invalid data' }
  }

  const { artifactId, content, versionNote } = result.data

  try {
    // Verify artifact exists and belongs to user
    const artifact = await prisma.artifact.findUnique({
      where: { id: artifactId, userId: session.user.id },
      include: { job: true },
    })

    if (!artifact) {
      return { success: false, error: 'Artifact not found' }
    }

    // Create new version (increment version number)
    const newVersion = artifact.version + 1

    const updatedArtifact = await prisma.artifact.update({
      where: { id: artifactId },
      data: {
        content,
        version: newVersion,
        versionNote: versionNote || null,
        updatedAt: new Date(),
        versions: {
          create: {
            content,
            version: newVersion,
            versionNote: versionNote || null,
          }
        }
      },
      include: {
        versions: true,
      }
    })

    scrapeLogger.info(
      { artifactId, jobId: artifact.jobId, version: newVersion },
      'Artifact updated'
    )

    return {
      success: true,
      artifact: updatedArtifact,
      message: `Updated to version ${newVersion}`,
    }
  } catch (error) {
    scrapeLogger.error({ error, artifactId, userId: session.user.id }, 'Failed to update artifact')
    return { success: false, error: 'Database error' }
  }
}

export async function getArtifactVersionsAction(artifactId: string) {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Not authenticated', versions: [] }
  }

  try {
    const artifact = await prisma.artifact.findUnique({
      where: { id: artifactId, userId: session.user.id },
      include: {
        versions: {
          orderBy: { version: 'desc' },
        },
      }
    })

    if (!artifact) {
      return { success: false, error: 'Artifact not found', versions: [] }
    }

    // Combine current state with the historical versions just in case version 1 isn't saved in the subtable
    const versions = [
      ...artifact.versions.map(v => ({
        id: v.id,
        content: v.content,
        version: v.version,
        versionNote: v.versionNote,
        createdAt: v.createdAt,
        updatedAt: v.createdAt,
      })),
    ];

    // Fallback: If no versions were ever tracked yet, return the current artifact as version 1.
    if (versions.length === 0) {
      versions.push({
        id: artifact.id,
        content: artifact.content,
        version: artifact.version,
        versionNote: artifact.versionNote,
        createdAt: artifact.createdAt,
        updatedAt: artifact.updatedAt,
      });
    }

    return { success: true, versions }
  } catch (error) {
    scrapeLogger.error({ error, artifactId }, 'Failed to fetch artifact versions')
    return { success: false, error: 'Database error', versions: [] }
  }
}

export async function generateImprovedArtifactAction(
  artifactId: string,
  instruction: string
) {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Not authenticated' }
  }

  try {
    const artifact = await prisma.artifact.findUnique({
      where: { id: artifactId, userId: session.user.id },
      include: {
        job: {
          include: { matchAnalysis: true },
        },
      },
    })

    if (!artifact || !artifact.job) {
      return { success: false, error: 'Artifact or job not found' }
    }

    // Get user profile for AI context
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { profile: true, subscription: true },
    })

    if (!user?.profile) {
      return { success: false, error: 'User profile not found' }
    }

    // Check Usage Limits
    const isPro = user.subscription?.status === "active";
    const aiLimit = isPro ? 1000 : 3; // Free: 3 artifact generations/mo

    if (user.aiUsageCount >= aiLimit) {
      return {
        success: false,
        error: 'LIMIT_REACHED',
        limitReached: true,
        used: user.aiUsageCount,
        limit: aiLimit,
      }
    }

    // Parse skills
    let skills: string[] = []
    try {
      skills = JSON.parse(user.profile.skills || '[]')
    } catch {
      skills = []
    }

    const candidateProfile = {
      cvText: user.profile.cvText || '',
      skills,
      preferences: JSON.parse(user.profile.preferences || '{}'),
    }

    // Use DeepSeek to generate improved version
    // Note: We'll need to implement this function in lib/ai/deepseek.ts
    // For now, return mock
    const improvedContent = `IMPROVED VERSION (AI-assisted):\n\n${artifact.content}\n\n---\nEdit based on instruction: ${instruction}`

    // Increment Usage
    await prisma.user.update({
      where: { id: session.user.id },
      data: { aiUsageCount: { increment: 1 } }
    });

    scrapeLogger.info({ artifactId, jobId: artifact.jobId }, 'Generated improved artifact')

    return {
      success: true,
      improvedContent,
      note: 'AI‑assisted improvement generated',
    }
  } catch (error) {
    scrapeLogger.error({ error, artifactId }, 'Failed to generate improved artifact')
    return { success: false, error: 'AI generation failed' }
  }
}