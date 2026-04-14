import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// We have to mock the env vars BEFORE importing the module
vi.mock('@upstash/redis', () => ({
    Redis: {
        fromEnv: vi.fn().mockReturnValue({}),
    },
}));

vi.mock('@upstash/ratelimit', () => {
    return {
        Ratelimit: vi.fn().mockImplementation(() => ({
            limit: vi.fn().mockResolvedValue({ success: true, pending: Promise.resolve() }),
        })),
    };
});

describe('Rate Limiters', () => {
    beforeEach(() => {
        vi.resetModules();
    });

    it('should return success: true when there is NO Redis config (fallback mode)', async () => {
        // Ensure no Redis env vars are set
        delete process.env.UPSTASH_REDIS_REST_URL;
        delete process.env.UPSTASH_REDIS_REST_TOKEN;

        const { cvRateLimiter, manualScrapeRateLimiter } = await import('@/lib/ratelimit');

        const cvResult = await cvRateLimiter.limit('ip-123');
        expect(cvResult.success).toBe(true);

        const scrapeResult = await manualScrapeRateLimiter.limit('ip-456');
        expect(scrapeResult.success).toBe(true);
    });
});
