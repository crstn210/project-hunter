import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import '@testing-library/jest-dom';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ManualScrapeButton } from '../manual-scrape-button';

// Mock `fetch` globally
global.fetch = vi.fn();

const mockRefresh = vi.fn();

vi.mock('next/navigation', () => ({
    useRouter: () => ({
        refresh: mockRefresh,
    }),
}));

describe('ManualScrapeButton', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockRefresh.mockClear();
    });

    it('renders the standard manual trigger button when autoTrigger is false', () => {
        render(<ManualScrapeButton />);
        const button = screen.getByRole('button', { name: /Trigger Manual Scan/i });
        expect(button).toBeInTheDocument();
        expect(screen.queryByText(/AI Agent is actively hunting/i)).not.toBeInTheDocument();
    });

    it('triggers fetch immediately on mount when autoTrigger is true and shows progress UI', async () => {
        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ jobsMatched: 0 }),
        });

        render(<ManualScrapeButton autoTrigger={true} />);

        // Immediately shows Initializing state
        expect(screen.getByText(/Initializing connection/i)).toBeInTheDocument();

        // Verify fetch was called
        expect(global.fetch).toHaveBeenCalledWith('/api/manual-scrape', { method: 'POST' });

        // Wait for it to finish and show the empty state message
        await waitFor(() => {
            expect(screen.getByText(/No strong matches found/i)).toBeInTheDocument();
        });

        expect(screen.getByText(/DeepSeek gave all current jobs a score below 80%/i)).toBeInTheDocument();
    });

    it('reloads the page when autoTrigger finishes and finds jobs', async () => {
        (global.fetch as any).mockResolvedValueOnce({
            ok: true,
            json: async () => ({ jobsMatched: 5 }),
        });

        render(<ManualScrapeButton autoTrigger={true} />);

        await waitFor(() => {
            expect(screen.getByText(/Found 5 Matches/i)).toBeInTheDocument();
            expect(mockRefresh).toHaveBeenCalledTimes(1);
        }, { timeout: 2500 });
    });
});
