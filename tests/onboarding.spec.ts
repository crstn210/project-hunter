import { test, expect } from '@playwright/test';
import path from 'path';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

test.describe('Magic Onboarding E2E', () => {
    // Before running tests, clear any existing test data
    test.beforeAll(async () => {
        await prisma.user.deleteMany({ where: { email: 'johndoetest@example.com' } });
        await prisma.verificationToken.deleteMany({ where: { identifier: 'johndoetest@example.com' } });
    });

    test('should allow a new user to upload a CV and receive a magic link to the dashboard', async ({ page }) => {
        // 1. Visit Homepage
        await page.goto('/');

        // 2. Upload the valid CV
        const filePath = path.resolve(__dirname, 'fixtures/valid-cv.pdf');

        // Wait for dropzone to be ready and attach file
        const fileChooserPromise = page.waitForEvent('filechooser');

        // Use a broader selector because the text might be visually hidden or slightly different
        await page.locator('text=Drop your CV to login').first().click();
        const fileChooser = await fileChooserPromise;
        await fileChooser.setFiles(filePath);

        // 3. Verify the loading states and wait for extraction
        await expect(page.locator('text=Extracting your profile')).toBeVisible({ timeout: 10000 });

        // 4. Wait for the confirmation box
        await expect(page.locator('text=Where should we send your Magic Login link?')).toBeVisible({ timeout: 15000 });

        // 5. Submit the magic link request (email is auto-extracted from the PDF regex logic unless deepseek gets it)
        // Since we don't have deepseek running locally, the regex fallback extracts johndoetest@example.com
        const emailInput = page.locator('input[type="email"]');
        await expect(emailInput).toHaveValue('johndoetest@example.com');

        await page.locator('button', { hasText: 'Send Login Link' }).click();

        // 6. Verify success screen
        await expect(page.locator('text=Check your inbox!')).toBeVisible({ timeout: 10000 });

        let magicLinkUrl = null;
        for (let i = 0; i < 20; i++) {
            try {
                // eslint-disable-next-line @typescript-eslint/no-require-imports
                const fs = require('fs');
                if (fs.existsSync('.magic-link.txt')) {
                    magicLinkUrl = fs.readFileSync('.magic-link.txt', 'utf-8');
                    fs.unlinkSync('.magic-link.txt'); // Clean up
                    break;
                }
            } catch (e) { }
            await page.waitForTimeout(500);
        }

        expect(magicLinkUrl).toBeTruthy();

        // 8. Redeem the magic link
        await page.goto(magicLinkUrl!);

        // 9. Verify we are logged in and on the dashboard
        await page.waitForURL('**/dashboard');
        await expect(page.locator('text=Welcome back')).toBeVisible();

        // 10. Verify the "First login scraper trigger" UI appears 
        // Because stats.totalJobs is 0 for a brand new account, the progress loader should be visible!
        await expect(page.locator('text=Initializing connection...')).toBeVisible();
    });
});
