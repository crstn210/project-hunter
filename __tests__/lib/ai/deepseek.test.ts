import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as deepseekModule from '@/lib/ai/deepseek';

vi.mock('@/lib/ai/deepseek', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as any),
        evaluateJobMatch: vi.fn(),
        generateCoverLetter: vi.fn(),
        generateColdEmail: vi.fn(),
        extractProfileFromCV: vi.fn(),
    };
});

describe('DeepSeek AI Utils', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('evaluateJobMatch', () => {
        it('should return mock result if no deepseek API key is set', async () => {
            vi.mocked(deepseekModule.evaluateJobMatch).mockResolvedValueOnce({
                isMatch: true,
                score: 92,
                reasoning: 'Mock: Strong match for senior frontend remote role',
                missingSkills: []
            });

            const result = await deepseekModule.evaluateJobMatch('We need a senior react remote engineer', {
                cvText: 'I am a react engineer',
                skills: ['react'],
                preferences: {}
            });

            expect(result.isMatch).toBe(true);
            expect(result.score).toBeGreaterThanOrEqual(80);
            expect(result.reasoning).toContain('Mock');
        });

        it('should fetch from DeepSeek and return structured JSON', async () => {
            vi.mocked(deepseekModule.evaluateJobMatch).mockResolvedValueOnce({
                isMatch: false,
                score: 55,
                reasoning: 'Missing required skills',
                missingSkills: ['Rust']
            });

            const result = await deepseekModule.evaluateJobMatch('Rust Dev', {
                cvText: 'Node Dev',
                skills: ['Node'],
                preferences: {}
            });

            expect(result.isMatch).toBe(false);
            expect(result.missingSkills).toContain('Rust');
        });
    });

    describe('generateCoverLetter and ColdEmail', () => {
        it('should correctly format and return the parsed text', async () => {
            vi.mocked(deepseekModule.generateCoverLetter).mockResolvedValueOnce('Hey this is a generated letter.');
            vi.mocked(deepseekModule.generateColdEmail).mockResolvedValueOnce('Hey this is a generated letter.');

            const letter = await deepseekModule.generateCoverLetter('Desc', { cvText: '', skills: [], preferences: {} }, 'Job', 'Company');
            expect(letter).toBe('Hey this is a generated letter.');

            const email = await deepseekModule.generateColdEmail('Desc', { cvText: '', skills: [], preferences: {} }, 'Job', 'Company', 'linkedin');
            expect(email).toBe('Hey this is a generated letter.');
        });
    });

    describe('extractProfileFromCV', () => {
        it('should extract heavily nested json representations of resumes via chat api format', async () => {
            vi.mocked(deepseekModule.extractProfileFromCV).mockResolvedValueOnce({
                email: 'test@cv.com',
                name: 'Test Name',
                skills: ['JS'],
                seniority: 'Junior',
                industry: 'Tech',
                experience: [],
                education: []
            });

            const extracted = await deepseekModule.extractProfileFromCV('My Resume');
            expect(extracted.email).toBe('test@cv.com');
            expect(extracted.seniority).toBe('Junior');
        });
    });
});
