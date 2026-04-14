import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as applicationActions from '@/app/actions/applications';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

vi.mock('@/lib/prisma', () => ({
    prisma: {
        user: {
            findUnique: vi.fn(),
            update: vi.fn(),
        },
        job: {
            findUnique: vi.fn(),
            update: vi.fn(),
        },
        application: {
            create: vi.fn(),
            findMany: vi.fn(),
        },
    },
}));

vi.mock('@/lib/auth', () => ({
    auth: vi.fn(),
}));

vi.mock('@/lib/logger', () => ({
    scrapeLogger: {
        warn: vi.fn(),
        info: vi.fn(),
        error: vi.fn(),
    },
}));

describe('Application Server Actions', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('applyToJobAction', () => {
        it('should return 401 Unauthorized if no active session', async () => {
            vi.mocked(auth).mockResolvedValueOnce(null);

            const formData = new FormData();
            formData.append('jobId', '123');
            formData.append('channel', 'WEBSITE');

            const result = await applicationActions.applyToJobAction(formData);
            expect(result.success).toBe(false);
            expect(result.error).toBe('Not authenticated');
        });

        it('should error on invalid form data (missing job Id)', async () => {
            vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'u1' } } as any);

            const formData = new FormData();
            formData.append('channel', 'WEBSITE');

            const result = await applicationActions.applyToJobAction(formData);
            expect(result.success).toBe(false);
            expect(result.error).toBe('Invalid data');
        });

        it('should enforce the FREE_APPLICATION_LIMIT for non-pro users', async () => {
            vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'u1' } } as any);

            // Mock user hitting limit
            vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
                id: 'u1',
                applicationsThisMonth: 5,
                applicationsResetAt: new Date('2099-01-01'), // Future date, no reset needed
                subscription: null
            } as any);

            const formData = {
                get: (key: string) => {
                    if (key === 'jobId') return '123';
                    if (key === 'channel') return 'WEBSITE';
                    if (key === 'notes') return undefined;
                    return undefined;
                }
            } as unknown as FormData;

            const result = await applicationActions.applyToJobAction(formData);
            console.log('Limit Check Failure:', result)

            expect((result as any).limitReached).toBe(true);
            expect(result.success).toBe(false);
        });

        it('should successfully apply and increment quota for free users', async () => {
            vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'u1' } } as any);

            // Mock free user under limit
            vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
                id: 'u1',
                applicationsThisMonth: 2,
                applicationsResetAt: new Date('2099-01-01'),
                subscription: null
            } as any);

            // Mock job existing
            vi.mocked(prisma.job.findUnique).mockResolvedValueOnce({ id: '123' } as any);

            // Mock application creation
            vi.mocked(prisma.application.create).mockResolvedValueOnce({ id: 'app1' } as any);

            const formData = {
                get: (key: string) => {
                    if (key === 'jobId') return '123';
                    if (key === 'channel') return 'WEBSITE';
                    if (key === 'notes') return undefined; // Should be undefined or string
                    return undefined;
                }
            } as unknown as FormData;

            const result = await applicationActions.applyToJobAction(formData);
            console.log('Success Application Failure:', result)

            expect(result.success).toBe(true);
            expect((result as any).applicationId).toBe('app1');

            // Should update both job status AND user usage quota
            expect(prisma.job.update).toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'APPLIED' } }));
            expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
                data: { applicationsThisMonth: { increment: 1 } }
            }));
        });
    });

    describe('getApplicationsAction', () => {
        it('should fetch the users applications', async () => {
            vi.mocked(auth).mockResolvedValueOnce({ user: { id: 'u1' } } as any);
            vi.mocked(prisma.application.findMany).mockResolvedValueOnce([{ id: 'app1' }] as any);

            const result = await applicationActions.getApplicationsAction();
            expect(result.success).toBe(true);
            expect(result.applications).toHaveLength(1);
        });
    });
});
