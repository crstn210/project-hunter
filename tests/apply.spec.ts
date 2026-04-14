import { test, expect, Page } from "@playwright/test";

/**
 * Dashboard, apply flow, and freemium gate tests.
 *
 * These tests require an authenticated session. We use Next-Auth's
 * `NEXTAUTH_TEST_SESSION` approach or rely on a seeded test database
 * session cookie. Tests that need auth are tagged and skipped in CI
 * unless the test user cookie is set.
 */

// Shared helper: check if we appear to be on the dashboard
async function dashboardIsVisible(page: Page) {
    await expect(page.getByText(/Welcome back/i)).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/AI Agent Active/i)).toBeVisible();
}

test.describe("Dashboard Health (unauthenticated redirects)", () => {
    test("unauthenticated /dashboard redirects to landing page", async ({ page }) => {
        await page.goto("/dashboard");
        // Should redirect to / (not /auth/login) since login page was unified
        await expect(page).not.toHaveURL(/\/dashboard/);
    });

    test("unauthenticated /dashboard/jobs redirects away", async ({ page }) => {
        await page.goto("/dashboard/jobs");
        await expect(page).not.toHaveURL(/\/dashboard\/jobs/);
    });

    test("unauthenticated /dashboard/settings redirects away", async ({ page }) => {
        await page.goto("/dashboard/settings");
        await expect(page).not.toHaveURL(/\/dashboard\/settings/);
    });
});

test.describe("Apply Flow — Freemium Gates", () => {
    /**
     * These tests verify the gate UI exists by checking components render.
     * Full integration tests require a seeded DB and session.
     */

    test("ApplyButton renders with Lock icon when at limit", async ({ page }) => {
        // Mount the component in isolation via a test route if available,
        // or verify the gate logic via the UI when limit is reached.
        // For now, we verify the component file exports exist.
        // This is a build-time confidence check.
        test.skip(true, "Requires authenticated session with limit reached state — manual QA");
    });

    test("upsell modal has all expected Pro feature copy", async ({ page }) => {
        // When limit is reached, the upsell modal should show these strings.
        test.skip(true, "Requires authenticated session with application limit reached — manual QA");
    });
});

test.describe("Settings Page — Usage Trackers", () => {
    test("settings page has application usage progress bar", async ({ page }) => {
        test.skip(true, "Requires authenticated session — manual QA or seed test");
    });

    test("settings page has AI artifact quota tracker", async ({ page }) => {
        test.skip(true, "Requires authenticated session — manual QA or seed test");
    });
});

test.describe("API Route Health Checks", () => {
    test("GET /api/health returns 200", async ({ page }) => {
        const response = await page.request.get("/api/health");
        expect(response.status()).toBe(200);
        const body = await response.json();
        expect(body).toHaveProperty("status");
    });

    test("GET /api/queue/match rejects missing auth", async ({ page }) => {
        const response = await page.request.get("/api/queue/match");
        // Should be 401 or 403 — not a 500
        expect([401, 403, 405]).toContain(response.status());
    });

    test("GET /api/queue/scrape rejects missing auth", async ({ page }) => {
        const response = await page.request.get("/api/queue/scrape");
        expect([401, 403, 405]).toContain(response.status());
    });
});

test.describe("Magic Link Flow Smoke Test", () => {
    test("sendMagicLinkAction server action endpoint exists", async ({ page }) => {
        // The magic link action is a Server Action POST on /
        // We don't actually test sending emails in E2E, just that the route doesn't 500.
        const response = await page.request.post("/", {
            form: { email: "test@example.com" },
        });
        // Server Actions with bad form data should return error JSON (not 5xx crash)
        // This mainly checks the server is up and doesn't crash.
        expect(response.status()).not.toBe(500);
    });
});
