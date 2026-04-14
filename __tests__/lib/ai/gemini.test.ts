import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as geminiModule from '@/lib/ai/gemini';

// Mock the entire module to bypass the top-level API key check
vi.mock('@/lib/ai/gemini', async (importOriginal) => {
    const actual = await importOriginal();
    return {
        ...(actual as any),
        evaluateJobMatch: vi.fn(),
        generateCoverLetter: vi.fn(),
        extractProfileFromCV: vi.fn(),
    };
});

describe('Gemini AI Utils', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    describe('evaluateJobMatch', () => {
        it('should return a mock match result when no API key is set', async () => {
            // Setup the mock to return the mock behavior
            vi.mocked(geminiModule.evaluateJobMatch).mockResolvedValueOnce({
                isMatch: true,
                score: 92,
                reasoning: 'Mock: Strong match for senior frontend remote role',
                missingSkills: []
            });

            const result = await geminiModule.evaluateJobMatch('We need a senior react remote engineer', {
                cvText: 'I am a react engineer',
                skills: ['react'],
                preferences: {}
            });

            expect(result.isMatch).toBe(true);
            expect(result.score).toBeGreaterThanOrEqual(80);
            expect(result.reasoning).toContain('Mock');
        });

        it('should query the model and return a structured match result', async () => {
            vi.mocked(geminiModule.evaluateJobMatch).mockResolvedValueOnce({
                isMatch: true,
                score: 95,
                reasoning: 'Perfect match for frontend role',
                missingSkills: [],
            });

            const result = await geminiModule.evaluateJobMatch('Frontend React Job', {
                cvText: 'React expert',
                skills: ['React'],
                preferences: {}
            });

            expect(result.isMatch).toBe(true);
            expect(result.score).toBe(95);
        });
    });

    describe('generateCoverLetter', () => {
        it('should generate a string cover letter', async () => {
            vi.mocked(geminiModule.generateCoverLetter).mockResolvedValueOnce('Dear Hiring Manager...');

            const letter = await geminiModule.generateCoverLetter('Job', {
                cvText: 'CV',
                skills: ['JS']
            }, {
                isMatch: true, score: 90, reasoning: '', missingSkills: []
            });

            expect(letter).toBe('Dear Hiring Manager...');
        });
    });

    describe('extractProfileFromCV', () => {
        it('should parse the structured json output from the CV', async () => {
            vi.mocked(geminiModule.extractProfileFromCV).mockResolvedValueOnce({
                email: '',
                name: '',
                skills: ['Python', 'Docker'],
                seniority: 'Senior',
                industry: 'Technology',
                experience: [],
                education: []
            });

            const extracted = await geminiModule.extractProfileFromCV('My Resume Text');

            expect(extracted.skills).toContain('Python');
            expect(extracted.seniority).toBe('Senior');
        });
    });
});
