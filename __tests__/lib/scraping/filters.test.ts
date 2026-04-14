import { describe, it, expect } from 'vitest';
import { preFilterJob, CandidatePreferences, JobRaw } from '@/lib/scraping/filters';

describe('Job Filters Pre-LLM Engine', () => {

    const basePreferences: CandidatePreferences = {
        locationRestrictions: [],
        minSalary: 0,
        industries: [],
        blacklistedCompanies: [],
        preferredKeywords: [],
        rejectedKeywords: []
    };

    const baseJob: JobRaw = {
        title: 'Software Engineer',
        company: 'TechCorp',
        location: 'Remote',
        salaryRange: '$100,000 - $150,000',
        description: 'We are looking for a great developer to join our team.',
        source: 'test',
        url: 'http://test.com'
    };

    it('should pass a job that meets all basic criteria', () => {
        const result = preFilterJob(baseJob, basePreferences);
        expect(result.passed).toBe(true);
    });

    it('should reject a job from a blacklisted company', () => {
        const prefs = { ...basePreferences, blacklistedCompanies: ['TechCorp'] };
        const result = preFilterJob(baseJob, prefs);

        expect(result.passed).toBe(false);
        if (!result.passed) {
            expect(result.reason).toBe('COMPANY');
        }
    });

    it('should correctly filter work models (remote only)', () => {
        const prefs = { ...basePreferences, workModel: 'remote' };

        // Remote job should pass
        expect(preFilterJob(baseJob, prefs).passed).toBe(true);

        // Onsite job should fail
        const onsiteJob = { ...baseJob, location: 'New York, NY (Onsite)' };
        const result = preFilterJob(onsiteJob, prefs);
        expect(result.passed).toBe(false);
        if (!result.passed) expect(result.reason).toBe('WORK_MODEL');
    });

    it('should restrict by specific geographic locations', () => {
        const prefs = { ...basePreferences, locationRestrictions: ['Europe', 'Hybrid Local'] as any };

        // Europe job passes
        const euroJob = { ...baseJob, location: 'London, Europe' };
        expect(preFilterJob(euroJob, prefs).passed).toBe(true);

        // US job fails
        const usJob = { ...baseJob, location: 'US Only' };
        const usResult = preFilterJob(usJob, prefs);
        expect(usResult.passed).toBe(false);
        if (!usResult.passed) expect(usResult.reason).toBe('LOCATION');
    });

    it('should correctly parse salary ranges and enforce minimums', () => {
        const prefs = { ...basePreferences, minSalary: 120000 };

        // $150k passes
        const highPayingJob = { ...baseJob, salaryRange: '$150k - $200k' };
        expect(preFilterJob(highPayingJob, prefs).passed).toBe(true);

        // $80k fails
        const lowPayingJob = { ...baseJob, salaryRange: '$80,000 - $100,000' };
        const result = preFilterJob(lowPayingJob, prefs);
        expect(result.passed).toBe(false);
        if (!result.passed) expect(result.reason).toBe('SALARY');

        // Monthly salary calculations test -> $5000/mo * 12 = $60k (Should fail 120k min)
        const monthlyJob = { ...baseJob, salaryRange: '$5,000/month' };
        expect(preFilterJob(monthlyJob, prefs).passed).toBe(false);
    });

    it('should enforce required keywords', () => {
        const prefs = { ...basePreferences, preferredKeywords: ['React', 'TypeScript'] };

        // Missing keywords
        const missingJob = { ...baseJob, description: 'We use Vue and Python here.' };
        const result = preFilterJob(missingJob, prefs);
        expect(result.passed).toBe(false);
        if (!result.passed) expect(result.reason).toBe('KEYWORD');

        // Has keywords
        const matchingJob = { ...baseJob, description: 'You will work with React and Node.' };
        expect(preFilterJob(matchingJob, prefs).passed).toBe(true);
    });

    it('should enforce rejected keywords', () => {
        const prefs = { ...basePreferences, rejectedKeywords: ['Crypto', 'Web3'] };

        const cryptoJob = { ...baseJob, description: 'Join our exciting Web3 startup.' };
        const result = preFilterJob(cryptoJob, prefs);

        expect(result.passed).toBe(false);
        if (!result.passed) expect(result.reason).toBe('KEYWORD');
    });
});
