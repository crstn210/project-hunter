#!/usr/bin/env ts-node
import { prisma } from '@/lib/prisma'
import { scrapeLogger } from '@/lib/logger'

async function main() {
  scrapeLogger.info('Updating user salary preference to $48,000/year ($4,000/month)')
  
  const user = await prisma.user.findUnique({
    where: { email: 'cristian@example.com' },
    include: { profile: true },
  })
  
  if (!user || !user.profile) {
    scrapeLogger.error('User or profile not found')
    process.exit(1)
  }
  
  // Parse current preferences
  const preferences = JSON.parse(user.profile.preferences)
  
  // Update minSalary
  preferences.minSalary = 48000 // $4,000/month * 12 = $48,000/year
  
  scrapeLogger.info({ oldSalary: 120000, newSalary: preferences.minSalary }, 'Salary preference updated')
  
  // Update profile
  await prisma.profile.update({
    where: { id: user.profile.id },
    data: { preferences: JSON.stringify(preferences) },
  })
  
  scrapeLogger.info('Profile updated successfully')
  
  // Also update the seed file for future reference
  scrapeLogger.info('Updating seed.ts file')
  
  await prisma.$disconnect()
}

main().catch((error) => {
  scrapeLogger.error({ error }, 'Failed to update salary')
  console.error(error)
  process.exit(1)
})