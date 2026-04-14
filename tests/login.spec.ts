import { test, expect } from "@playwright/test";
import * as path from "path";
import * as fs from "fs";

/**
 * Landing page & onboarding flow tests.
 *
 * Auth is magic-link only via CV dropzone.
 * /auth/login server-redirects to /.
 */
test.describe("Landing Page", () => {
  test("homepage loads with hero headline", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/Project Hunter/i);
    // Hero has gradient headline split across two elements
    await expect(page.getByText(/Your personal/i).first()).toBeVisible();
    await expect(page.getByText(/AI job hunter/i).first()).toBeVisible();
  });

  test("CV dropzone is present on the hero section", async ({ page }) => {
    await page.goto("/");
    // Find the hero section dropzone specifically (first one on the page)
    const heroDropzone = page.locator("#hero").getByText(/Drop your CV to login/i);
    await expect(heroDropzone).toBeVisible();
  });

  test("/auth/login redirects to the homepage", async ({ page }) => {
    await page.goto("/auth/login");
    // Should be redirected to /
    await expect(page).toHaveURL(/^http:\/\/localhost:3000\/?$/);
    await expect(page.getByText(/AI job hunter/i).first()).toBeVisible();
  });

  test("pricing section shows Free and Pro plans", async ({ page }) => {
    await page.goto("/");
    await page.locator("#pricing").scrollIntoViewIfNeeded();
    await expect(page.getByText(/Hunter Pro/i)).toBeVisible();
    await expect(page.getByText(/\$29/i)).toBeVisible();
    await expect(page.getByText(/Starter/i).first()).toBeVisible();
  });

  test("how it works section is present", async ({ page }) => {
    await page.goto("/");
    await page.locator("#how-it-works").scrollIntoViewIfNeeded();
    await expect(page.getByText(/Drop your CV/i).first()).toBeVisible();
    await expect(page.getByText(/AI hunts for you/i)).toBeVisible();
    await expect(page.getByText(/Apply with confidence/i)).toBeVisible();
  });

  test("nav Get started free link is visible", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("link", { name: /Get started free/i }).first()).toBeVisible();
  });

  test("footer is present", async ({ page }) => {
    await page.goto("/");
    await page.locator("footer").scrollIntoViewIfNeeded();
    await expect(page.locator("footer")).toContainText(/Project Hunter/i);
  });
});

test.describe("CV Upload Smoke Test", () => {
  test("shows parsing state after uploading a PDF to the hero dropzone", async ({ page }) => {
    await page.goto("/");

    const testPdf = path.resolve(__dirname, "fixtures/sample.pdf");
    if (!fs.existsSync(testPdf)) {
      test.skip(true, "No sample PDF fixture — skipping upload test");
      return;
    }

    // Use the FIRST file input (the hero zone), not the footer CTA
    const fileInputs = page.locator('input[type="file"]');
    const firstInput = fileInputs.first();
    await expect(firstInput).toBeAttached();
    await firstInput.setInputFiles(testPdf);

    // Should transition to parsing/verifying state
    await expect(
      page.getByText(/Extracting your profile|Verifying human/i)
    ).toBeVisible({ timeout: 6000 });
  });
});
