import { notificationLogger } from '@/lib/logger'

const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL

export interface NotificationPayload {
  title: string
  description: string
  color?: number // 0xRRGGBB
  fields?: { name: string; value: string; inline?: boolean }[]
  timestamp?: string
}

export async function sendDiscordNotification(payload: NotificationPayload) {
  if (!DISCORD_WEBHOOK_URL) {
    notificationLogger.warn('DISCORD_WEBHOOK_URL not set, skipping Discord notification')
    return false
  }

  try {
    const embed = {
      title: payload.title,
      description: payload.description,
      color: payload.color || 0x00FF00, // Green default
      fields: payload.fields || [],
      timestamp: payload.timestamp || new Date().toISOString(),
    }

    const response = await fetch(DISCORD_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        embeds: [embed],
        username: 'Project Hunter 🤖',
        avatar_url: 'https://avatars.githubusercontent.com/u/124091983?s=200&v=4',
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      notificationLogger.error({ status: response.status, error: errorText }, 'Discord webhook failed')
      return false
    }

    notificationLogger.info({ title: payload.title }, 'Discord notification sent')
    return true
  } catch (error) {
    notificationLogger.error({ error }, 'Failed to send Discord notification')
    return false
  }
}

export async function notifyNewMatches(count: number, jobs: Array<{ title: string; company: string; score: number }>) {
  const fields = jobs.slice(0, 5).map(job => ({
    name: `${job.company} – ${job.score}/100`,
    value: job.title,
    inline: false,
  }))

  if (jobs.length > 5) {
    fields.push({
      name: 'And more...',
      value: `${jobs.length - 5} additional matches`,
      inline: false,
    })
  }

  return sendDiscordNotification({
    title: '🎯 New Job Matches Found!',
    description: `Found **${count}** new jobs that match your profile.`,
    color: 0x3B82F6, // Blue
    fields,
  })
}

export async function notifyScrapingComplete(source: string, saved: number, filtered: number, total: number) {
  return sendDiscordNotification({
    title: '📊 Scraping Completed',
    description: `**${source}** scraping finished.`,
    color: 0x10B981, // Emerald
    fields: [
      { name: 'Jobs Found', value: total.toString(), inline: true },
      { name: 'Passed Filter', value: saved.toString(), inline: true },
      { name: 'Filtered Out', value: filtered.toString(), inline: true },
    ],
  })
}

export async function notifyPipelineError(error: string, context?: Record<string, any>) {
  return sendDiscordNotification({
    title: '🚨 Pipeline Error',
    description: `An error occurred in the job search pipeline:\n\`\`\`${error.substring(0, 1000)}\`\`\``,
    color: 0xEF4444, // Red
    fields: context ? Object.entries(context).map(([k, v]) => ({ name: k, value: String(v), inline: true })) : [],
  })
}