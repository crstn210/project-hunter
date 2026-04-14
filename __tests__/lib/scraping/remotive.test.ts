import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as remotiveModule from '@/lib/scraping/remotive';
import { prisma } from '@/lib/prisma';

// Mock the dependencies
vi.mock('@/lib/prisma', () => ({
    prisma: {
        job: {
            findUnique: vi.fn(),
            create: vi.fn(),
        },
    },
}));

vi.mock('@/lib/logger', () => ({
    scrapeLogger: {
        info: vi.fn(),
        error: vi.fn(),
        debug: vi.fn(),
    },
}));

const mockRemotiveResponse = {
    jobs: [
        {
            id: 111,
            url: 'https://remotive.com/job/111',
            title: 'Senior Frontend Engineer',
            company_name: 'Tech Inc',
            company_logo: null,
            category: 'software-dev',
            tags: ['react'],
            job_type: 'full_time',
            publication_date: '2026-02-26',
            candidate_required_location: 'Worldwide',
            salary: '$100k',
            description: 'We need a React dev'
        }
    ]
};

describe('Remotive Scraper', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('fetchRemotiveJobs', () => {
        it('should correctly parse the JSON from the Remotive API', async () => {
            global.fetch = vi.fn().mockResolvedValueOnce({
                ok: true,
                json: async () => mockRemotiveResponse
            });

            const jobs = await remotiveModule.fetchRemotiveJobs(1);
            expect(jobs).toHaveLength(1);
            expect(jobs[0].title).toBe('Senior Frontend Engineer');
        });

        it('should throw an error if the API request fails', async () => {
            global.fetch = vi.fn().mockResolvedValueOnce({
                ok: false,
                status: 500,
                statusText: 'Internal Server Error'
            });

            await expect(remotiveModule.fetchRemotiveJobs(1)).rejects.toThrow('Remotive API error');
        });
    });

    describe('scrapeAndFilterRemotiveJobs', () => {
        it('should skip duplicate jobs that already exist in the database', async () => {
            global.fetch = vi.fn().mockResolvedValue({
                ok: true,
                json: async () => mockRemotiveResponse
            });

            // Mock prisma to say the job EXISTS
            vi.mocked(prisma.job.findUnique).mockResolvedValueOnce({ id: 'dummy_id' } as any);

            const result = await remotiveModule.scrapeAndFilterRemotiveJobs('user-1', { minSalary: 0 } as any);

            expect(result.saved).toBe(0);
            expect(result.filtered).toBe(0);
            expect(result.total).toBe(1); // 1 fetched, 0 saved
            expect(prisma.job.create).not.toHaveBeenCalled();
        });

        it('should reject jobs that fail the pre-filter and save them as REJECTED', async () => {
            global.fetch = vi.fn().mockResolvedValue({
                ok: true,
                json: async () => mockRemotiveResponse
            });

            // Setup prisma to say job does not exist
            vi.mocked(prisma.job.findUnique).mockResolvedValueOnce(null);

            // We pass a massive MinSalary so it will be filtered out by "preFilterJob"
            const result = await remotiveModule.scrapeAndFilterRemotiveJobs('user-1', { minSalary: 99999999 } as any);

            expect(result.saved).toBe(0);
            expect(result.filtered).toBe(1);

            // Should have saved the job as "REJECTED"
            expect(prisma.job.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    status: 'REJECTED'
                })
            }));
        });

        it('should pass jobs that meet the pre-filter and save them as PENDING', async () => {
            global.fetch = vi.fn().mockResolvedValue({
                ok: true,
                json: async () => mockRemotiveResponse
            });

            // Job does not exist
            vi.mocked(prisma.job.findUnique).mockResolvedValueOnce(null);

            // Passes the filter
            const result = await remotiveModule.scrapeAndFilterRemotiveJobs('user-1', {
                minSalary: 0,
                locationRestrictions: [],
                blacklistedCompanies: [],
                rejectedKeywords: [],
            } as any);

            expect(result.saved).toBe(1);
            expect(result.filtered).toBe(0);

            // Should have saved as PENDING
            expect(prisma.job.create).toHaveBeenCalledWith(expect.objectContaining({
                data: expect.objectContaining({
                    status: 'PENDING'
                })
            }));
        });
    });
});
