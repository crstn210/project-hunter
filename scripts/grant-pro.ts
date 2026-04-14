import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
    const args = process.argv.slice(2)
    if (args.length < 2) {
        console.error('Usage: npx ts-node scripts/grant-pro.ts <email> <days>')
        process.exit(1)
    }

    const email = args[0]
    const days = parseInt(args[1], 10)

    if (isNaN(days) || days <= 0) {
        console.error('Error: <days> must be a positive integer.')
        process.exit(1)
    }

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user) {
        console.error(`Error: User with email ${email} not found.`)
        process.exit(1)
    }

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

    const startDate = new Date()
    const endDate = new Date()
    endDate.setDate(endDate.getDate() + days)

    await prisma.subscription.upsert({
        where: { userId: user.id },
        update: {
            status: 'active',
            currentPeriodStart: startDate,
            currentPeriodEnd: endDate,
            lemonSqueezyCustomerId: 'manual_grant',
            lemonSqueezySubscriptionId: `manual_${Date.now()}`,
        },
        create: {
            userId: user.id,
            planId,
            status: 'active',
            currentPeriodStart: startDate,
            currentPeriodEnd: endDate,
            lemonSqueezyCustomerId: 'manual_grant',
            lemonSqueezySubscriptionId: `manual_${Date.now()}`,
        }
    })

    await prisma.user.update({
        where: { id: user.id },
        data: { aiUsageCount: 0 }
    })

    console.log(`Successfully granted ${days} days of Pro access to ${email}.`)
    console.log(`Expiration: ${endDate.toLocaleString()}`)
}

main()
    .catch(e => {
        console.error(e)
        process.exit(1)
    })
    .finally(async () => {
        await prisma.$disconnect()
    })
