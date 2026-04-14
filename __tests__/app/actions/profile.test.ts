import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as profileActions from '@/app/actions/profile';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';
import { cvRateLimiter } from '@/lib/ratelimit';
import { extractProfileFromCV } from '@/lib/ai/deepseek';

// Mock dependencies
vi.mock('@/lib/prisma', () => ({
    prisma: {
        profile: {
            findUnique: vi.fn(),
            upsert: vi.fn(),
        },
    },
}));

vi.mock('@/lib/auth', () => ({
    auth: vi.fn(),
}));

vi.mock('@/lib/ratelimit', () => ({
    cvRateLimiter: {
        limit: vi.fn().mockResolvedValue({ success: true }),
    },
}));

vi.mock('@/lib/ai/deepseek', () => ({
    extractProfileFromCV: vi.fn(),
}));

vi.mock('next/cache', () => ({
    revalidatePath: vi.fn(),
}));

vi.mock('next/headers', () => ({
    headers: vi.fn().mockResolvedValue({
        get: vi.fn().mockReturnValue('127.0.0.1'),
    }),
}));

describe('Profile CV Actions', () => {
    let mockFile: File;

    beforeEach(() => {
        vi.clearAllMocks();

        const fileContent = new Blob(['dummy pdf content'], { type: 'application/pdf' });
        mockFile = new File([fileContent], 'resume.pdf', { type: 'application/pdf' });

        // Polyfill arrayBuffer for Node environment Mock File
        mockFile.arrayBuffer = vi.fn().mockResolvedValue(new ArrayBuffer(10));
    });

    describe('updateProfileCvAction', () => {
        it('should return error if unauthorized', async () => {
            vi.mocked(auth).mockResolvedValueOnce(null);
            const formData = new FormData();
            formData.append('cv', mockFile);

            const result = await profileActions.updateProfileCvAction(formData);
            expect(result.success).toBe(false);
            expect(result.error).toBe("Unauthorized");
        });

        it('should return error if no CV is provided', async () => {
            vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'user_1' } } as any);
            const formData = new FormData();

            const result = await profileActions.updateProfileCvAction(formData);
            expect(result.success).toBe(false);
            expect(result.error).toBe("No CV file provided.");
        });

        it('should return error if the file is neither PDF nor DOCX', async () => {
            vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'user_1' } } as any);

            const txtContent = new Blob(['hello'], { type: 'text/plain' });
            const txtFile = new File([txtContent], 'resume.txt', { type: 'text/plain' });

            const formData = new FormData();
            formData.append('cv', txtFile);

            const result = await profileActions.updateProfileCvAction(formData);
            expect(result.success).toBe(false);
            expect(result.error).toContain("Please upload a PDF or Word document");
        });

        it('should return rate limit error if too many requests', async () => {
            vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'user_1' } } as any);
            vi.mocked(cvRateLimiter.limit).mockResolvedValueOnce({ success: false } as any);

            const formData = new FormData();
            formData.append('cv', mockFile);

            const result = await profileActions.updateProfileCvAction(formData);
            expect(result.success).toBe(false);
            expect(result.error).toContain("Too many requests");
        });
    });
});
