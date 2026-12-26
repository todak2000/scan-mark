import { test, expect } from "@playwright/test";

/**
 * Phase 9.3: Responsive layout verification.
 * Tests minimum 375px mobile viewport and desktop layout.
 */
test.describe("Responsive layout", () => {
  test("login page renders correctly at 375px mobile width", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: /scanmark/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /sign in/i })).toBeVisible();

    // Form container should not overflow the viewport
    const formBox = await page.locator("form").boundingBox();
    expect(formBox).not.toBeNull();
    expect(formBox!.width).toBeLessThanOrEqual(375);
  });

  test("login page renders correctly at 1440px desktop width", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/login");

    await expect(page.getByRole("heading", { name: /scanmark/i })).toBeVisible();
    // Form should be centered and not stretch to full width
    const formCard = page.locator(".max-w-sm");
    await expect(formCard).toBeVisible();
  });
});
