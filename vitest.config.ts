import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
    plugins: [react()],
    test: {
        environment: 'jsdom',
        globals: true,
        exclude: [
            '**/node_modules/**',
            '**/dist/**',
            '**/tests/**', // Exclude Playwright E2E tests
            '**/.next/**',
        ],
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html'],
            include: [
                'lib/**/*.{ts,tsx}',
                'app/actions/**/*.{ts,tsx}',
            ],
            exclude: [
                'node_modules/',
                'setupTests.ts',
                'tests/',
                '**/*.d.ts',
                'next.config.mjs',
                'postcss.config.js',
                'tailwind.config.ts',
                'playwright.config.ts',
                'vitest.config.ts',
            ],
        },
        alias: {
            '@': path.resolve(__dirname, './'),
        },
    },
});
