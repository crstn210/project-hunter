import { describe, it, expect, vi } from 'vitest';
import logger, { scrapeLogger, aiLogger, authLogger, jobLogger, notificationLogger } from '@/lib/logger';

// Mock pino to just verify we exported the right shapes
vi.mock('pino', () => {
    const mockChild = vi.fn().mockImplementation((opts) => ({ module: opts.module, info: vi.fn(), error: vi.fn() }));
    const mockPino = vi.fn().mockReturnValue({
        child: mockChild,
        info: vi.fn(),
        error: vi.fn(),
    });
    return { default: mockPino };
});

describe('Logger Utils', () => {
    it('should export a default logger instance', () => {
        expect(logger).toBeDefined();
        expect(typeof logger.child).toBe('function');
    });

    it('should export specialized child loggers for different domains', () => {
        expect(scrapeLogger).toBeDefined();
        expect(aiLogger).toBeDefined();
        expect(authLogger).toBeDefined();
        expect(jobLogger).toBeDefined();
        expect(notificationLogger).toBeDefined();
    });
});
