import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function POST(request: NextRequest) {
  try {
    const { titles } = await request.json()

    // For the teaser, we'll try to find jobs in the DB that roughly match the titles.
    // If no specific match, we'll just return 3 recent jobs as a fallback.
    let jobs = []

    if (titles && titles.length > 0) {
      // Build a simple OR query for titles
      const OR = titles.map((title: string) => ({
        title: {
          contains: title.split(' ')[0], // simple partial match (e.g. 'Senior Frontend' -> 'Senior')
          mode: 'insensitive',
        }
      }))

      jobs = await prisma.job.findMany({
        where: { OR },
        select: {
          id: true,
          title: true,
          company: true,
          location: true,
          source: true,
        },
        take: 3,
        orderBy: {
          createdAt: 'desc'
        }
      })
    }

    // Fallback if no specific matches found
    if (jobs.length === 0) {
      jobs = await prisma.job.findMany({
        select: {
          id: true,
          title: true,
          company: true,
          location: true,
          source: true,
        },
        take: 3,
        orderBy: {
          createdAt: 'desc'
        }
      })
    }

    return NextResponse.json({ jobs })
  } catch (error) {
    console.error('[Teaser] Error fetching teaser jobs:', error)
    return NextResponse.json({ error: 'Failed to fetch teaser jobs' }, { status: 500 })
  }
}
