import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

const hasRedis =
    !!process.env.UPSTASH_REDIS_REST_URL &&
    !!process.env.UPSTASH_REDIS_REST_TOKEN;

// When Redis is configured, use a real sliding-window rate limiter.
// Otherwise, return a no-op that always allows — the app still has
// Turnstile (soft) + server-side validation as abuse protection.
const realLimiter = hasRedis
    ? new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.slidingWindow(5, "1 h"),
        analytics: true,
        prefix: "@upstash/ratelimit/cv-onboarding",
    })
    : null;

export const cvRateLimiter = {
    limit: async (_identifier: string): Promise<{ success: boolean }> => {
        if (!realLimiter) return { success: true };
        return realLimiter.limit(_identifier);
    },
};

const scrapeLimiter = hasRedis
    ? new Ratelimit({
        redis: Redis.fromEnv(),
        limiter: Ratelimit.slidingWindow(1, "24 h"),
        analytics: true,
        prefix: "@upstash/ratelimit/manual-scrape",
    })
    : null;

export const manualScrapeRateLimiter = {
    limit: async (_identifier: string): Promise<{ success: boolean }> => {
        if (!scrapeLimiter) return { success: true };
        return scrapeLimiter.limit(_identifier);
    },
};
