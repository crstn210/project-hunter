'use server'

import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { scrapeLogger } from '@/lib/logger'
import { z } from 'zod'

const applySchema = z.object({
  jobId: z.string(),
  channel: z.enum(['WEBSITE', 'EMAIL', 'LINKEDIN', 'OTHER']),
  notes: z.string().optional(),
})

export async function applyToJobAction(formData: FormData) {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Not authenticated' }
  }

  const rawData = {
    jobId: formData.get('jobId'),
    channel: formData.get('channel'),
    notes: formData.get('notes'),
  }

  const result = applySchema.safeParse(rawData)
  if (!result.success) {
    scrapeLogger.warn({ error: result.error.message }, 'Apply validation failed')
    return { success: false, error: 'Invalid data' }
  }

  const { jobId, channel, notes } = result.data

  try {
    // Load user with subscription for tier check
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      include: { subscription: true },
    })
    if (!user) return { success: false, error: 'User not found' }

    const isPro = user.subscription?.status === 'active'
    const FREE_APPLICATION_LIMIT = 5

    if (!isPro) {
      // Reset counter if a new month has started
      const now = new Date()
      const needsReset = !user.applicationsResetAt || user.applicationsResetAt < now
      if (needsReset) {
        await prisma.user.update({
          where: { id: session.user.id },
          data: {
            applicationsThisMonth: 0,
            applicationsResetAt: new Date(now.getFullYear(), now.getMonth() + 1, 1), // First of next month
          },
        })
        user.applicationsThisMonth = 0
      }

      if (user.applicationsThisMonth >= FREE_APPLICATION_LIMIT) {
        return {
          success: false,
          error: 'LIMIT_REACHED',
          limitReached: true,
          used: user.applicationsThisMonth,
          limit: FREE_APPLICATION_LIMIT,
        }
      }
    }
    // Verify job exists and belongs to user
    const job = await prisma.job.findUnique({
      where: { id: jobId, userId: session.user.id },
    })

    if (!job) {
      return { success: false, error: 'Job not found' }
    }

    // Create application
    const application = await prisma.application.create({
      data: {
        jobId,
        channel,
        notes: notes || null,
        status: 'APPLIED',
        appliedAt: new Date(),
        userId: session.user.id,
      },
    })

    // Update job status to APPLIED (optional)
    await prisma.job.update({
      where: { id: jobId },
      data: { status: 'APPLIED' },
    })

    scrapeLogger.info({ applicationId: application.id, jobId, channel }, 'Application created')

    // Increment free-tier application counter
    if (!isPro) {
      await prisma.user.update({
        where: { id: session.user.id },
        data: { applicationsThisMonth: { increment: 1 } },
      })
    }

    return { success: true, applicationId: application.id }
  } catch (error) {
    scrapeLogger.error({ error, jobId, userId: session.user.id }, 'Failed to create application')
    return { success: false, error: 'Database error' }
  }
}

export async function getApplicationsAction() {
  const session = await auth()
  if (!session?.user?.id) {
    return { success: false, error: 'Not authenticated', applications: [] }
  }

  try {
    const applications = await prisma.application.findMany({
      where: { userId: session.user.id },
      include: {
        job: {
          include: {
            matchAnalysis: true,
          },
        },
      },
      orderBy: { appliedAt: 'desc' },
    })

    return { success: true, applications }
  } catch (error) {
    scrapeLogger.error({ error, userId: session.user.id }, 'Failed to fetch applications')
    return { success: false, error: 'Database error', applications: [] }
  }
}