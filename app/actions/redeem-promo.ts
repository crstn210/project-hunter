'use server'

import { auth } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { scrapeLogger } from '@/lib/logger'
import { revalidatePath } from 'next/cache'

export async function redeemPromoCodeAction(code: string) {
    const session = await auth()

    if (!session?.user?.id) {
        return { success: false, error: 'Not authenticated' }
    }

    const validPromo = process.env.PROMO_CODE

    if (!validPromo || code.trim() !== validPromo) {
        return { success: false, error: 'Invalid or expired promo code' }
    }

    try {
        const userId = session.user.id

        // Ensure the PRO plan exists
        const planId = 'pro_plan_ls'
        await prisma.plan.upsert({
            where: { id: planId },
            update: {},
            create: {
                id: planId,
                name: 'Pro Plan',
                features: '{}',
            }
        })

        // Grant 30 days of free Pro access
        const startDate = new Date()
        const endDate = new Date()
        endDate.setDate(endDate.getDate() + 30)

        await prisma.$transaction([
            prisma.subscription.upsert({
                where: { userId },
                update: {
                    status: 'active',
                    currentPeriodStart: startDate,
                    currentPeriodEnd: endDate,
                    lemonSqueezyCustomerId: 'promo_customer',
                    lemonSqueezySubscriptionId: `promo_${Date.now()}`,
                },
                create: {
                    userId,
                    planId,
                    status: 'active',
                    currentPeriodStart: startDate,
                    currentPeriodEnd: endDate,
                    lemonSqueezyCustomerId: 'promo_customer',
                    lemonSqueezySubscriptionId: `promo_${Date.now()}`,
                }
            }),
            prisma.user.update({
                where: { id: userId },
                data: { aiUsageCount: 0 } // Reset their AI token usage!
            })
        ])

        scrapeLogger.info({ userId, code }, 'User successfully redeemed promo code')

        // Revalidate dashboard so the UI recognizes the active subscription
        revalidatePath('/dashboard')
        revalidatePath('/dashboard/settings')

        return { success: true, message: 'Promo code applied successfully! 30 days of Pro granted.' }
    } catch (error) {
        scrapeLogger.error({ error, userId: session.user.id }, 'Failed to apply promo code')
        return { success: false, error: 'An unexpected error occurred' }
    }
}
