import { describe, it, expect, vi } from 'vitest';
import { validateCvText } from '../magic-onboarding';

// Mock dependencies to prevent Next.js module resolution issues during the pure function test
vi.mock('next/headers', () => ({ headers: vi.fn() }));
vi.mock('next/server', () => ({ NextResponse: {}, NextRequest: {} }));
vi.mock('@/lib/auth', () => ({ signIn: vi.fn(), auth: vi.fn(), handlers: {} }));
vi.mock('@/lib/ratelimit', () => ({ cvRateLimiter: { limit: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ authLogger: { warn: vi.fn(), error: vi.fn() }, systemLogger: { info: vi.fn() } }));
vi.mock('@/lib/prisma', () => ({ prisma: {} }));

describe('Magic Onboarding - validateCvText (LLM Protection)', () => {

    it('rejects completely empty strings', async () => {
        const res = await validateCvText('   ');
        expect(res.success).toBe(false);
        expect(res.error).toContain('too short');
    });

    it('rejects CVs with less than 50 words (Unauth LLM abuse protection)', async () => {
        const shortText = 'This is only a fifteen word document. '.repeat(2); // 30 words
        const res = await validateCvText(shortText);

        expect(res.success).toBe(false);
        expect(res.error).toContain('too short');
    });

    it('rejects CVs with 50+ words but missing standard resume sections', async () => {
        // 60+ words, but just gibberish about a recipe
        const recipeText = 'This is a very long recipe for a cake that contains flour and sugar. '.repeat(10);
        const res = await validateCvText(recipeText);

        expect(res.success).toBe(false);
        expect(res.error).toContain('Unable to detect common resume sections');
    });

    it('approves valid CVs with 50+ words and standard sections', async () => {
        // 60+ words, containing the keyword "experience" and "skills"
        const validText = 'My professional background and extensive industry experience has taught me many valuable skills. I have worked in tech for many years and built several notable projects that scale well to millions of users. '.repeat(5);

        const res = await validateCvText(validText);

        expect(res.success).toBe(true);
        expect(res.error).toBeUndefined();
    });
});
