import pino from 'pino'

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport: process.env.NODE_ENV === 'development'
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          ignore: 'pid,hostname',
          translateTime: 'SYS:standard'
        }
      }
    : undefined,
  redact: {
    paths: [
      'password',
      'hashedPassword',
      'cvText',
      'salaryRange',
      'email',
      '*.password',
      '*.hashedPassword',
      '*.cvText',
      '*.salaryRange',
      '*.email'
    ],
    censor: '[REDACTED]'
  }
})

// Child loggers for different modules
export const scrapeLogger = logger.child({ module: 'scraping' })
export const aiLogger = logger.child({ module: 'ai' })
export const authLogger = logger.child({ module: 'auth' })
export const jobLogger = logger.child({ module: 'jobs' })
export const notificationLogger = logger.child({ module: 'notifications' })

export default logger