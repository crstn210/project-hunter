import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const startTime = Date.now()
  
  try {
    // Check database connectivity
    const dbCheckStart = Date.now()
    const userCount = await prisma.user.count()
    const dbCheckEnd = Date.now()
    
    // Check environment variables (without exposing secrets)
    const envVars = {
      AUTH_SECRET: process.env.AUTH_SECRET ? '✅ Set' : '❌ Missing',
      NEXTAUTH_URL: process.env.NEXTAUTH_URL || '❌ Missing',
      DATABASE_URL: process.env.DATABASE_URL ? '✅ Set' : '❌ Missing',
      DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY ? '✅ Set' : '❌ Missing',
      DISCORD_WEBHOOK_URL: process.env.DISCORD_WEBHOOK_URL ? '✅ Set' : '❌ Missing',
      INDEED_PUBLISHER_ID: process.env.INDEED_PUBLISHER_ID ? '✅ Set' : '❌ Not set',
      NODE_ENV: process.env.NODE_ENV,
      VERCEL: process.env.VERCEL ? '✅ Yes' : '❌ No',
    }
    
    // Get some basic stats
    const [jobs, profiles, applications] = await Promise.all([
      prisma.job.count(),
      prisma.profile.count(),
      prisma.application.count(),
    ])
    
    const response = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      responseTime: Date.now() - startTime,
      checks: {
        database: {
          status: 'healthy',
          responseTime: dbCheckEnd - dbCheckStart,
          userCount,
          jobs,
          profiles,
          applications,
        },
        environment: envVars,
        system: {
          memory: process.memoryUsage(),
          uptime: process.uptime(),
        },
      },
    }
    
    return NextResponse.json(response)
  } catch (error) {
    console.error('Health check failed:', error)
    
    return NextResponse.json(
      {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error instanceof Error ? error.message : 'Unknown error',
        stack: process.env.NODE_ENV === 'development' ? (error as Error).stack : undefined,
      },
      { status: 503 }
    )
  }
}